import { Hono } from 'hono'
import {
  clearSessionCookie,
  createSession,
  hashPassword,
  isPlatformAdmin,
  pruneExpiredSessions,
  requireAuth,
  resolveAuth,
  setSessionCookie,
  verifyPassword,
  type AppEnv,
} from '../auth'
import { get, run, type Db } from '../db'
import { badRequest, conflict, forbidden, parseBody, unauthorized } from '../http'
import { rateLimit } from '../rateLimit'
import { cleanupDemoOrganizations, seedOrganization } from '../seed'
import { workspaceMeta } from '../snapshot'
import { newId, nowIso, randomToken } from '../utils'
import {
  changePasswordSchema,
  demoLoginSchema,
  loginSchema,
  signupSchema,
  VERTICAL_IDS,
} from '../validation'
import type { Deps } from './shared'

type Row = Record<string, any>

function ipOf(c: { req: { header: (name: string) => string | undefined } }) {
  return c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || c.req.header('x-real-ip') || 'local'
}

export function authRoutes({ db, config }: Deps) {
  const app = new Hono<AppEnv>()
  const maxAuth = config.nodeEnv === 'test' ? 10000 : 40
  const maxDemo = config.nodeEnv === 'test' ? 10000 : 12
  const authLimit = rateLimit({ windowMs: 15 * 60_000, max: maxAuth, prefix: 'auth' })
  const demoLimit = rateLimit({ windowMs: 60 * 60_000, max: maxDemo, prefix: 'demo' })

  const userResponse = (userId: string) => {
    const user = get<Row>(db, 'SELECT id, name, email FROM users WHERE id = ?', userId)
    return user ? { id: user.id as string, name: user.name as string, email: user.email as string } : null
  }
  const adminFlag = (userId: string, email: string) => isPlatformAdmin(db, config, { userId, email })

  app.post('/signup', authLimit, async (c) => {
    const body = await parseBody(c, signupSchema)
    const existing = get<Row>(db, 'SELECT id FROM users WHERE lower(email) = lower(?)', body.email)
    if (existing) throw conflict('An account with this email already exists.', 'EMAIL_TAKEN')
    const userId = newId('usr')
    const hash = await hashPassword(body.password, config.bcryptRounds)
    run(
      db,
      'INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
      userId,
      body.email,
      body.name,
      hash,
      nowIso(),
    )
    pruneExpiredSessions(db)
    const session = createSession(db, config, {
      userId,
      orgId: null,
      ip: ipOf(c),
      userAgent: c.req.header('user-agent'),
    })
    setSessionCookie(c, session.token, config)
    return c.json({ data: { user: userResponse(userId), organization: null, role: null, isAdmin: adminFlag(userId, body.email) } }, 201)
  })

  app.post('/login', authLimit, async (c) => {
    const body = await parseBody(c, loginSchema)
    const user = get<Row>(db, 'SELECT * FROM users WHERE lower(email) = lower(?)', body.email)
    if (!user) throw unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS')
    const ok = await verifyPassword(body.password, user.password_hash)
    if (!ok) throw unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS')
    const membership = get<Row>(
      db,
      'SELECT org_id, role FROM org_members WHERE user_id = ? ORDER BY created_at LIMIT 1',
      user.id,
    )
    pruneExpiredSessions(db)
    const session = createSession(db, config, {
      userId: user.id,
      orgId: membership?.org_id ?? null,
      ip: ipOf(c),
      userAgent: c.req.header('user-agent'),
    })
    setSessionCookie(c, session.token, config)
    return c.json({
      data: {
        user: userResponse(user.id),
        organization: membership ? workspaceMeta(db, membership.org_id) : null,
        role: membership?.role ?? null,
        isAdmin: adminFlag(user.id, user.email),
      },
    })
  })

  app.post('/demo', demoLimit, async (c) => {
    if (!config.allowDemo) throw forbidden('Demo access is disabled.', 'DEMO_DISABLED')
    let raw: unknown = {}
    try {
      raw = await c.req.json()
    } catch {
      raw = {}
    }
    const parsed = demoLoginSchema.safeParse(raw ?? {})
    if (!parsed.success) throw badRequest('Invalid demo request.', 'VALIDATION_ERROR')
    const vertical = parsed.data.vertical ?? VERTICAL_IDS[Math.floor(Math.random() * VERTICAL_IDS.length)]
    const userId = newId('usr')
    const email = `demo+${randomToken(6).toLowerCase()}@khatalaya.app`
    const hash = await hashPassword(randomToken(12), config.bcryptRounds)
    const now = nowIso()
    run(db, 'INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)', userId, email, 'Demo Owner', hash, now)
    const orgId = seedOrganization(db, { userId, role: 'owner', verticalId: vertical, isDemo: true })
    pruneExpiredSessions(db)
    cleanupDemoOrganizations(db, config.demoRetentionHours)
    const session = createSession(db, config, {
      userId,
      orgId,
      ip: ipOf(c),
      userAgent: c.req.header('user-agent'),
    })
    setSessionCookie(c, session.token, config)
    return c.json({
      data: {
        user: userResponse(userId),
        organization: workspaceMeta(db, orgId),
        role: 'owner',
        isAdmin: false,
      },
    })
  })

  app.post('/logout', requireAuth, async (c) => {
    const auth = c.get('auth')
    run(db, 'DELETE FROM sessions WHERE id = ?', auth.sessionId)
    clearSessionCookie(c, config)
    return c.json({ data: { ok: true } })
  })

  app.get('/me', (c) => {
    const auth = resolveAuth(c, db)
    if (!auth) return c.json({ data: { user: null, organization: null, role: null, isDemo: false, isAdmin: false } })
    return c.json({
      data: {
        user: userResponse(auth.userId),
        organization: auth.orgId ? workspaceMeta(db, auth.orgId) : null,
        role: auth.role,
        isDemo: auth.isDemo,
        isAdmin: adminFlag(auth.userId, auth.email),
      },
    })
  })

  app.post('/change-password', requireAuth, async (c) => {
    const auth = c.get('auth')
    const body = await parseBody(c, changePasswordSchema)
    const user = get<Row>(db, 'SELECT * FROM users WHERE id = ?', auth.userId)
    if (!user) throw unauthorized()
    const ok = await verifyPassword(body.currentPassword, user.password_hash)
    if (!ok) throw badRequest('Current password is incorrect.', 'INVALID_PASSWORD')
    const hash = await hashPassword(body.newPassword, config.bcryptRounds)
    run(db, 'UPDATE users SET password_hash = ? WHERE id = ?', hash, auth.userId)
    run(db, 'DELETE FROM sessions WHERE user_id = ? AND id != ?', auth.userId, auth.sessionId)
    return c.json({ data: { ok: true } })
  })

  return app
}

export function scheduleDemoCleanup(db: Db, config: Deps['config']) {
  const runCleanup = () => {
    try {
      cleanupDemoOrganizations(db, config.demoRetentionHours)
    } catch (err) {
      console.error('[demo-cleanup]', err)
    }
  }
  runCleanup()
  const timer = setInterval(runCleanup, 60 * 60_000)
  timer.unref?.()
  return timer
}
