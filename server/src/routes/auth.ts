import { Hono } from 'hono'
import {
  clearSessionCookie,
  consumeAuthToken,
  createAuthToken,
  createSession,
  hashPassword,
  isPlatformAdmin,
  pruneExpiredSessions,
  requireAuth,
  resolveAuth,
  resolveAuthToken,
  setSessionCookie,
  verifyPassword,
  type AppEnv,
} from '../auth'
import { get, run, transaction, type Db } from '../db'
import { badRequest, conflict, forbidden, parseBody, unauthorized } from '../http'
import { rateLimit } from '../rateLimit'
import { sendNotification } from '../notify'
import { cleanupDemoOrganizations, seedOrganization } from '../seed'
import { workspaceMeta } from '../snapshot'
import { newId, nowIso, randomToken } from '../utils'
import {
  acceptInviteSchema,
  changePasswordSchema,
  demoLoginSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
  tokenSchema,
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
    let activeMembership = membership
    if (membership) {
      const orgRow = get<Row>(db, 'SELECT suspended_at FROM organizations WHERE id = ?', membership.org_id)
      if (orgRow?.suspended_at) {
        // Platform admins still need their console even if their own workspace is suspended.
        if (!isPlatformAdmin(db, config, { userId: user.id, email: user.email })) {
          throw forbidden('This workspace is suspended. Contact Khatalaya support.', 'WORKSPACE_SUSPENDED')
        }
        activeMembership = undefined
      }
    }
    pruneExpiredSessions(db)
    const session = createSession(db, config, {
      userId: user.id,
      orgId: activeMembership?.org_id ?? null,
      ip: ipOf(c),
      userAgent: c.req.header('user-agent'),
    })
    setSessionCookie(c, session.token, config)
    return c.json({
      data: {
        user: userResponse(user.id),
        organization: activeMembership ? workspaceMeta(db, activeMembership.org_id) : null,
        role: activeMembership?.role ?? null,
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

  app.post('/forgot-password', authLimit, async (c) => {
    const body = await parseBody(c, forgotPasswordSchema)
    const user = get<Row>(db, 'SELECT id, name, email FROM users WHERE lower(email) = lower(?)', body.email)
    // Always answer the same way so this endpoint cannot be used to discover accounts.
    if (!user) return c.json({ data: { ok: true } })
    if (String(user.email).startsWith('demo+')) return c.json({ data: { ok: true } })
    const { token, expiresAt } = createAuthToken(db, user.id, 'reset', 30 * 60_000)
    const link = `${config.appOrigin}/reset-password?token=${encodeURIComponent(token)}`
    const delivery = await sendNotification(db, config, {
      channel: 'email',
      recipient: user.email,
      subject: 'Reset your Khatalaya password',
      body: `Hi ${user.name},\n\nUse this link to choose a new password. It expires in 30 minutes:\n\n${link}\n\nIf you did not ask for this, you can ignore this email.\n\nKhatalaya`,
    })
    return c.json({
      data: {
        ok: true,
        ...(config.nodeEnv !== 'production' && delivery.status !== 'sent' ? { devToken: token, devLink: link } : {}),
        expiresAt,
      },
    })
  })

  app.post('/verify-reset', authLimit, async (c) => {
    const body = await parseBody(c, tokenSchema)
    const row = resolveAuthToken(db, body.token, body.purpose ?? 'reset')
    return c.json({ data: { valid: Boolean(row), email: row?.email ?? null, name: row?.name ?? null } })
  })

  app.post('/reset-password', authLimit, async (c) => {
    const body = await parseBody(c, resetPasswordSchema)
    const row = resolveAuthToken(db, body.token, 'reset')
    if (!row) throw badRequest('This reset link is invalid or has expired. Request a new one.', 'INVALID_TOKEN')
    const hash = await hashPassword(body.password, config.bcryptRounds)
    transaction(db, () => {
      run(db, 'UPDATE users SET password_hash = ? WHERE id = ?', hash, row.user_id)
      consumeAuthToken(db, row.id)
      run(db, 'DELETE FROM auth_tokens WHERE user_id = ? AND purpose = ? AND used_at IS NULL', row.user_id, 'reset')
      run(db, 'DELETE FROM sessions WHERE user_id = ?', row.user_id)
    })
    return c.json({ data: { ok: true, email: row.email } })
  })

  app.post('/accept-invite', authLimit, async (c) => {
    const body = await parseBody(c, acceptInviteSchema)
    const row = resolveAuthToken(db, body.token, 'invite')
    if (!row) throw badRequest('This invite link is invalid or has expired. Ask your admin for a new one.', 'INVALID_TOKEN')
    const hash = await hashPassword(body.password, config.bcryptRounds)
    const membership = get<Row>(
      db,
      'SELECT org_id, role FROM org_members WHERE user_id = ? ORDER BY created_at LIMIT 1',
      row.user_id,
    )
    transaction(db, () => {
      run(db, 'UPDATE users SET password_hash = ? WHERE id = ?', hash, row.user_id)
      consumeAuthToken(db, row.id)
      run(db, 'DELETE FROM auth_tokens WHERE user_id = ? AND purpose = ? AND used_at IS NULL', row.user_id, 'invite')
      run(db, 'DELETE FROM sessions WHERE user_id = ?', row.user_id)
    })
    pruneExpiredSessions(db)
    const session = createSession(db, config, {
      userId: row.user_id,
      orgId: membership?.org_id ?? null,
      ip: ipOf(c),
      userAgent: c.req.header('user-agent'),
    })
    setSessionCookie(c, session.token, config)
    return c.json({
      data: {
        user: userResponse(row.user_id),
        organization: membership ? workspaceMeta(db, membership.org_id) : null,
        role: membership?.role ?? null,
        isDemo: false,
        isAdmin: adminFlag(row.user_id, row.email),
      },
    })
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
