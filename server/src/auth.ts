import { createHash } from 'node:crypto'
import bcrypt from 'bcryptjs'
import type { Context, MiddlewareHandler } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import type { Config } from './config'
import { get, run, type Db } from './db'
import { unauthorized, forbidden } from './http'
import { newId, randomToken } from './utils'

export const ROLES = [
  'owner',
  'admin',
  'manager',
  'cashier',
  'accountant',
  'hr',
  'warehouse',
  'auditor',
] as const
export type Role = (typeof ROLES)[number]

export interface AuthContext {
  sessionId: string
  userId: string
  name: string
  email: string
  orgId: string | null
  role: Role | null
  isDemo: boolean
}

export interface AppVariables {
  db: Db
  config: Config
  auth: AuthContext
}

export type AppEnv = { Variables: AppVariables }

export const SESSION_COOKIE = 'kh_session'

export async function hashPassword(password: string, rounds: number) {
  return bcrypt.hash(password, rounds)
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash)
}

export function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export function createSession(
  db: Db,
  config: Config,
  input: { userId: string; orgId: string | null; ip?: string; userAgent?: string },
) {
  const token = randomToken(32)
  const sessionId = newId('ses')
  const expires = new Date(Date.now() + config.sessionDays * 86400000)
  run(
    db,
    `INSERT INTO sessions (id, token_hash, user_id, active_org_id, expires_at, created_at, ip, user_agent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    sessionId,
    hashToken(token),
    input.userId,
    input.orgId,
    expires.toISOString(),
    new Date().toISOString(),
    input.ip ?? null,
    input.userAgent?.slice(0, 200) ?? null,
  )
  return { token, sessionId, expiresAt: expires }
}

export function setSessionCookie(c: Context, token: string, config: Config) {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: config.cookieSecure,
    path: '/',
    maxAge: config.sessionDays * 86400,
  })
}

export function clearSessionCookie(c: Context, config: Config) {
  deleteCookie(c, SESSION_COOKIE, { path: '/', secure: config.cookieSecure, sameSite: 'Lax' })
}

interface SessionRow {
  session_id: string
  active_org_id: string | null
  user_id: string
  name: string
  email: string
  role: Role | null
  is_demo: number | null
}

export function resolveAuth(c: Context, db: Db): AuthContext | null {
  const token = getCookie(c, SESSION_COOKIE)
  if (!token) return null
  const row = get<SessionRow>(
    db,
    `SELECT s.id AS session_id, s.active_org_id, u.id AS user_id, u.name, u.email,
            m.role AS role, o.is_demo AS is_demo
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN org_members m ON m.user_id = s.user_id AND m.org_id = s.active_org_id
       LEFT JOIN organizations o ON o.id = s.active_org_id
      WHERE s.token_hash = ? AND s.expires_at > ?`,
    hashToken(token),
    new Date().toISOString(),
  )
  if (!row) return null
  const hasOrg = Boolean(row.active_org_id && row.role)
  return {
    sessionId: row.session_id,
    userId: row.user_id,
    name: row.name,
    email: row.email,
    orgId: hasOrg ? row.active_org_id : null,
    role: hasOrg ? row.role : null,
    isDemo: Boolean(row.is_demo),
  }
}

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const auth = resolveAuth(c, c.get('db'))
  if (!auth) throw unauthorized()
  c.set('auth', auth)
  await next()
}

export function orgAuth(c: Context<AppEnv>): AuthContext & { orgId: string; role: Role } {
  const auth = c.get('auth')
  if (!auth?.orgId || !auth.role) {
    throw forbidden('Create or select a workspace first.', 'NO_WORKSPACE')
  }
  return auth as AuthContext & { orgId: string; role: Role }
}

export const requireOrg: MiddlewareHandler<AppEnv> = async (c, next) => {
  const auth = c.get('auth')
  if (!auth?.orgId || !auth.role) {
    throw forbidden('Create or select a workspace first.', 'NO_WORKSPACE')
  }
  assertNotSuspended(c.get('db'), auth.orgId)
  await next()
}

export const requireMember: MiddlewareHandler<AppEnv> = async (c, next) => {
  const auth = resolveAuth(c, c.get('db'))
  if (!auth) throw unauthorized()
  c.set('auth', auth)
  if (!auth.orgId || !auth.role) {
    throw forbidden('Create or select a workspace first.', 'NO_WORKSPACE')
  }
  assertNotSuspended(c.get('db'), auth.orgId)
  await next()
}

export function requireRole(...roles: Role[]): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const auth = orgAuth(c)
    if (!roles.includes(auth.role)) {
      throw forbidden('Your role does not allow this action.', 'ROLE_FORBIDDEN')
    }
    await next()
  }
}

export function isPlatformAdmin(
  db: Db,
  config: Pick<Config, 'adminEmails'>,
  user: { userId?: string; id?: string; email: string },
) {
  if (config.adminEmails.includes(user.email.trim().toLowerCase())) return true
  const userId = user.userId ?? user.id
  if (!userId) return false
  const row = get<{ is_platform_admin: number }>(db, 'SELECT is_platform_admin FROM users WHERE id = ?', userId)
  return Boolean(row?.is_platform_admin)
}

export const requirePlatformAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const auth = resolveAuth(c, c.get('db'))
  if (!auth) throw unauthorized()
  if (!isPlatformAdmin(c.get('db'), c.get('config'), auth)) {
    throw forbidden('Platform admin access is required.', 'ADMIN_REQUIRED')
  }
  c.set('auth', auth)
  await next()
}

export function assertNotSuspended(db: Db, orgId: string) {
  const row = get<{ suspended_at: string | null }>(db, 'SELECT suspended_at FROM organizations WHERE id = ?', orgId)
  if (row?.suspended_at) {
    throw forbidden('This workspace is suspended. Contact Khatalaya support.', 'WORKSPACE_SUSPENDED')
  }
}

export const PERMISSIONS = {
  sales: ['owner', 'admin', 'manager', 'cashier'] as Role[],
  operations: ['owner', 'admin', 'manager', 'cashier'] as Role[],
  inventory: ['owner', 'admin', 'manager', 'warehouse'] as Role[],
  purchases: ['owner', 'admin', 'manager', 'warehouse'] as Role[],
  customers: ['owner', 'admin', 'manager', 'cashier'] as Role[],
  accounting: ['owner', 'admin', 'manager', 'accountant'] as Role[],
  hr: ['owner', 'admin', 'manager', 'hr'] as Role[],
  catalogue: ['owner', 'admin', 'manager', 'warehouse'] as Role[],
  settings: ['owner', 'admin'] as Role[],
  team: ['owner', 'admin'] as Role[],
  reports: [...ROLES] as Role[],
  export: ['owner', 'admin', 'accountant', 'auditor'] as Role[],
}

export function pruneExpiredSessions(db: Db) {
  run(db, 'DELETE FROM sessions WHERE expires_at <= ?', new Date().toISOString())
}

export type AuthTokenPurpose = 'reset' | 'invite'

export function createAuthToken(db: Db, userId: string, purpose: AuthTokenPurpose, ttlMs: number, meta?: unknown) {
  const token = randomToken(32)
  const createdAt = new Date().toISOString()
  const expiresAt = new Date(Date.now() + ttlMs).toISOString()
  run(db, 'DELETE FROM auth_tokens WHERE user_id = ? AND purpose = ? AND used_at IS NULL', userId, purpose)
  run(db, 'DELETE FROM auth_tokens WHERE expires_at <= ? AND used_at IS NOT NULL', createdAt)
  run(
    db,
    'INSERT INTO auth_tokens (id, user_id, purpose, token_hash, expires_at, created_at, meta) VALUES (?, ?, ?, ?, ?, ?, ?)',
    newId('tok'),
    userId,
    purpose,
    hashToken(token),
    expiresAt,
    createdAt,
    meta === undefined ? null : JSON.stringify(meta),
  )
  return { token, expiresAt }
}

export function resolveAuthToken(db: Db, token: string, purpose: AuthTokenPurpose) {
  const row = get<{
    id: string
    user_id: string
    purpose: AuthTokenPurpose
    expires_at: string
    used_at: string | null
    email: string
    name: string
  }>(
    db,
    `SELECT t.id, t.user_id, t.purpose, t.expires_at, t.used_at, u.email, u.name
       FROM auth_tokens t JOIN users u ON u.id = t.user_id
      WHERE t.token_hash = ? AND t.purpose = ?`,
    hashToken(token),
    purpose,
  )
  if (!row || row.used_at || row.expires_at <= new Date().toISOString()) return null
  return row
}

export function consumeAuthToken(db: Db, tokenId: string) {
  run(db, 'UPDATE auth_tokens SET used_at = ? WHERE id = ?', new Date().toISOString(), tokenId)
}
