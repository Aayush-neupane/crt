import { Hono } from 'hono'
import {
  PERMISSIONS,
  createAuthToken,
  hashPassword,
  orgAuth,
  requireAuth,
  requireOrg,
  requireRole,
  type AppEnv,
  type Role,
} from '../auth'
import { all, get, run, transaction, type Db } from '../db'
import { audit } from '../domain'
import { badRequest, conflict, notFound, parseBody } from '../http'
import { sendNotification } from '../notify'
import { newId, nowIso, randomToken } from '../utils'
import { teamCreateSchema, teamUpdateSchema } from '../validation'
import type { Deps } from './shared'

interface MemberRow {
  id: string
  name: string
  email: string
  role: Role
  joined_at: string
  invite_pending: number
}

export function listMembers(db: Db, orgId: string) {
  return all<MemberRow>(
    db,
    `SELECT u.id AS id, u.name AS name, u.email AS email, m.role AS role, m.created_at AS joined_at,
            EXISTS(
              SELECT 1 FROM auth_tokens t
               WHERE t.user_id = u.id AND t.purpose = 'invite' AND t.used_at IS NULL AND t.expires_at > ?
            ) AS invite_pending
       FROM org_members m JOIN users u ON u.id = m.user_id
      WHERE m.org_id = ? ORDER BY m.created_at, u.name`,
    nowIso(),
    orgId,
  ).map((m) => ({
    id: m.id,
    name: m.name,
    email: m.email,
    role: m.role,
    joinedAt: m.joined_at,
    invitePending: Boolean(m.invite_pending),
  }))
}

export function teamRoutes({ db, config }: Deps) {
  const app = new Hono<AppEnv>()
  app.use('*', requireAuth, requireOrg, requireRole(...PERMISSIONS.team))

  app.get('/', (c) => {
    const auth = orgAuth(c)
    return c.json({ data: { members: listMembers(db, auth.orgId) } })
  })

  app.post('/', async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, teamCreateSchema)
    const existing = get<{ id: string; name: string; email: string }>(
      db,
      'SELECT id, name, email FROM users WHERE lower(email) = lower(?)',
      body.email,
    )
    if (existing) {
      const membership = get<{ org_id: string }>(db, 'SELECT org_id FROM org_members WHERE user_id = ? LIMIT 1', existing.id)
      if (membership) throw conflict('That email already belongs to a workspace.', 'EMAIL_IN_ORG')
    }
    const inviteMode = !body.password
    const temporaryPassword = inviteMode ? randomToken(24) : (body.password as string)
    const passwordHash = !existing ? await hashPassword(temporaryPassword, config.bcryptRounds) : null
    let userId = ''
    transaction(db, () => {
      if (existing) {
        userId = existing.id
      } else {
        userId = newId('usr')
        run(
          db,
          'INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
          userId,
          body.email,
          body.name,
          passwordHash,
          nowIso(),
        )
      }
      run(
        db,
        'INSERT INTO org_members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)',
        auth.orgId,
        userId,
        body.role,
        nowIso(),
      )
      audit(db, auth, `Added team member ${body.name} (${body.role})`, 'Team', { userId })
    })
    let invite: Record<string, unknown> | undefined
    if (inviteMode) {
      const { token, expiresAt } = createAuthToken(db, userId, 'invite', 7 * 86400_000, { role: body.role, orgId: auth.orgId })
      const link = `${config.appOrigin}/invite?token=${encodeURIComponent(token)}`
      const org = get<{ name: string }>(db, 'SELECT name FROM organizations WHERE id = ?', auth.orgId)
      const delivery = await sendNotification(db, config, {
        orgId: auth.orgId,
        channel: 'email',
        recipient: body.email,
        subject: `You are invited to ${org?.name ?? 'a Khatalaya workspace'}`,
        body: `Hi ${body.name},\n\n${auth.name} added you to ${org?.name ?? 'their workspace'} on Khatalaya as ${body.role}.\n\nSet your password and sign in here (link valid for 7 days):\n\n${link}\n\nKhatalaya`,
      })
      invite = {
        email: body.email,
        expiresAt,
        delivery: delivery.status,
        ...(config.nodeEnv !== 'production' && delivery.status !== 'sent' ? { devToken: token, devLink: link } : {}),
      }
    }
    return c.json({ data: { members: listMembers(db, auth.orgId), ...(invite ? { invite } : {}) } }, 201)
  })

  app.post('/:userId/invite', async (c) => {
    const auth = orgAuth(c)
    const userId = c.req.param('userId')
    const member = get<{ id: string; name: string; email: string; role: Role }>(
      db,
      `SELECT u.id, u.name, u.email, m.role FROM org_members m JOIN users u ON u.id = m.user_id
        WHERE m.org_id = ? AND m.user_id = ?`,
      auth.orgId,
      userId,
    )
    if (!member) throw notFound('Team member not found.')
    const { token, expiresAt } = createAuthToken(db, member.id, 'invite', 7 * 86400_000, { role: member.role, orgId: auth.orgId })
    const link = `${config.appOrigin}/invite?token=${encodeURIComponent(token)}`
    const org = get<{ name: string }>(db, 'SELECT name FROM organizations WHERE id = ?', auth.orgId)
    const delivery = await sendNotification(db, config, {
      orgId: auth.orgId,
      channel: 'email',
      recipient: member.email,
      subject: `You are invited to ${org?.name ?? 'a Khatalaya workspace'}`,
      body: `Hi ${member.name},\n\n${auth.name} invited you to ${org?.name ?? 'their workspace'} on Khatalaya as ${member.role}.\n\nSet your password and sign in here (link valid for 7 days):\n\n${link}\n\nKhatalaya`,
    })
    audit(db, auth, `Resent team invite to ${member.name} (${member.role})`, 'Team', { userId })
    return c.json({
      data: {
        members: listMembers(db, auth.orgId),
        invite: {
          email: member.email,
          expiresAt,
          delivery: delivery.status,
          ...(config.nodeEnv !== 'production' && delivery.status !== 'sent' ? { devToken: token, devLink: link } : {}),
        },
      },
    })
  })

  app.patch('/:userId', async (c) => {
    const auth = orgAuth(c)
    const userId = c.req.param('userId')
    const body = await parseBody(c, teamUpdateSchema)
    const member = get<{ role: Role }>(db, 'SELECT role FROM org_members WHERE org_id = ? AND user_id = ?', auth.orgId, userId)
    if (!member) throw notFound('Team member not found.')
    if (member.role === 'owner' && body.role !== 'owner') {
      const owners = get<{ count: number }>(db, "SELECT COUNT(*) AS count FROM org_members WHERE org_id = ? AND role = 'owner'", auth.orgId)
      if ((owners?.count ?? 0) <= 1) throw conflict('A workspace needs at least one owner.', 'LAST_OWNER')
    }
    run(db, 'UPDATE org_members SET role = ? WHERE org_id = ? AND user_id = ?', body.role, auth.orgId, userId)
    audit(db, auth, `Changed team role of ${userId} to ${body.role}`, 'Team')
    return c.json({ data: { members: listMembers(db, auth.orgId) } })
  })

  app.delete('/:userId', (c) => {
    const auth = orgAuth(c)
    const userId = c.req.param('userId')
    if (userId === auth.userId) throw badRequest('You cannot remove yourself from the workspace.', 'SELF_REMOVE')
    const member = get<{ role: Role }>(db, 'SELECT role FROM org_members WHERE org_id = ? AND user_id = ?', auth.orgId, userId)
    if (!member) throw notFound('Team member not found.')
    if (member.role === 'owner') {
      const owners = get<{ count: number }>(db, "SELECT COUNT(*) AS count FROM org_members WHERE org_id = ? AND role = 'owner'", auth.orgId)
      if ((owners?.count ?? 0) <= 1) throw conflict('A workspace needs at least one owner.', 'LAST_OWNER')
    }
    run(db, 'DELETE FROM org_members WHERE org_id = ? AND user_id = ?', auth.orgId, userId)
    audit(db, auth, `Removed team member ${userId}`, 'Team')
    return c.json({ data: { members: listMembers(db, auth.orgId) } })
  })

  return app
}
