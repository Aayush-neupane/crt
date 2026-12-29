import { createHmac } from 'node:crypto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from './app'
import { loadConfig } from './config'
import { openDb } from './db'
import type { WorkspaceState } from '../../src/lib/types'

type Json = Record<string, any>

interface TestClient {
  call: (method: string, path: string, body?: unknown, headers?: Record<string, string>) => Promise<{ status: number; body: Json; headers: Headers }>
  cookie: () => string
}

function makeClient(app: ReturnType<typeof createApp>): TestClient {
  let cookie = ''
  return {
    cookie: () => cookie,
    call: async (method, path, body, headers = {}) => {
      const res = await app.request(`/api/v1${path}`, {
        method,
        headers: {
          host: 'localhost:5174',
          origin: 'http://localhost:5174',
          ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
          ...(cookie ? { cookie } : {}),
          ...headers,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      })
      const setCookie = res.headers.get('set-cookie')
      if (setCookie) {
        const match = setCookie.match(/kh_session=([^;]*)/)
        if (match) {
          cookie = match[1] ? `kh_session=${match[1]}` : ''
        }
      }
      let parsed: Json = {}
      const text = await res.text()
      if (text) {
        try {
          parsed = JSON.parse(text)
        } catch {
          parsed = { raw: text }
        }
      }
      return { status: res.status, body: parsed, headers: res.headers }
    },
  }
}

function setup(env: Record<string, string> = {}) {
  const config = loadConfig({
    NODE_ENV: 'test',
    BCRYPT_ROUNDS: '4',
    PAYMENT_WEBHOOK_SECRET: 'test-webhook-secret',
    SERVE_STATIC: 'false',
    ...env,
  })
  // Force in-memory DB for tests
  const db = openDb(':memory:')
  const app = createApp({ db, config })
  return { app, db, config, client: makeClient(app) }
}

async function signupWithWorkspace(client: TestClient, vertical = 'restaurant') {
  const signup = await client.call('POST', '/auth/signup', {
    name: 'Test Owner',
    email: `owner${Math.random().toString(36).slice(2, 8)}@example.com`,
    password: 'password123',
  })
  expect(signup.status).toBe(201)
  const ws = await client.call('POST', '/workspace', {
    vertical,
    orgName: 'Test Workspace',
    branchName: 'Main',
  })
  expect(ws.status).toBe(201)
  return { signup, ws, snapshot: ws.body.data.snapshot as WorkspaceState }
}

describe('API: auth, tenancy and RBAC', () => {
  let ctx: ReturnType<typeof setup>
  beforeEach(() => {
    ctx = setup()
  })

  it('health endpoint responds', async () => {
    const res = await ctx.client.call('GET', '/health')
    expect(res.status).toBe(200)
    expect(res.body.data.status).toBe('ok')
  })

  it('signs up, logs in, handles duplicate email and wrong password', async () => {
    const email = 'owner@example.com'
    const signup = await ctx.client.call('POST', '/auth/signup', { name: 'Owner', email, password: 'password123' })
    expect(signup.status).toBe(201)
    expect(signup.body.data.user.email).toBe(email)
    const me = await ctx.client.call('GET', '/auth/me')
    expect(me.body.data.user.email).toBe(email)
    expect(me.body.data.organization).toBeNull()

    const dup = await ctx.client.call('POST', '/auth/signup', { name: 'Owner 2', email, password: 'password123' })
    expect(dup.status).toBe(409)

    const logout = await ctx.client.call('POST', '/auth/logout')
    expect(logout.status).toBe(200)
    expect(ctx.client.cookie()).toBe('')

    const bad = await ctx.client.call('POST', '/auth/login', { email, password: 'wrongpass' })
    expect(bad.status).toBe(401)
    const login = await ctx.client.call('POST', '/auth/login', { email, password: 'password123' })
    expect(login.status).toBe(200)
    expect(login.body.data.user.email).toBe(email)
  })

  it('rejects weak signup fields with field errors', async () => {
    const res = await ctx.client.call('POST', '/auth/signup', { name: '', email: 'nope', password: 'short' })
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
    expect(res.body.error.fields.email).toBeTruthy()
    expect(res.body.error.fields.password).toBeTruthy()
  })

  it('creates a seeded workspace and isolates tenants', async () => {
    const a = makeClient(ctx.app)
    const b = makeClient(ctx.app)
    await signupWithWorkspace(a, 'restaurant')
    await signupWithWorkspace(b, 'pharmacy')

    const snapA = await a.call('GET', '/workspace')
    const snapB = await b.call('GET', '/workspace')
    expect(snapA.status).toBe(200)
    expect(snapA.body.data.snapshot.verticalId).toBe('restaurant')
    expect(snapB.body.data.snapshot.verticalId).toBe('pharmacy')
    expect(snapA.body.data.snapshot.invoices.length).toBeGreaterThan(100)

    // Tenant B only ever sees and mutates its own rows, even when seed IDs collide
    const invA = snapA.body.data.snapshot.invoices.find((i: { kdsStatus?: string }) => i.kdsStatus === 'new')
    const patchB = await b.call('PATCH', `/invoices/${invA.id}/kds`, { status: 'ready' })
    expect(patchB.status).toBe(200)
    const snapAAfter = await a.call('GET', '/workspace')
    expect(snapAAfter.body.data.snapshot.invoices.find((i: { id: string }) => i.id === invA.id).kdsStatus).toBe('new')
    const missing = await b.call('PATCH', '/invoices/nonexistent-id/kds', { status: 'ready' })
    expect(missing.status).toBe(404)
  })

  it('enforces password change and revokes other sessions', async () => {
    const client = ctx.client
    const signup = await client.call('POST', '/auth/signup', { name: 'Owner', email: 'pw@example.com', password: 'password123' })
    expect(signup.status).toBe(201)
    const other = makeClient(ctx.app)
    await other.call('POST', '/auth/login', { email: 'pw@example.com', password: 'password123' })
    const change = await client.call('POST', '/auth/change-password', { currentPassword: 'wrong', newPassword: 'newpassword1' })
    expect(change.status).toBe(400)
    const ok = await client.call('POST', '/auth/change-password', { currentPassword: 'password123', newPassword: 'newpassword1' })
    expect(ok.status).toBe(200)
    // other session was revoked
    const otherMe = await other.call('GET', '/auth/me')
    expect(otherMe.body.data.user).toBeNull()
    // current session remains, new password works
    const login = await makeClient(ctx.app).call('POST', '/auth/login', { email: 'pw@example.com', password: 'newpassword1' })
    expect(login.status).toBe(200)
  })

  it('blocks disallowed origins for mutations', async () => {
    await signupWithWorkspace(ctx.client)
    const bad = await ctx.client.call('POST', '/customers', { name: 'X', phone: '9800000000' }, { origin: 'https://evil.example' })
    expect(bad.status).toBe(403)
    expect(bad.body.error.code).toBe('CSRF_ORIGIN')
  })

  it('creates team members with roles and enforces RBAC', async () => {
    await signupWithWorkspace(ctx.client)
    const add = await ctx.client.call('POST', '/team', {
      name: 'Cashier One',
      email: 'cashier@example.com',
      password: 'password123',
      role: 'cashier',
    })
    expect(add.status).toBe(201)
    expect(add.body.data.members).toHaveLength(2)

    const cashier = makeClient(ctx.app)
    const login = await cashier.call('POST', '/auth/login', { email: 'cashier@example.com', password: 'password123' })
    expect(login.status).toBe(200)
    expect(login.body.data.role).toBe('cashier')

    // Cashier can sell
    const snap = (await cashier.call('GET', '/workspace')).body.data.snapshot as WorkspaceState
    const sale = await cashier.call('POST', '/sales', {
      lines: [{ itemId: snap.items[0].id, qty: 1 }],
      paymentMethod: 'cash',
      discount: 0,
      discountType: 'percent',
    })
    expect(sale.status).toBe(201)

    // Cashier cannot change settings or team
    const settings = await cashier.call('PATCH', '/workspace/settings', { invoicePrefix: 'HACK' })
    expect(settings.status).toBe(403)
    const team = await cashier.call('POST', '/team', { name: 'X', email: 'x@example.com', password: 'password123', role: 'cashier' })
    expect(team.status).toBe(403)

    // Last owner cannot be demoted or removed
    const ownerId = (await ctx.client.call('GET', '/team')).body.data.members.find((m: Json) => m.role === 'owner').id
    const demote = await ctx.client.call('PATCH', `/team/${ownerId}`, { role: 'admin' })
    expect(demote.status).toBe(409)
    const remove = await ctx.client.call('DELETE', `/team/${ownerId}`)
    expect(remove.status).toBe(400)
  })
})

describe('API: POS, stock, payments and sync', () => {
  let ctx: ReturnType<typeof setup>
  let client: TestClient
  let snapshot: WorkspaceState
  beforeEach(async () => {
    ctx = setup()
    client = ctx.client
    ;({ snapshot } = await signupWithWorkspace(client, 'restaurant'))
  })

  it('records a sale, computes VAT server-side, decrements stock and is idempotent', async () => {
    const item = snapshot.items.find((i) => i.name === 'Chicken Momo')!
    const recipeInv = snapshot.inventory.find((i) => i.id === item.recipe![0].inventoryId)!
    const before = recipeInv.stock
    const res = await client.call('POST', '/sales', {
      clientUuid: 'offline-1',
      lines: [{ itemId: item.id, qty: 2 }],
      discount: 10,
      discountType: 'percent',
      paymentMethod: 'cash',
      staffName: 'Cashier',
    })
    expect(res.status).toBe(201)
    const inv = res.body.data.invoice
    const expectedTaxable = item.price * 2 * 0.9
    expect(inv.subtotal).toBe(item.price * 2)
    expect(inv.vat).toBeCloseTo(expectedTaxable * 0.13, 2)
    expect(inv.total).toBeCloseTo(expectedTaxable * 1.13, 2)
    expect(inv.number).toMatch(/^INV-2083-\d{4}$/)
    const afterSnap = res.body.data.snapshot as WorkspaceState
    expect(afterSnap.inventory.find((i) => i.id === recipeInv.id)!.stock).toBeCloseTo(before - item.recipe![0].qty * 2, 3)

    // Replay with the same clientUuid must not create a second invoice or deduct stock again
    const replay = await client.call('POST', '/sales', {
      clientUuid: 'offline-1',
      lines: [{ itemId: item.id, qty: 2 }],
      discount: 10,
      discountType: 'percent',
      paymentMethod: 'cash',
    })
    expect(replay.status).toBe(200)
    expect(replay.body.data.replayed).toBe(true)
    expect(replay.body.data.invoice.id).toBe(inv.id)
    expect(replay.body.data.snapshot.invoices.length).toBe(afterSnap.invoices.length)
  })

  it('enforces credit limits and records khata payments', async () => {
    const item = snapshot.items.find((i) => i.id === 'itm-1')!
    const customer = snapshot.customers[0]
    const sale = await client.call('POST', '/sales', {
      lines: [{ itemId: item.id, qty: 1 }],
      discount: 0,
      discountType: 'percent',
      paymentMethod: 'credit',
      customerId: customer.id,
    })
    expect(sale.status).toBe(201)
    expect(sale.body.data.invoice.status).toBe('credit')
    const newBalance = sale.body.data.snapshot.customers.find((c: { id: string }) => c.id === customer.id).creditBalance
    expect(newBalance).toBeGreaterThan(customer.creditBalance)

    // above limit
    const tooBig = await client.call('POST', '/sales', {
      lines: [{ itemId: item.id, qty: 500 }],
      discount: 0,
      discountType: 'percent',
      paymentMethod: 'credit',
      customerId: customer.id,
    })
    expect(tooBig.status).toBe(400)
    expect(tooBig.body.error.code).toBe('CREDIT_LIMIT')

    const pay = await client.call('POST', `/customers/${customer.id}/payments`, { amount: 100, method: 'cash' })
    expect(pay.status).toBe(200)
    const after = pay.body.data.snapshot.customers.find((c: { id: string }) => c.id === customer.id).creditBalance
    expect(after).toBeCloseTo(newBalance - 100, 2)

    const remind = await client.call('POST', `/customers/${customer.id}/reminders`)
    expect(remind.status).toBe(200)
    expect(remind.body.data.snapshot.customers.find((c: { id: string }) => c.id === customer.id).lastReminderAt).toBeTruthy()
  })

  it('requires a settled FonePay intent and supports webhook settlement', async () => {
    const item = snapshot.items.find((i) => i.id === 'itm-1')!
    const blocked = await client.call('POST', '/sales', {
      lines: [{ itemId: item.id, qty: 1 }],
      discount: 0,
      discountType: 'percent',
      paymentMethod: 'fonepay',
    })
    expect(blocked.status).toBe(400)
    expect(blocked.body.error.code).toBe('PAYMENT_REQUIRED')

    const amount = item.price * 1.13
    const intentRes = await client.call('POST', '/payment-intents', { amount, method: 'fonepay' })
    expect(intentRes.status).toBe(201)
    const intent = intentRes.body.data.intent
    expect(intent.reference).toMatch(/^NB/)
    expect(intent.qr).toContain('KHATALAYA|FONEPAY')

    const saleBlocked = await client.call('POST', '/sales', {
      lines: [{ itemId: item.id, qty: 1 }],
      discount: 0,
      discountType: 'percent',
      paymentMethod: 'fonepay',
      paymentRef: intent.id,
    })
    expect(saleBlocked.status).toBe(400)
    expect(saleBlocked.body.error.code).toBe('PAYMENT_NOT_SETTLED')

    // webhook with bad signature
    const payload = JSON.stringify({ reference: intent.reference, status: 'paid', amount })
    const badHook = await ctx.app.request('/api/v1/webhooks/payments/fonepay', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-kh-signature': 'bad' },
      body: payload,
    })
    expect(badHook.status).toBe(401)

    const sig = createHmac('sha256', 'test-webhook-secret').update(payload).digest('hex')
    const goodHook = await ctx.app.request('/api/v1/webhooks/payments/fonepay', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-kh-signature': sig },
      body: payload,
    })
    expect(goodHook.status).toBe(200)

    const sale = await client.call('POST', '/sales', {
      lines: [{ itemId: item.id, qty: 1 }],
      discount: 0,
      discountType: 'percent',
      paymentMethod: 'fonepay',
      paymentRef: intent.id,
    })
    expect(sale.status).toBe(201)
    expect(sale.body.data.invoice.paymentMethod).toBe('fonepay')
  })

  it('syncs a batch of offline sales idempotently', async () => {
    const item = snapshot.items.find((i) => i.id === 'itm-1')!
    const beforeCount = snapshot.invoices.length
    const payload = {
      sales: [
        { clientUuid: 'q-1', lines: [{ itemId: item.id, qty: 1 }], discount: 0, discountType: 'percent', paymentMethod: 'cash' },
        { clientUuid: 'q-2', lines: [{ itemId: item.id, qty: 2 }], discount: 0, discountType: 'percent', paymentMethod: 'cash' },
        { clientUuid: 'q-1', lines: [{ itemId: item.id, qty: 1 }], discount: 0, discountType: 'percent', paymentMethod: 'cash' },
      ],
    }
    const res = await client.call('POST', '/sales/sync', payload)
    expect(res.status).toBe(200)
    expect(res.body.data.results.map((r: Json) => r.ok)).toEqual([true, true, true])
    expect(res.body.data.snapshot.invoices.length).toBe(beforeCount + 2)
  })

  it('handles held orders', async () => {
    const item = snapshot.items.find((i) => i.id === 'itm-1')!
    const hold = await client.call('POST', '/held-orders', {
      lines: [{ itemId: item.id, name: item.name, qty: 2, price: item.price, cost: item.cost }],
      discount: 0,
      discountType: 'percent',
      orderType: 'Dine-in',
    })
    expect(hold.status).toBe(200)
    expect(hold.body.data.snapshot.heldOrders).toHaveLength(1)
    const id = hold.body.data.heldOrderId
    const drop = await client.call('DELETE', `/held-orders/${id}`)
    expect(drop.status).toBe(200)
    expect(drop.body.data.snapshot.heldOrders).toHaveLength(0)
  })

  it('handles KDS transitions, stock adjustments, purchases and catalogue edits', async () => {
    const inv = snapshot.invoices.find((i) => i.kdsStatus && i.kdsStatus !== 'served')!
    const kds = await client.call('PATCH', `/invoices/${inv.id}/kds`, { status: 'served' })
    expect(kds.status).toBe(200)
    expect(kds.body.data.snapshot.invoices.find((i: { id: string }) => i.id === inv.id).kdsStatus).toBe('served')

    const ing = snapshot.inventory[0]
    const adjust = await client.call('POST', `/inventory/${ing.id}/adjust`, { delta: 5, type: 'adjustment', note: 'count' })
    expect(adjust.status).toBe(200)
    expect(adjust.body.data.snapshot.inventory.find((i: { id: string }) => i.id === ing.id).stock).toBeCloseTo(ing.stock + 5, 3)
    const waste = await client.call('POST', `/inventory/${ing.id}/adjust`, { delta: -99999, type: 'waste' })
    expect(waste.status).toBe(400)

    const supplier = snapshot.suppliers[0]
    const purchase = await client.call('POST', '/purchases', {
      supplierId: supplier.id,
      lines: [{ refId: ing.id, qty: 3, cost: ing.cost + 10 }],
      paymentStatus: 'credit',
    })
    expect(purchase.status).toBe(200)
    const snapAfter = purchase.body.data.snapshot as WorkspaceState
    expect(snapAfter.suppliers.find((s) => s.id === supplier.id)!.balance).toBeCloseTo(supplier.balance + purchase.body.data.snapshot.purchases.at(-1).total, 2)
    expect(snapAfter.movements[0].note).toMatch(/^PO-2083-/)

    const pay = await client.call('POST', `/suppliers/${supplier.id}/pay`, { amount: 100, method: 'cash' })
    expect(pay.status).toBe(200)
    const paidSnap = pay.body.data.snapshot as WorkspaceState
    expect(paidSnap.supplierPayments).toHaveLength(1)
    expect(paidSnap.supplierPayments[0]).toMatchObject({ supplierId: supplier.id, amount: 100, method: 'cash' })

    const created = await client.call('POST', '/items', {
      name: 'Test Momo',
      category: 'Momo',
      kind: 'dish',
      price: 150,
      cost: 60,
      station: 'Momo station',
      active: true,
    })
    expect(created.status).toBe(200)
    const newId = created.body.data.itemId
    expect(created.body.data.snapshot.items.some((i: { id: string }) => i.id === newId)).toBe(true)
    const patched = await client.call('PATCH', `/items/${newId}`, { price: 175 })
    expect(patched.body.data.snapshot.items.find((i: { id: string }) => i.id === newId).price).toBe(175)
    const archived = await client.call('DELETE', `/items/${newId}`)
    expect(archived.body.data.snapshot.items.find((i: { id: string }) => i.id === newId).active).toBe(false)
  })

  it('handles expenses, CBMS sync, reports and workspace settings', async () => {
    const expense = await client.call('POST', '/expenses', {
      category: 'Utilities',
      description: 'Test electricity',
      amount: 1200,
      paymentMethod: 'bank',
    })
    expect(expense.status).toBe(200)
    expect(expense.body.data.snapshot.expenses[0].description).toBe('Test electricity')

    const cbms = await client.call('POST', '/workspace/cbms/sync')
    expect(cbms.status).toBe(200)
    expect(cbms.body.data.syncedCount).toBeGreaterThan(0)
    expect(cbms.body.data.snapshot.invoices.every((i: { cbmsSynced: boolean }) => i.cbmsSynced)).toBe(true)

    const report = await client.call('GET', '/workspace/reports/summary?period=30d&branch=all')
    expect(report.status).toBe(200)
    expect(report.body.data.summary.count).toBeGreaterThan(100)
    expect(report.body.data.pnl.netSales).toBeGreaterThan(0)

    const settings = await client.call('PATCH', '/workspace/settings', { invoicePrefix: 'BL', vatRate: 0.13, theme: 'dark' })
    expect(settings.status).toBe(200)
    expect(settings.body.data.snapshot.settings.invoicePrefix).toBe('BL')

    const branch = await client.call('POST', '/workspace/branches', { name: 'Second Branch', address: 'Pokhara', phone: '061-123' })
    expect(branch.status).toBe(200)
    expect(branch.body.data.snapshot.branches).toHaveLength(3)
    expect(snapshot.branches).toHaveLength(2)
  })
})

describe('API: vertical operations and demo lifecycle', () => {
  it('handles salon bookings, hotel stays, gym renewals, staff and attendance', async () => {
    const setupA = setup()
    const { snapshot: salon } = await signupWithWorkspace(setupA.client, 'salon')
    const service = salon.items.find((i) => i.kind === 'service')!
    const booking = await setupA.client.call('POST', '/bookings', {
      kind: 'appointment',
      customerName: 'Guest One',
      serviceName: service.name,
      staffName: salon.staff[0].name,
      date: new Date().toISOString().slice(0, 10),
      time: '18:00',
      amount: service.price,
    })
    expect(booking.status).toBe(200)
    const bookingId = booking.body.data.bookingId
    const started = await setupA.client.call('PATCH', `/bookings/${bookingId}/status`, { status: 'in-progress' })
    expect(started.status).toBe(200)

    const setupB = setup()
    const { snapshot: hotel } = await signupWithWorkspace(setupB.client, 'hotel')
    const availableRoom = hotel.rooms.find((r) => r.status === 'available')!
    const stay = await setupB.client.call('POST', '/bookings', {
      kind: 'stay',
      customerName: 'Stay Guest',
      serviceName: `Room ${availableRoom.number}`,
      roomId: availableRoom.id,
      roomName: availableRoom.number,
      date: new Date().toISOString().slice(0, 10),
      time: '14:00',
      nights: 2,
      amount: availableRoom.rate * 2,
    })
    expect(stay.status).toBe(200)
    let snap = stay.body.data.snapshot as WorkspaceState
    expect(snap.rooms.find((r) => r.id === availableRoom.id)!.status).toBe('reserved')
    const checkIn = await setupB.client.call('PATCH', `/bookings/${stay.body.data.bookingId}/status`, { status: 'checked-in' })
    expect(checkIn.body.data.snapshot.rooms.find((r: { id: string }) => r.id === availableRoom.id).status).toBe('occupied')
    const checkOut = await setupB.client.call('PATCH', `/bookings/${stay.body.data.bookingId}/status`, { status: 'completed' })
    expect(checkOut.body.data.snapshot.rooms.find((r: { id: string }) => r.id === availableRoom.id).status).toBe('cleaning')

    const setupC = setup()
    const { snapshot: gym } = await signupWithWorkspace(setupC.client, 'gym')
    const member = gym.customers.find((c) => c.membership)!
    const renew = await setupC.client.call('POST', `/customers/${member.id}/membership/renew`, { days: 30 })
    expect(renew.status).toBe(200)
    expect(renew.body.data.expiresAt).toBeTruthy()

    const staffAdd = await setupA.client.call('POST', '/staff', {
      name: 'New Stylist',
      role: 'Stylist',
      phone: '+977 9800000000',
      salary: 30000,
      shift: 'Morning',
    })
    expect(staffAdd.status).toBe(200)
    const staffId = staffAdd.body.data.staffId
    const clock = await setupA.client.call('POST', `/staff/${staffId}/attendance/toggle`)
    expect(clock.status).toBe(200)
    expect(clock.body.data.state).toBe('in')
    const clockOut = await setupA.client.call('POST', `/staff/${staffId}/attendance/toggle`)
    expect(clockOut.body.data.state).toBe('out')
  })

  it('supports demo login, reset only for demo, and rejects reset for real orgs', async () => {
    const ctx = setup()
    const demo = await ctx.client.call('POST', '/auth/demo', { vertical: 'gym' })
    expect(demo.status).toBe(200)
    expect(demo.body.data.organization.verticalId).toBe('gym')
    expect(demo.body.data.organization.isDemo).toBe(true)
    const ws = await ctx.client.call('GET', '/workspace')
    expect(ws.body.data.snapshot.verticalId).toBe('gym')

    const reset = await ctx.client.call('POST', '/workspace/reset', { vertical: 'salon' })
    expect(reset.status).toBe(200)
    expect(reset.body.data.snapshot.verticalId).toBe('salon')

    // real org cannot reset
    const real = setup()
    await signupWithWorkspace(real.client, 'retail')
    const denied = await real.client.call('POST', '/workspace/reset', {})
    expect(denied.status).toBe(403)
    expect(denied.body.error.code).toBe('RESET_DEMO_ONLY')
  })

  it('rejects a second workspace for a real org but lets demo replace template', async () => {
    const ctx = setup()
    await signupWithWorkspace(ctx.client, 'restaurant')
    const again = await ctx.client.call('POST', '/workspace', { vertical: 'retail' })
    expect(again.status).toBe(409)

    const demo = setup()
    await demo.client.call('POST', '/auth/demo', { vertical: 'restaurant' })
    const replaced = await demo.client.call('POST', '/workspace', { vertical: 'hotel' })
    expect(replaced.status).toBe(200)
    expect(replaced.body.data.snapshot.verticalId).toBe('hotel')
  })
})


describe('API: platform admin console', () => {
  it('blocks regular members and lets allowlisted admins inspect and moderate tenants', async () => {
    const ctx = setup({ ADMIN_EMAILS: 'boss@example.com' })
    const owner = ctx.client
    const signup = await owner.call('POST', '/auth/signup', { name: 'Owner', email: 'owner@example.com', password: 'password123' })
    expect(signup.body.data.isAdmin).toBe(false)
    const ws = await owner.call('POST', '/workspace', { vertical: 'retail', orgName: 'Shop One', branchName: 'Main' })
    expect(ws.status).toBe(201)

    const denied = await owner.call('GET', '/admin/overview')
    expect(denied.status).toBe(403)
    expect(denied.body.error.code).toBe('ADMIN_REQUIRED')

    const admin = makeClient(ctx.app)
    const adminSignup = await admin.call('POST', '/auth/signup', { name: 'Boss', email: 'boss@example.com', password: 'password123' })
    expect(adminSignup.body.data.isAdmin).toBe(true)
    const me = await admin.call('GET', '/auth/me')
    expect(me.body.data.isAdmin).toBe(true)

    const overview = await admin.call('GET', '/admin/overview')
    expect(overview.status).toBe(200)
    expect(overview.body.data.stats.organizations).toBe(1)
    expect(overview.body.data.signupsByDay).toHaveLength(14)

    const orgs = await admin.call('GET', '/admin/organizations?filter=live')
    expect(orgs.body.data.organizations).toHaveLength(1)
    const orgId = orgs.body.data.organizations[0].id as string
    expect(orgs.body.data.organizations[0].name).toBe('Shop One')

    const users = await admin.call('GET', '/admin/users')
    expect(users.body.data.users.length).toBeGreaterThanOrEqual(2)

    const suspended = await admin.call('PATCH', `/admin/organizations/${orgId}`, { suspended: true })
    expect(suspended.status).toBe(200)
    expect(suspended.body.data.organization.suspendedAt).toBeTruthy()

    // Suspending revokes the owner's session, and a fresh login cannot open the workspace.
    const afterSuspend = await owner.call('GET', '/workspace')
    expect(afterSuspend.status).toBe(401)
    const relogin = await owner.call('POST', '/auth/login', { email: 'owner@example.com', password: 'password123' })
    expect(relogin.status).toBe(403)
    expect(relogin.body.error.code).toBe('WORKSPACE_SUSPENDED')
    const blocked = await owner.call('GET', '/workspace')
    expect(blocked.status).toBe(401)

    const reactivated = await admin.call('PATCH', `/admin/organizations/${orgId}`, { suspended: false })
    expect(reactivated.body.data.organization.suspendedAt).toBeNull()
    const reloginAgain = await owner.call('POST', '/auth/login', { email: 'owner@example.com', password: 'password123' })
    expect(reloginAgain.status).toBe(200)
    const reopened = await owner.call('GET', '/workspace')
    expect(reopened.status).toBe(200)

    const activity = await admin.call('GET', '/admin/activity')
    expect(activity.body.data.activity.some((a: Json) => String(a.action).includes('suspended'))).toBe(true)
  })

  it('deletes demo workspaces and cleans expired demos', async () => {
    const ctx = setup({ ADMIN_EMAILS: 'boss@example.com' })
    const demo = makeClient(ctx.app)
    const demoLogin = await demo.call('POST', '/auth/demo', { vertical: 'salon' })
    expect(demoLogin.status).toBe(200)
    const demoOrgId = demoLogin.body.data.organization.id as string

    const admin = makeClient(ctx.app)
    await admin.call('POST', '/auth/signup', { name: 'Boss', email: 'boss@example.com', password: 'password123' })

    const list = await admin.call('GET', '/admin/organizations?filter=demo')
    expect(list.body.data.organizations.some((o: Json) => o.id === demoOrgId)).toBe(true)

    const removed = await admin.call('DELETE', `/admin/organizations/${demoOrgId}`)
    expect(removed.status).toBe(200)
    const after = await admin.call('GET', '/admin/organizations?filter=demo')
    expect(after.body.data.organizations).toHaveLength(0)

    const live = await admin.call('POST', '/workspace', { vertical: 'gym', orgName: 'Real Gym', branchName: 'Main' })
    expect(live.status).toBe(201)
    const liveOrgId = live.body.data.snapshot ? (await admin.call('GET', '/admin/organizations?filter=live')).body.data.organizations[0].id : ''
    const denyDelete = await admin.call('DELETE', `/admin/organizations/${liveOrgId}`)
    expect(denyDelete.status).toBe(400)

    const cleanup = await admin.call('POST', '/admin/demo/cleanup')
    expect(cleanup.status).toBe(200)
    expect(cleanup.body.data.removed).toBe(0)
  })
})


describe('API: password reset, invites and reminders', () => {
  it('runs forgot-password and reset-password with single-use tokens', async () => {
    const ctx = setup()
    const owner = ctx.client
    const email = 'reset@example.com'
    await owner.call('POST', '/auth/signup', { name: 'Reset Owner', email, password: 'password123' })
    await owner.call('POST', '/workspace', { vertical: 'retail', orgName: 'Reset Shop', branchName: 'Main' })

    const unknown = await owner.call('POST', '/auth/forgot-password', { email: 'nobody@example.com' })
    expect(unknown.status).toBe(200)
    expect(unknown.body.data.devToken).toBeUndefined()

    const forgot = await owner.call('POST', '/auth/forgot-password', { email })
    expect(forgot.status).toBe(200)
    const token = forgot.body.data.devToken as string
    expect(token).toBeTruthy()

    const verify = await owner.call('POST', '/auth/verify-reset', { token })
    expect(verify.body.data.valid).toBe(true)
    expect(verify.body.data.email).toBe(email)

    const bad = await owner.call('POST', '/auth/reset-password', { token, password: 'short' })
    expect(bad.status).toBe(400)

    const reset = await owner.call('POST', '/auth/reset-password', { token, password: 'newpassword456' })
    expect(reset.status).toBe(200)

    const reuse = await owner.call('POST', '/auth/reset-password', { token, password: 'anotherpass789' })
    expect(reuse.status).toBe(400)
    expect(reuse.body.error.code).toBe('INVALID_TOKEN')

    const oldLogin = await owner.call('POST', '/auth/login', { email, password: 'password123' })
    expect(oldLogin.status).toBe(401)
    const newLogin = await owner.call('POST', '/auth/login', { email, password: 'newpassword456' })
    expect(newLogin.status).toBe(200)

    const queued = ctx.db.prepare("SELECT COUNT(*) AS count FROM notifications WHERE recipient = ? AND channel = 'email'").get(email) as { count: number }
    expect(queued.count).toBeGreaterThanOrEqual(1)
  })

  it('invites a team member without a password and accepts the invite into the workspace', async () => {
    const ctx = setup()
    const owner = ctx.client
    await signupWithWorkspace(owner, 'restaurant')

    const invite = await owner.call('POST', '/team', { name: 'Sita Gurung', email: 'sita@example.com', role: 'cashier' })
    expect(invite.status).toBe(201)
    const token = invite.body.data.invite.devToken as string
    expect(token).toBeTruthy()
    expect(invite.body.data.invite.email).toBe('sita@example.com')
    expect(invite.body.data.members.find((m: Json) => m.email === 'sita@example.com').invitePending).toBe(true)

    const sita = invite.body.data.members.find((m: Json) => m.email === 'sita@example.com')
    const resend = await owner.call('POST', `/team/${sita.id}/invite`)
    expect(resend.status).toBe(200)
    const freshToken = resend.body.data.invite.devToken as string
    expect(freshToken).toBeTruthy()
    expect(freshToken).not.toBe(token)

    const stale = await makeClient(ctx.app).call('POST', '/auth/accept-invite', { token, password: 'stalepassword1' })
    expect(stale.status).toBe(400)

    const invitee = makeClient(ctx.app)
    const check = await invitee.call('POST', '/auth/verify-reset', { token: freshToken, purpose: 'invite' })
    expect(check.body.data.valid).toBe(true)

    const accept = await invitee.call('POST', '/auth/accept-invite', { token: freshToken, password: 'sitaspassword1' })
    expect(accept.status).toBe(200)
    expect(accept.body.data.role).toBe('cashier')
    expect(accept.body.data.organization.name).toBe('Test Workspace')

    const ws = await invitee.call('GET', '/workspace')
    expect(ws.status).toBe(200)

    const teamAfter = await owner.call('GET', '/team')
    expect(teamAfter.body.data.members.find((m: Json) => m.email === 'sita@example.com').invitePending).toBe(false)

    const reuse = await makeClient(ctx.app).call('POST', '/auth/accept-invite', { token: freshToken, password: 'sitaspassword2' })
    expect(reuse.status).toBe(400)
  })

  it('records customer reminders in the notification outbox', async () => {
    const ctx = setup()
    const owner = ctx.client
    const { snapshot } = await signupWithWorkspace(owner, 'retail')
    const customer = snapshot.customers.find((c) => c.email) ?? snapshot.customers[0]
    const res = await owner.call('POST', `/customers/${customer.id}/reminders`)
    expect(res.status).toBe(200)
    const updated = (res.body.data.snapshot as WorkspaceState).customers.find((c) => c.id === customer.id)!
    expect(updated.lastReminderAt).toBeTruthy()
    const rows = ctx.db.prepare('SELECT COUNT(*) AS count FROM notifications WHERE org_id IS NOT NULL').get() as { count: number }
    expect(rows.count).toBeGreaterThanOrEqual(1)
  })
})


describe('API: HR leave and statutory payroll', () => {
  it('records and approves leave, then runs payroll once per month with upsert', async () => {
    const ctx = setup()
    const owner = ctx.client
    const { snapshot } = await signupWithWorkspace(owner, 'salon')
    const staff = snapshot.staff[0]

    const created = await owner.call('POST', '/staff/leave', {
      staffId: staff.id,
      type: 'annual',
      startDate: '2026-12-28',
      endDate: '2026-12-30',
      reason: 'Family function',
    })
    expect(created.status).toBe(200)
    const leave = (created.body.data.snapshot as WorkspaceState).leaveRequests[0]
    expect(leave.days).toBe(3)
    expect(leave.status).toBe('pending')

    const approved = await owner.call('PATCH', `/staff/leave/${leave.id}`, { status: 'approved' })
    expect(approved.status).toBe(200)
    expect((approved.body.data.snapshot as WorkspaceState).leaveRequests.find((l) => l.id === leave.id)!.status).toBe('approved')

    const badRange = await owner.call('POST', '/staff/leave', {
      staffId: staff.id,
      type: 'sick',
      startDate: '2026-12-30',
      endDate: '2026-12-28',
    })
    expect(badRange.status).toBe(400)

    const run = await owner.call('POST', '/staff/payroll/run', { month: '2026-12', workingDays: 26 })
    expect(run.status).toBe(200)
    expect(run.body.data.payroll.count).toBe(snapshot.staff.length)
    expect(run.body.data.payroll.totalNet).toBeGreaterThan(0)
    const payslips = (run.body.data.snapshot as WorkspaceState).payslips
    expect(payslips).toHaveLength(snapshot.staff.length)
    const slip = payslips.find((p) => p.staffId === staff.id)!
    expect(slip.gross).toBe(staff.salary)
    expect(slip.ssfEmployee).toBeGreaterThan(0)
    expect(slip.tax).toBeGreaterThanOrEqual(0)

    const rerun = await owner.call('POST', '/staff/payroll/run', { month: '2026-12', workingDays: 26 })
    expect(rerun.status).toBe(200)
    expect((rerun.body.data.snapshot as WorkspaceState).payslips).toHaveLength(snapshot.staff.length)

    const badMonth = await owner.call('POST', '/staff/payroll/run', { month: '2026-13' })
    expect(badMonth.status).toBe(400)
  })
})


describe('API: split payments', () => {
  it('settles a bill across cash, udhaaro and a FonePay intent, and rejects mismatches', async () => {
    const ctx = setup()
    const client = ctx.client
    const { snapshot } = await signupWithWorkspace(client, 'retail')
    const item = snapshot.items.find((i) => i.price > 0 && !i.trackStock) ?? snapshot.items[0]
    const customer = snapshot.customers[0]
    const total = Math.round(item.price * 1.13 * 100) / 100

    const mismatch = await client.call('POST', '/sales', {
      lines: [{ itemId: item.id, qty: 1 }],
      discount: 0,
      discountType: 'percent',
      paymentMethod: 'cash',
      tenders: [
        { method: 'cash', amount: 10 },
        { method: 'esewa', amount: 10 },
      ],
    })
    expect(mismatch.status).toBe(400)
    expect(mismatch.body.error.code).toBe('PAYMENT_MISMATCH')

    const creditPart = Math.round((total - 100) * 100) / 100
    const before = Number(customer.creditBalance)
    const split = await client.call('POST', '/sales', {
      lines: [{ itemId: item.id, qty: 1 }],
      discount: 0,
      discountType: 'percent',
      paymentMethod: 'cash',
      customerId: customer.id,
      tenders: [
        { method: 'cash', amount: 100 },
        { method: 'credit', amount: creditPart },
      ],
    })
    expect(split.status).toBe(201)
    const inv = split.body.data.invoice
    expect(inv.status).toBe('credit')
    expect(inv.tenders).toHaveLength(2)
    expect(inv.tenders.find((t: Json) => t.method === 'credit').amount).toBeCloseTo(creditPart, 2)
    const afterCustomer = (split.body.data.snapshot as WorkspaceState).customers.find((c) => c.id === customer.id)!
    expect(afterCustomer.creditBalance).toBeCloseTo(before + creditPart, 2)
    expect(afterCustomer.points).toBe(customer.points + Math.floor(total / 100))

    // FonePay leg through a settled payment intent
    const intentRes = await client.call('POST', '/payment-intents', { amount: 50, method: 'fonepay' })
    expect(intentRes.status).toBe(201)
    const intentId = intentRes.body.data.intent.id as string
    const settled = await client.call('POST', `/payment-intents/${intentId}/simulate`)
    expect(settled.status).toBe(200)

    const withQr = await client.call('POST', '/sales', {
      lines: [{ itemId: item.id, qty: 1 }],
      discount: 0,
      discountType: 'percent',
      paymentMethod: 'fonepay',
      tenders: [
        { method: 'fonepay', amount: 50, ref: intentId },
        { method: 'cash', amount: Math.round((total - 50) * 100) / 100 },
      ],
    })
    expect(withQr.status).toBe(201)
    expect(withQr.body.data.invoice.tenders.find((t: Json) => t.method === 'fonepay').ref).toBe(intentId)

    const reuse = await client.call('POST', '/sales', {
      lines: [{ itemId: item.id, qty: 1 }],
      discount: 0,
      discountType: 'percent',
      paymentMethod: 'cash',
      tenders: [
        { method: 'fonepay', amount: 50, ref: intentId },
        { method: 'cash', amount: Math.round((total - 50) * 100) / 100 },
      ],
    })
    expect(reuse.status).toBe(400)
    expect(reuse.body.error.code).toBe('PAYMENT_USED')

    const overLimit = await client.call('POST', '/sales', {
      lines: [{ itemId: item.id, qty: 1000 }],
      discount: 0,
      discountType: 'percent',
      paymentMethod: 'cash',
      customerId: customer.id,
      tenders: [
        { method: 'cash', amount: 10 },
        { method: 'credit', amount: Math.round((Math.round(item.price * 1000 * 1.13 * 100) / 100 - 10) * 100) / 100 },
      ],
    })
    expect(overLimit.status).toBe(400)
    expect(overLimit.body.error.code).toBe('CREDIT_LIMIT')
  })
})


describe('API: sales returns and credit notes', () => {
  it('reverses VAT and restocks recipe ingredients, then blocks over-returns', async () => {
    const ctx = setup()
    const client = ctx.client
    const { snapshot } = await signupWithWorkspace(client, 'restaurant')
    const momo = snapshot.items.find((i) => i.name === 'Chicken Momo' && i.recipe && i.recipe.length > 0)!
    const recipe = momo.recipe![0]
    const ingBefore = snapshot.inventory.find((i) => i.id === recipe.inventoryId)!.stock

    const sale = await client.call('POST', '/sales', {
      lines: [{ itemId: momo.id, qty: 2 }],
      discount: 0,
      discountType: 'percent',
      paymentMethod: 'cash',
    })
    expect(sale.status).toBe(201)
    const invoice = sale.body.data.invoice
    const ingAfterSale = (sale.body.data.snapshot as WorkspaceState).inventory.find((i) => i.id === recipe.inventoryId)!.stock
    expect(ingAfterSale).toBeCloseTo(ingBefore - recipe.qty * 2, 3)

    const part = await client.call('POST', `/invoices/${invoice.id}/returns`, {
      lines: [{ itemId: momo.id, qty: 1 }],
      restock: true,
      reason: 'Cold momo',
    })
    expect(part.status).toBe(201)
    expect(part.body.data.creditNote.number).toMatch(/^CN-2083-\d{4}$/)
    const snap = part.body.data.snapshot as WorkspaceState
    expect(snap.creditNotes).toHaveLength(1)
    expect(snap.creditNotes[0].total).toBeCloseTo(invoice.total / 2, 1)
    expect(snap.creditNotes[0].restock).toBe(true)
    const ingAfterReturn = snap.inventory.find((i) => i.id === recipe.inventoryId)!.stock
    expect(ingAfterReturn).toBeCloseTo(ingAfterSale + recipe.qty, 3)
    expect(snap.movements.some((m) => m.type === 'return' && m.qty > 0)).toBe(true)

    const tooMany = await client.call('POST', `/invoices/${invoice.id}/returns`, {
      lines: [{ itemId: momo.id, qty: 2 }],
      restock: true,
    })
    expect(tooMany.status).toBe(400)
    expect(tooMany.body.error.code).toBe('RETURN_QTY')

    const rest = await client.call('POST', `/invoices/${invoice.id}/returns`, {
      lines: [{ itemId: momo.id, qty: 1 }],
      restock: false,
    })
    expect(rest.status).toBe(201)
    const totalReturned = (rest.body.data.snapshot as WorkspaceState).creditNotes.reduce((sum, cn) => sum + cn.total, 0)
    expect(totalReturned).toBeCloseTo(invoice.total, 2)

    const closed = await client.call('POST', `/invoices/${invoice.id}/returns`, {
      lines: [{ itemId: momo.id, qty: 1 }],
    })
    expect(closed.status).toBe(400)
  })

  it('reduces khata balance and loyalty points when a credit sale is returned', async () => {
    const ctx = setup()
    const client = ctx.client
    const { snapshot } = await signupWithWorkspace(client, 'retail')
    const item = snapshot.items.find((i) => i.price > 0 && !i.trackStock) ?? snapshot.items[0]
    const createdCustomer = await client.call('POST', '/customers', { name: 'Khata Tester', phone: '+977 9800000099', creditLimit: 100000 })
    expect(createdCustomer.status).toBe(200)
    const customer = (createdCustomer.body.data.snapshot as WorkspaceState).customers.find((c) => c.name === 'Khata Tester')!
    const sale = await client.call('POST', '/sales', {
      lines: [{ itemId: item.id, qty: 2 }],
      discount: 0,
      discountType: 'percent',
      paymentMethod: 'credit',
      customerId: customer.id,
    })
    expect(sale.status).toBe(201)
    const afterSale = (sale.body.data.snapshot as WorkspaceState).customers.find((c) => c.id === customer.id)!
    const invoice = sale.body.data.invoice

    const ret = await client.call('POST', `/invoices/${invoice.id}/returns`, {
      lines: [{ itemId: item.id, qty: 1 }],
      restock: false,
    })
    expect(ret.status).toBe(201)
    const afterReturn = (ret.body.data.snapshot as WorkspaceState).customers.find((c) => c.id === customer.id)!
    expect(afterReturn.creditBalance).toBeCloseTo(afterSale.creditBalance - invoice.total / 2, 1)
    expect(afterReturn.points).toBeLessThan(afterSale.points)
  })
})
