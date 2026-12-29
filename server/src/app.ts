import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { logger } from 'hono/logger'
import { secureHeaders } from 'hono/secure-headers'
import { serveStatic } from '@hono/node-server/serve-static'
import type { AppEnv } from './auth'
import { get, type Db } from './db'
import type { Config } from './config'
import { AppError, notFound } from './http'
import { rateLimit } from './rateLimit'
import { nowIso } from './utils'
import { adminRoutes } from './routes/admin'
import { authRoutes } from './routes/auth'
import { operationsRoutes } from './routes/operations'
import { salesRoutes } from './routes/sales'
import { teamRoutes } from './routes/team'
import { webhookRoutes } from './routes/webhooks'
import { workspaceRoutes } from './routes/workspace'

export interface AppDeps {
  db: Db
  config: Config
}

export function createApp({ db, config }: AppDeps) {
  const app = new Hono<AppEnv>()

  app.use('*', async (c, next) => {
    c.set('db', db)
    c.set('config', config)
    const requestId = c.req.header('x-request-id') || randomUUID()
    c.header('x-request-id', requestId)
    await next()
  })

  app.use(
    '*',
    secureHeaders({
      crossOriginEmbedderPolicy: false,
      contentSecurityPolicy: config.serveStatic
        ? {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", 'data:', 'blob:'],
            fontSrc: ["'self'", 'data:'],
            connectSrc: ["'self'"],
            frameAncestors: ["'none'"],
            baseUri: ["'self'"],
            formAction: ["'self'"],
          }
        : undefined,
    }),
  )

  if (config.nodeEnv !== 'test') {
    app.use('/api/*', logger())
  }

  app.use('/api/*', async (c, next) => {
    const method = c.req.method
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return next()
    if (c.req.path.startsWith('/api/v1/webhooks/')) return next()
    const origin = c.req.header('origin')
    if (origin) {
      const host = c.req.header('host')
      let allowed = false
      try {
        const url = new URL(origin)
        allowed = url.host === host || config.allowedOrigins.includes(url.origin)
      } catch {
        allowed = false
      }
      if (!allowed) throw new AppError(403, 'CSRF_ORIGIN', 'Request origin is not allowed.')
    }
    await next()
  })

  app.use(
    '/api/*',
    bodyLimit({
      maxSize: 1024 * 1024,
      onError: (c) => c.json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large.' } }, 413),
    }),
  )

  app.use(
    '/api/v1/*',
    rateLimit({
      windowMs: 60_000,
      max: config.nodeEnv === 'test' ? 100000 : 600,
      prefix: 'api',
    }),
  )

  const api = new Hono<AppEnv>()
  api.get('/health', (c) => {
    try {
      const row = get<{ ok: number }>(db, 'SELECT 1 AS ok')
      return c.json({ data: { status: 'ok', db: row?.ok === 1 ? 'ok' : 'error', version: '1.0.0', time: nowIso() } })
    } catch {
      return c.json({ data: { status: 'error', db: 'error', version: '1.0.0', time: nowIso() } }, 503)
    }
  })
  api.route('/auth', authRoutes({ db, config }))
  api.route('/admin', adminRoutes({ db, config }))
  api.route('/workspace', workspaceRoutes({ db, config }))
  api.route('/team', teamRoutes({ db, config }))
  api.route('/webhooks', webhookRoutes({ db, config }))
  api.route('/', salesRoutes({ db, config }))
  api.route('/', operationsRoutes({ db, config }))

  app.route('/api/v1', api)

  if (config.serveStatic) {
    const root = config.staticRoot
    app.use('*', async (c, next) => {
      if (c.req.path.startsWith('/api/')) return next()
      if (c.req.method !== 'GET' && c.req.method !== 'HEAD') return next()
      return serveStatic({ root })(c, next)
    })
    app.get('*', (c, next) => {
      if (c.req.path.startsWith('/api/')) return next()
      if (/\.[a-z0-9]{1,8}$/i.test(c.req.path)) return next()
      return serveStatic({ root, path: 'index.html' })(c, next)
    })
  }

  app.notFound((c) => {
    if (c.req.path.startsWith('/api/')) {
      return c.json({ error: { code: 'NOT_FOUND', message: 'Endpoint not found.' } }, 404)
    }
    return c.text('Not found', 404)
  })

  app.onError((err, c) => {
    if (err instanceof AppError) {
      return c.json(
        {
          error: {
            code: err.code,
            message: err.message,
            ...(err.fields ? { fields: err.fields } : {}),
          },
        },
        err.status as 400,
      )
    }
    const status = typeof (err as unknown as { status?: unknown }).status === 'number' ? (err as unknown as { status: number }).status : 500
    if (status === 404) return c.json({ error: { code: 'NOT_FOUND', message: 'Not found.' } }, 404)
    if (status === 413) return c.json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large.' } }, 413)
    console.error('[api-error]', err)
    return c.json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side. Please try again.' } }, 500)
  })

  return app
}

export function closeApp(db: Db) {
  try {
    db.close()
  } catch {
    // ignore
  }
}

export { notFound }
