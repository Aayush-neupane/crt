import { Hono } from 'hono'
import {
  PERMISSIONS,
  assertNotSuspended,
  orgAuth,
  requireAuth,
  requireOrg,
  requireRole,
  type AppEnv,
} from '../auth'
import { all, get, run, type Db } from '../db'
import {
  addBranch,
  syncCbms,
  updateOrganization,
  updateSettings,
} from '../domain'
import { conflict, forbidden, notFound, parseBody, parseQuery } from '../http'
import { deleteOrganization, seedOrganization } from '../seed'
import { buildSnapshot, workspaceMeta } from '../snapshot'
import { nowIso } from '../utils'
import {
  branchCreateSchema,
  createWorkspaceSchema,
  orgUpdateSchema,
  reportQuerySchema,
  resetWorkspaceSchema,
  settingsUpdateSchema,
} from '../validation'
import { snapshotResponse, type Deps } from './shared'
import {
  categoryMix,
  filterInvoices,
  hourlySales,
  paymentMix,
  periodInvoices,
  pnlSummary,
  salesByDay,
  summarizeInvoices,
  topCustomers,
  topItems,
  vatSummary,
  type Period,
} from '../../../src/lib/selectors'
import { VERTICAL_META } from '../../../src/lib/verticalMeta'

export function workspaceRoutes({ db, config }: Deps) {
  const app = new Hono<AppEnv>()
  app.use('*', requireAuth)

  app.get('/', (c) => {
    const auth = c.get('auth')
    if (!auth.orgId || !auth.role) throw notFound('No workspace yet.', 'NO_WORKSPACE')
    assertNotSuspended(db, auth.orgId)
    return snapshotResponse(c, db, auth.orgId, {
      organization: workspaceMeta(db, auth.orgId),
      role: auth.role,
      isDemo: auth.isDemo,
    })
  })

  app.post('/', async (c) => {
    const auth = c.get('auth')
    const body = await parseBody(c, createWorkspaceSchema)
    if (!VERTICAL_META[body.vertical]) throw conflict('Unknown industry template.', 'UNKNOWN_VERTICAL')

    if (auth.orgId) {
      const org = get<{ is_demo: number }>(db, 'SELECT is_demo FROM organizations WHERE id = ?', auth.orgId)
      if (!org) throw notFound('Workspace not found.')
      if (!org.is_demo) {
        throw conflict('You already have a workspace. Invite your team from Settings instead.', 'WORKSPACE_EXISTS')
      }
      deleteOrganization(db, auth.orgId)
      seedOrganization(db, {
        userId: auth.userId,
        role: 'owner',
        verticalId: body.vertical,
        orgName: body.orgName,
        branchName: body.branchName,
        isDemo: true,
        orgId: auth.orgId,
      })
      return snapshotResponse(c, db, auth.orgId, {
        organization: workspaceMeta(db, auth.orgId),
        role: 'owner',
        isDemo: true,
      })
    }

    const orgId = seedOrganization(db, {
      userId: auth.userId,
      role: 'owner',
      verticalId: body.vertical,
      orgName: body.orgName,
      branchName: body.branchName,
      isDemo: false,
    })
    run(db, 'UPDATE sessions SET active_org_id = ? WHERE id = ?', orgId, auth.sessionId)
    return snapshotResponse(
      c,
      db,
      orgId,
      {
        organization: workspaceMeta(db, orgId),
        role: 'owner',
        isDemo: false,
      },
      201,
    )
  })

  app.post('/reset', requireOrg, requireRole('owner'), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, resetWorkspaceSchema)
    const org = get<{ vertical_id: string; is_demo: number }>(db, 'SELECT vertical_id, is_demo FROM organizations WHERE id = ?', auth.orgId)
    if (!org) throw notFound('Workspace not found.')
    if (!org.is_demo) {
      throw forbidden('Resetting data is only available for demo workspaces. Use Settings to manage a real business.', 'RESET_DEMO_ONLY')
    }
    const vertical = body.vertical ?? (org.vertical_id as keyof typeof VERTICAL_META)
    deleteOrganization(db, auth.orgId)
    seedOrganization(db, {
      userId: auth.userId,
      role: 'owner',
      verticalId: vertical,
      isDemo: true,
      orgId: auth.orgId,
    })
    return snapshotResponse(c, db, auth.orgId, { isDemo: true, role: 'owner' })
  })

  app.patch('/organization', requireOrg, requireRole(...PERMISSIONS.settings), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, orgUpdateSchema)
    updateOrganization(db, auth, body)
    return snapshotResponse(c, db, auth.orgId)
  })

  app.patch('/settings', requireOrg, async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, settingsUpdateSchema)
    // Any signed-in member may change personal display preferences (theme/lang);
    // business settings require owner/admin.
    const personalOnly =
      Object.keys(body).every((k) => k === 'theme' || k === 'lang')
    if (!personalOnly && !PERMISSIONS.settings.includes(auth.role)) {
      throw forbidden('Only owners and admins can change business settings.', 'ROLE_FORBIDDEN')
    }
    updateSettings(db, auth, body)
    return snapshotResponse(c, db, auth.orgId)
  })

  app.post('/branches', requireOrg, requireRole(...PERMISSIONS.settings), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, branchCreateSchema)
    const { branchId } = addBranch(db, auth, body)
    return snapshotResponse(c, db, auth.orgId, { branchId })
  })

  app.get('/export', requireOrg, requireRole(...PERMISSIONS.export), (c) => {
    const auth = orgAuth(c)
    return c.json({ data: { snapshot: buildSnapshot(db, auth.orgId), exportedAt: nowIso() } })
  })

  app.get('/audit', requireOrg, (c) => {
    const auth = orgAuth(c)
    const rows = all(
      db,
      'SELECT id, at, user_name AS user, action, entity FROM audit_logs WHERE org_id = ? ORDER BY at DESC LIMIT 100',
      auth.orgId,
    )
    return c.json({ data: rows })
  })

  app.post('/cbms/sync', requireOrg, requireRole(...PERMISSIONS.accounting), async (c) => {
    const auth = orgAuth(c)
    const result = await syncCbms(db, config, auth)
    return snapshotResponse(c, db, auth.orgId, { syncedCount: result.syncedCount })
  })

  app.get('/reports/summary', requireOrg, (c) => {
    const auth = orgAuth(c)
    const query = parseQuery(c, reportQuerySchema)
    const snapshot = buildSnapshot(db, auth.orgId)
    const period = query.period as Period
    const branch = query.branch
    const invoices = periodInvoices(snapshot, period, branch)
    const now = new Date()
    const days = period === 'today' ? 1 : period === '7d' ? 7 : 30
    return c.json({
      data: {
        period,
        branch,
        summary: summarizeInvoices(invoices),
        pnl: pnlSummary(snapshot, period, branch),
        vat: vatSummary(snapshot, period, branch),
        paymentMix: paymentMix(invoices),
        topItems: topItems(invoices, 8),
        topCustomers: topCustomers(invoices, 6),
        categoryMix: categoryMix(snapshot, invoices),
        salesByDay: salesByDay(filterInvoices(snapshot.invoices, { branch }), days, now),
        hourly: hourlySales(filterInvoices(snapshot.invoices, { branch }), now),
      },
    })
  })

  return app
}
