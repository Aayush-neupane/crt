import { Hono } from 'hono'
import {
  PERMISSIONS,
  orgAuth,
  requireMember,
  requireRole,
  type AppEnv,
} from '../auth'
import {
  createPaymentIntent,
  deleteHeldOrder,
  recordReturn,
  recordSale,
  saveHeldOrder,
  settlePaymentIntent,
  updateKdsStatus,
  type SaleInput,
} from '../domain'
import { get, type Db } from '../db'
import { AppError, badRequest, notFound, parseBody } from '../http'
import { buildSnapshot } from '../snapshot'
import {
  heldOrderSchema,
  kdsSchema,
  paymentIntentSchema,
  returnSchema,
  saleSchema,
  saleSyncSchema,
} from '../validation'
import { snapshotResponse, type Deps } from './shared'

export function salesRoutes({ db, config }: Deps) {
  const app = new Hono<AppEnv>()

  app.post('/sales', requireMember, requireRole(...PERMISSIONS.sales), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, saleSchema)
    const result = recordSale(db, auth, body as SaleInput)
    const snapshot = buildSnapshot(db, auth.orgId)
    const invoice = snapshot.invoices.find((i) => i.id === result.invoiceId) ?? null
    return c.json({ data: { snapshot, invoice, replayed: result.replayed } }, result.replayed ? 200 : 201)
  })

  app.post('/sales/sync', requireMember, requireRole(...PERMISSIONS.sales), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, saleSyncSchema)
    const results: { clientUuid: string | null; ok: boolean; invoiceId?: string; error?: string }[] = []
    for (const sale of body.sales) {
      try {
        const result = recordSale(db, auth, sale as SaleInput)
        results.push({ clientUuid: sale.clientUuid ?? null, ok: true, invoiceId: result.invoiceId })
      } catch (err) {
        results.push({
          clientUuid: sale.clientUuid ?? null,
          ok: false,
          error: err instanceof AppError ? err.message : 'Could not sync this sale.',
        })
      }
    }
    return snapshotResponse(c, db, auth.orgId, { results })
  })

  app.post('/invoices/:id/returns', requireMember, requireRole(...PERMISSIONS.sales, ...PERMISSIONS.accounting), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, returnSchema)
    const creditNote = recordReturn(db, auth, c.req.param('id'), body)
    return snapshotResponse(c, db, auth.orgId, { creditNote }, 201)
  })

  app.patch('/invoices/:id/kds', requireMember, requireRole(...PERMISSIONS.operations), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, kdsSchema)
    updateKdsStatus(db, auth, c.req.param('id'), body.status)
    return snapshotResponse(c, db, auth.orgId)
  })

  app.post('/payment-intents', requireMember, requireRole(...PERMISSIONS.sales), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, paymentIntentSchema)
    const intent = createPaymentIntent(db, config, auth, body)
    return c.json({ data: { intent } }, 201)
  })

  app.get('/payment-intents/:id', requireMember, (c) => {
    const auth = orgAuth(c)
    const row = get<Record<string, any>>(
      db,
      'SELECT id, amount, method, reference, status, provider_payload, created_at, settled_at FROM payment_intents WHERE org_id = ? AND id = ?',
      auth.orgId,
      c.req.param('id'),
    )
    if (!row) throw notFound('Payment intent not found.')
    return c.json({
      data: {
        intent: {
          id: row.id,
          amount: Number(row.amount),
          method: row.method,
          reference: row.reference,
          status: row.status,
          createdAt: row.created_at,
          settledAt: row.settled_at ?? null,
        },
      },
    })
  })

  app.post('/payment-intents/:id/simulate', requireMember, requireRole(...PERMISSIONS.sales), (c) => {
    const auth = orgAuth(c)
    const intent = settlePaymentIntent(db, config, auth, c.req.param('id'))
    return c.json({
      data: {
        intent: {
          id: intent.id,
          status: intent.status,
          reference: intent.reference,
          amount: Number(intent.amount),
          method: intent.method,
          settledAt: intent.settled_at,
        },
      },
    })
  })

  app.post('/held-orders', requireMember, requireRole(...PERMISSIONS.sales), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, heldOrderSchema)
    const { heldOrderId } = saveHeldOrder(db, auth, body)
    return snapshotResponse(c, db, auth.orgId, { heldOrderId })
  })

  app.delete('/held-orders/:id', requireMember, requireRole(...PERMISSIONS.sales), (c) => {
    const auth = orgAuth(c)
    deleteHeldOrder(db, auth, c.req.param('id'))
    return snapshotResponse(c, db, auth.orgId)
  })

  return app
}
