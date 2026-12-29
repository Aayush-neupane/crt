import { Hono } from 'hono'
import { orgAuth, requirePlatformAdmin, type AppEnv } from '../auth'
import { all, get, run, type Db } from '../db'
import { audit } from '../domain'
import { badRequest, notFound, parseBody, parseQuery } from '../http'
import { cleanupDemoOrganizations, deleteOrganization } from '../seed'
import { adminOrgQuerySchema, adminOrgUpdateSchema } from '../validation'
import type { Deps } from './shared'

type Row = Record<string, any>

function orgList(db: Db, query: string, filter: string) {
  const where: string[] = []
  const params: unknown[] = []
  if (query) {
    where.push('(o.name LIKE ? OR o.pan_vat LIKE ? OR o.id LIKE ?)')
    const like = `%${query}%`
    params.push(like, like, like)
  }
  if (filter === 'demo') where.push('o.is_demo = 1')
  if (filter === 'live') where.push('o.is_demo = 0')
  if (filter === 'suspended') where.push('o.suspended_at IS NOT NULL')
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : ''
  return all<Row>(
    db,
    `SELECT o.id, o.name, o.pan_vat, o.vertical_id, o.is_demo, o.created_at, o.suspended_at,
            (SELECT COUNT(*) FROM org_members m WHERE m.org_id = o.id) AS members,
            (SELECT COUNT(*) FROM invoices i WHERE i.org_id = o.id) AS invoices,
            COALESCE((SELECT SUM(i.total) FROM invoices i WHERE i.org_id = o.id), 0) AS gmv,
            (SELECT MAX(i.date) FROM invoices i WHERE i.org_id = o.id) AS last_sale
       FROM organizations o
       ${clause}
      ORDER BY o.created_at DESC
      LIMIT 200`,
    ...params,
  ).map((r) => ({
    id: r.id as string,
    name: r.name as string,
    panVat: r.pan_vat as string,
    verticalId: r.vertical_id as string,
    isDemo: Boolean(r.is_demo),
    createdAt: r.created_at as string,
    suspendedAt: (r.suspended_at as string | null) ?? null,
    members: Number(r.members),
    invoices: Number(r.invoices),
    gmv: Number(r.gmv),
    lastSale: (r.last_sale as string | null) ?? null,
  }))
}

export function adminRoutes({ db, config }: Deps) {
  const app = new Hono<AppEnv>()
  app.use('*', requirePlatformAdmin)

  app.get('/overview', (c) => {
    const orgs = get<Row>(
      db,
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN is_demo = 0 THEN 1 ELSE 0 END) AS live,
              SUM(CASE WHEN is_demo = 1 THEN 1 ELSE 0 END) AS demo,
              SUM(CASE WHEN suspended_at IS NOT NULL THEN 1 ELSE 0 END) AS suspended
         FROM organizations`,
    )
    const financial = get<Row>(db, 'SELECT COUNT(*) AS invoices, COALESCE(SUM(total), 0) AS gmv FROM invoices')
    const users = get<Row>(db, 'SELECT COUNT(*) AS total FROM users')
    const weekly = get<Row>(
      db,
      'SELECT COUNT(*) AS total FROM organizations WHERE created_at >= ?',
      new Date(Date.now() - 7 * 86400000).toISOString(),
    )
    const byVertical = all<Row>(db, 'SELECT vertical_id, COUNT(*) AS count FROM organizations GROUP BY vertical_id').map((r) => ({
      verticalId: r.vertical_id as string,
      count: Number(r.count),
    }))
    const signupMap = new Map(
      all<Row>(db, "SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS count FROM organizations GROUP BY day").map((r) => [
        r.day as string,
        Number(r.count),
      ]),
    )
    const signupsByDay: { day: string; count: number }[] = []
    for (let i = 13; i >= 0; i--) {
      const day = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10)
      signupsByDay.push({ day, count: signupMap.get(day) ?? 0 })
    }
    const demoExpiring = get<Row>(
      db,
      'SELECT COUNT(*) AS count FROM organizations WHERE is_demo = 1 AND created_at < ?',
      new Date(Date.now() - config.demoRetentionHours * 3600000).toISOString(),
    )
    return c.json({
      data: {
        stats: {
          organizations: Number(orgs?.total ?? 0),
          live: Number(orgs?.live ?? 0),
          demo: Number(orgs?.demo ?? 0),
          suspended: Number(orgs?.suspended ?? 0),
          users: Number(users?.total ?? 0),
          invoices: Number(financial?.invoices ?? 0),
          gmv: Number(financial?.gmv ?? 0),
          signups7d: Number(weekly?.total ?? 0),
          demoExpired: Number(demoExpiring?.count ?? 0),
        },
        byVertical,
        signupsByDay,
        recentOrgs: orgList(db, '', 'all').slice(0, 5),
      },
    })
  })

  app.get('/organizations', (c) => {
    const query = parseQuery(c, adminOrgQuerySchema)
    return c.json({ data: { organizations: orgList(db, query.q ?? '', query.filter ?? 'all') } })
  })

  app.patch('/organizations/:id', async (c) => {
    const body = await parseBody(c, adminOrgUpdateSchema)
    const orgId = c.req.param('id')
    const org = get<Row>(db, 'SELECT id, name, suspended_at FROM organizations WHERE id = ?', orgId)
    if (!org) throw notFound('Workspace not found.')
    const suspendedAt = body.suspended ? (org.suspended_at ?? new Date().toISOString()) : null
    run(db, 'UPDATE organizations SET suspended_at = ? WHERE id = ?', suspendedAt, orgId)
    if (body.suspended) {
      run(db, 'DELETE FROM sessions WHERE active_org_id = ?', orgId)
    }
    audit(
      db,
      { userId: 'platform-admin', name: 'Platform admin', orgId },
      body.suspended ? `Workspace suspended: ${org.name}` : `Workspace reactivated: ${org.name}`,
      'Platform',
    )
    const updated = orgList(db, '', 'all').find((o) => o.id === orgId)
    return c.json({ data: { organization: updated } })
  })

  app.delete('/organizations/:id', (c) => {
    const orgId = c.req.param('id')
    const org = get<Row>(db, 'SELECT id, is_demo FROM organizations WHERE id = ?', orgId)
    if (!org) throw notFound('Workspace not found.')
    if (!org.is_demo) throw badRequest('Only demo workspaces can be deleted here. Suspend a live workspace instead.', 'LIVE_ORG_DELETE')
    deleteOrganization(db, orgId)
    run(db, 'DELETE FROM users WHERE id NOT IN (SELECT user_id FROM org_members) AND email LIKE ?', 'demo+%@khatalaya.app')
    return c.json({ data: { deleted: true } })
  })

  app.get('/users', (c) => {
    const query = parseQuery(c, adminOrgQuerySchema)
    const like = `%${query.q ?? ''}%`
    const rows = all<Row>(
      db,
      `SELECT u.id, u.name, u.email, u.created_at, u.is_platform_admin,
              (SELECT group_concat(o.name || ' · ' || m.role, ', ')
                 FROM org_members m JOIN organizations o ON o.id = m.org_id
                WHERE m.user_id = u.id) AS orgs
         FROM users u
        WHERE (? = '%%' OR u.email LIKE ? OR u.name LIKE ?)
        ORDER BY u.created_at DESC
        LIMIT 200`,
      like,
      like,
      like,
    )
    return c.json({
      data: {
        users: rows.map((r) => ({
          id: r.id as string,
          name: r.name as string,
          email: r.email as string,
          createdAt: r.created_at as string,
          isPlatformAdmin: Boolean(r.is_platform_admin),
          orgs: (r.orgs as string | null) ?? '',
        })),
      },
    })
  })

  app.get('/activity', (c) => {
    const rows = all<Row>(
      db,
      `SELECT a.id, a.at, a.user_name, a.action, a.entity, o.name AS org_name, o.id AS org_id
         FROM audit_logs a JOIN organizations o ON o.id = a.org_id
        ORDER BY a.at DESC
        LIMIT 80`,
    )
    return c.json({
      data: {
        activity: rows.map((r) => ({
          id: r.id as string,
          at: r.at as string,
          user: (r.user_name as string | null) ?? 'System',
          action: r.action as string,
          entity: r.entity as string,
          org: r.org_name as string,
          orgId: r.org_id as string,
        })),
      },
    })
  })

  app.post('/demo/cleanup', (c) => {
    const removed = cleanupDemoOrganizations(db, config.demoRetentionHours)
    return c.json({ data: { removed } })
  })

  return app
}
