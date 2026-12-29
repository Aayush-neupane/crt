import { createHmac, timingSafeEqual } from 'node:crypto'
import { Hono } from 'hono'
import type { AppEnv } from '../auth'
import { get, run } from '../db'
import { settlePaymentByReference } from '../domain'
import { AppError, badRequest, notFound, unauthorized } from '../http'
import { webhookSchema } from '../validation'
import type { Deps } from './shared'

const PROVIDERS = new Set(['fonepay', 'esewa', 'khalti'])

export function webhookRoutes({ db, config }: Deps) {
  const app = new Hono<AppEnv>()

  app.post('/payments/:provider', async (c) => {
    const provider = c.req.param('provider')
    if (!PROVIDERS.has(provider)) throw notFound('Unknown payment provider.')
    if (!config.webhookSecret) {
      throw new AppError(503, 'WEBHOOK_NOT_CONFIGURED', 'Payment webhook secret is not configured.')
    }
    const raw = await c.req.text()
    const signature = c.req.header('x-kh-signature') ?? ''
    const expected = createHmac('sha256', config.webhookSecret).update(raw).digest('hex')
    const sigBuf = Buffer.from(signature, 'utf8')
    const expBuf = Buffer.from(expected, 'utf8')
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
      throw unauthorized('Invalid webhook signature.', 'INVALID_SIGNATURE')
    }
    let json: unknown
    try {
      json = JSON.parse(raw)
    } catch {
      throw badRequest('Request body must be valid JSON.', 'INVALID_JSON')
    }
    const parsed = webhookSchema.safeParse(json)
    if (!parsed.success) throw badRequest('Invalid webhook payload.', 'VALIDATION_ERROR')
    const { reference, status, amount } = parsed.data
    if (status === 'failed') {
      const intent = get<Record<string, any>>(db, 'SELECT id, org_id FROM payment_intents WHERE reference = ?', reference)
      if (!intent) throw notFound('Payment intent not found.')
      run(db, "UPDATE payment_intents SET status = 'failed' WHERE reference = ? AND status = 'pending'", reference)
      return c.json({ data: { ok: true } })
    }
    settlePaymentByReference(db, provider, reference, amount)
    return c.json({ data: { ok: true } })
  })

  return app
}
