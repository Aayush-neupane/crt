import { calcTotals, round2 } from '../../src/lib/calc'
import { calcPayroll } from '../../src/lib/payroll'
import type { CartLine } from '../../src/lib/calc'
import { bsYear } from '../../src/lib/format'
import type { PaymentMethod } from '../../src/lib/types'
import type { AuthContext, Role } from './auth'
import { get, run, transaction, type Db } from './db'
import { badRequest, conflict, forbidden, notFound, AppError } from './http'
import type { Config } from './config'
import { sendNotification } from './notify'
import {
  kathmanduDate,
  kathmanduTime,
  newId,
  nowIso,
  optionalText,
  parseJson,
  round3,
  safeNumber,
} from './utils'

type Row = Record<string, any>
type OrgAuth = AuthContext & { orgId: string; role: Role }

export function audit(db: Db, auth: Pick<AuthContext, 'userId' | 'name' | 'orgId'>, action: string, entity: string, meta?: unknown) {
  if (!auth.orgId) return
  run(
    db,
    'INSERT INTO audit_logs (org_id, id, at, user_id, user_name, action, entity, meta) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    auth.orgId,
    newId('aud'),
    nowIso(),
    auth.userId,
    auth.name,
    action,
    entity,
    meta === undefined ? null : JSON.stringify(meta),
  )
}

export function getSettings(db: Db, orgId: string) {
  const row = get<Row>(db, 'SELECT * FROM settings WHERE org_id = ?', orgId)
  if (!row) throw notFound('Workspace settings not found.')
  return row
}

export function getOrg(db: Db, orgId: string) {
  const row = get<Row>(db, 'SELECT * FROM organizations WHERE id = ?', orgId)
  if (!row) throw notFound('Workspace not found.')
  return row
}

function resolveBranch(db: Db, orgId: string, branchId?: string) {
  if (branchId) {
    const found = get<Row>(db, 'SELECT id FROM branches WHERE org_id = ? AND id = ?', orgId, branchId)
    if (found) return found.id as string
  }
  const main = get<Row>(db, 'SELECT id FROM branches WHERE org_id = ? ORDER BY is_main DESC, rowid LIMIT 1', orgId)
  if (!main) throw notFound('No branch found.')
  return main.id as string
}

/* ---------------------------------- Sales ---------------------------------- */

export interface SaleLineInput {
  itemId: string
  qty: number
}

export interface SaleTenderInput {
  method: PaymentMethod
  amount: number
  ref?: string
}

export interface SaleInput {
  clientUuid?: string
  lines: SaleLineInput[]
  discount: number
  discountType: 'percent' | 'amount'
  paymentMethod: PaymentMethod
  tenders?: SaleTenderInput[]
  customerId?: string
  orderType?: string
  tableId?: string
  note?: string
  branchId?: string
  staffName?: string
  paymentRef?: string
}

export function recordSale(db: Db, auth: OrgAuth, input: SaleInput) {
  const orgId = auth.orgId
  return transaction(db, () => {
    if (input.clientUuid) {
      const existing = get<Row>(db, 'SELECT id FROM invoices WHERE org_id = ? AND client_uuid = ?', orgId, input.clientUuid)
      if (existing) return { invoiceId: existing.id as string, replayed: true }
    }
    if (input.lines.length === 0) throw badRequest('Add at least one item to the bill.')
    const settings = getSettings(db, orgId)
    const methods = parseJson<Record<string, boolean>>(settings.payment_methods, {})
    const org = getOrg(db, orgId)
    const lines: CartLine[] = []
    for (const line of input.lines) {
      if (!Number.isFinite(line.qty) || line.qty <= 0) throw badRequest('Quantity must be greater than zero.')
      const item = get<Row>(db, 'SELECT * FROM items WHERE org_id = ? AND id = ?', orgId, line.itemId)
      if (!item) throw badRequest(`Item not found: ${line.itemId}`)
      lines.push({
        itemId: item.id,
        name: item.name,
        qty: line.qty,
        price: Number(item.price),
        cost: Number(item.cost),
        station: item.station ?? undefined,
      })
    }

    const totals = calcTotals(lines, Number(settings.vat_rate), input.discount, input.discountType)

    // Tenders: a single method is just one tender; split payments arrive as an explicit list.
    const tenders: { method: PaymentMethod; amount: number; ref?: string }[] = (
      input.tenders && input.tenders.length > 0
        ? input.tenders
        : [{ method: input.paymentMethod, amount: totals.total, ref: input.paymentRef }]
    ).map((t) => ({ method: t.method, amount: round2(t.amount), ref: optionalText(t.ref) ?? undefined }))
    if (tenders.length === 0) throw badRequest('Add at least one payment method.')
    for (const t of tenders) {
      if (!methods[t.method]) throw badRequest('That payment method is turned off in Settings.')
      if (!(t.amount > 0)) throw badRequest('Payment amounts must be greater than zero.')
    }
    const tenderTotal = round2(tenders.reduce((sum, t) => sum + t.amount, 0))
    if (Math.abs(tenderTotal - totals.total) > 0.01) {
      throw badRequest(`Payment amounts (NPR ${tenderTotal.toLocaleString('en-IN')}) must add up to the bill total (NPR ${totals.total.toLocaleString('en-IN')}).`, 'PAYMENT_MISMATCH')
    }
    const creditTotal = round2(tenders.filter((t) => t.method === 'credit').reduce((sum, t) => sum + t.amount, 0))
    const primaryMethod: PaymentMethod = tenders.length === 1 ? tenders[0].method : (tenders.find((t) => t.method !== 'credit')?.method ?? 'credit')

    let customer: Row | undefined
    if (input.customerId) {
      customer = get<Row>(db, 'SELECT * FROM customers WHERE org_id = ? AND id = ?', orgId, input.customerId)
      if (!customer) throw badRequest('Customer not found.')
    }
    if (creditTotal > 0) {
      if (!customer) throw badRequest('Choose a customer to record an udhaaro (credit) sale.')
      if (Number(customer.credit_balance) + creditTotal > Number(customer.credit_limit) + 0.001) {
        const available = Math.max(0, Number(customer.credit_limit) - Number(customer.credit_balance))
        throw badRequest(`Credit limit exceeded for ${customer.name}. Available: NPR ${available.toLocaleString('en-IN')}`, 'CREDIT_LIMIT')
      }
    }

    for (const t of tenders) {
      if (t.method !== 'fonepay') continue
      if (!t.ref) throw badRequest('FonePay payments require a settled payment intent.', 'PAYMENT_REQUIRED')
      const intent = get<Row>(db, 'SELECT * FROM payment_intents WHERE org_id = ? AND id = ?', orgId, t.ref)
      if (!intent || intent.status !== 'paid' || intent.method !== 'fonepay') {
        throw badRequest('Payment intent has not been settled.', 'PAYMENT_NOT_SETTLED')
      }
      if (intent.invoice_id) throw badRequest('That payment intent has already been used on another bill.', 'PAYMENT_USED')
      if (Math.abs(Number(intent.amount) - t.amount) > 0.01) {
        throw badRequest('Payment amount does not match the bill total.', 'PAYMENT_MISMATCH')
      }
    }

    const now = new Date()
    const nowDateTime = now.toISOString()
    const branchId = resolveBranch(db, orgId, input.branchId)
    const seq = Number(settings.invoice_seq) + 1
    const number = `${settings.invoice_prefix}-${bsYear(now)}-${String(seq).padStart(4, '0')}`
    const invoiceId = newId('inv')
    const status = creditTotal > 0 ? 'credit' : 'paid'
    const kdsStatus = org.vertical_id === 'restaurant' ? 'new' : null
    const fonepayRef = tenders.find((t) => t.method === 'fonepay')?.ref ?? null

    run(
      db,
      `INSERT INTO invoices (org_id, id, branch_id, number, client_uuid, date, customer_id, customer_name,
         subtotal, discount, vat, total, payment_method, tenders, status, cbms_synced, pending_sync,
         order_type, table_id, kds_status, staff_name, note, payment_ref, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, ?, ?)`,
      orgId,
      invoiceId,
      branchId,
      number,
      input.clientUuid ?? null,
      nowDateTime,
      customer?.id ?? null,
      customer?.name ?? null,
      totals.subtotal,
      totals.discount,
      totals.vat,
      totals.total,
      primaryMethod,
      JSON.stringify(tenders),
      status,
      input.orderType ?? null,
      input.tableId ?? null,
      kdsStatus,
      input.staffName ?? auth.name,
      input.note ?? null,
      fonepayRef ?? input.paymentRef ?? null,
      nowDateTime,
    )
    lines.forEach((line, index) => {
      run(
        db,
        'INSERT INTO invoice_lines (org_id, invoice_id, line_no, item_id, name, qty, price, cost, station) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        orgId,
        invoiceId,
        index + 1,
        line.itemId,
        line.name,
        line.qty,
        line.price,
        line.cost,
        line.station ?? null,
      )
    })
    run(db, 'UPDATE settings SET invoice_seq = ?, updated_at = ? WHERE org_id = ?', seq, nowDateTime, orgId)

    // Deduct stock and append movements
    for (const line of lines) {
      const item = get<Row>(db, 'SELECT * FROM items WHERE org_id = ? AND id = ?', orgId, line.itemId)
      if (!item) continue
      const recipe = item.recipe ? parseJson<{ inventoryId: string; qty: number }[]>(item.recipe, []) : []
      if (recipe.length > 0) {
        for (const part of recipe) {
          const ing = get<Row>(db, 'SELECT * FROM inventory_items WHERE org_id = ? AND id = ?', orgId, part.inventoryId)
          if (!ing) continue
          const delta = round3(part.qty * line.qty)
          run(
            db,
            'UPDATE inventory_items SET stock = ?, updated_at = ? WHERE org_id = ? AND id = ?',
            round3(Number(ing.stock) - delta),
            nowDateTime,
            orgId,
            ing.id,
          )
          run(
            db,
            'INSERT INTO stock_movements (org_id, id, date, ref_id, name, kind, type, qty, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            orgId,
            newId('mov'),
            nowDateTime,
            ing.id,
            ing.name,
            'inventory',
            'sale',
            -delta,
            number,
          )
        }
      } else if (item.track_stock) {
        run(
          db,
          'UPDATE items SET stock = ?, updated_at = ? WHERE org_id = ? AND id = ?',
          round3(Number(item.stock ?? 0) - line.qty),
          nowDateTime,
          orgId,
          item.id,
        )
        run(
          db,
          'INSERT INTO stock_movements (org_id, id, date, ref_id, name, kind, type, qty, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          orgId,
          newId('mov'),
          nowDateTime,
          item.id,
          item.name,
          'item',
          'sale',
          -line.qty,
          number,
        )
      }
    }

    if (customer) {
      const points = Number(customer.points) + Math.floor(totals.total / 100)
      const credit = creditTotal > 0
        ? round2(Number(customer.credit_balance) + creditTotal)
        : Number(customer.credit_balance)
      run(db, 'UPDATE customers SET points = ?, credit_balance = ? WHERE org_id = ? AND id = ?', points, credit, orgId, customer.id)
    }

    if (input.tableId) {
      run(db, 'UPDATE dining_tables SET status = ? WHERE org_id = ? AND id = ?', 'free', orgId, input.tableId)
    }

    for (const t of tenders) {
      if (t.method === 'fonepay' && t.ref) {
        run(db, 'UPDATE payment_intents SET invoice_id = ? WHERE org_id = ? AND id = ?', invoiceId, orgId, t.ref)
      }
    }

    audit(db, auth, `Created invoice ${number}`, 'Sale', { invoiceId, total: totals.total })
    return { invoiceId, replayed: false }
  })
}

export interface ReturnInput {
  lines: { itemId: string; qty: number }[]
  restock?: boolean
  reason?: string
}

export function recordReturn(db: Db, auth: OrgAuth, invoiceId: string, input: ReturnInput) {
  const orgId = auth.orgId
  return transaction(db, () => {
    const invoice = get<Row>(db, 'SELECT * FROM invoices WHERE org_id = ? AND id = ?', orgId, invoiceId)
    if (!invoice) throw notFound('Invoice not found.')
    if (!input.lines || input.lines.length === 0) throw badRequest('Select at least one item to return.')
    const invLines = db.prepare('SELECT * FROM invoice_lines WHERE org_id = ? AND invoice_id = ? ORDER BY line_no').all(orgId, invoiceId) as Row[]
    const lineByItem = new Map(invLines.map((l) => [l.item_id as string, l]))
    const returnedRows = db
      .prepare(
        `SELECT l.item_id, SUM(l.qty) AS qty FROM credit_note_lines l
           JOIN credit_notes c ON c.org_id = l.org_id AND c.id = l.credit_note_id
          WHERE c.org_id = ? AND c.invoice_id = ? GROUP BY l.item_id`,
      )
      .all(orgId, invoiceId) as Row[]
    const returnedQty = new Map(returnedRows.map((r) => [r.item_id as string, Number(r.qty)]))
    const returnedTotalRow = get<Row>(db, 'SELECT COALESCE(SUM(total), 0) AS total FROM credit_notes WHERE org_id = ? AND invoice_id = ?', orgId, invoiceId)
    const alreadyReturned = Number(returnedTotalRow?.total ?? 0)

    const requested = new Map<string, number>()
    for (const line of input.lines) {
      if (!(line.qty > 0)) throw badRequest('Return quantity must be greater than zero.')
      requested.set(line.itemId, round3((requested.get(line.itemId) ?? 0) + line.qty))
    }

    const subtotalInvoice = Number(invoice.subtotal)
    const vatRatio = subtotalInvoice > 0 ? Number(invoice.vat) / subtotalInvoice : 0
    const prepared: { itemId: string; name: string; qty: number; price: number; cost: number; taxable: number; vat: number; total: number }[] = []
    for (const [itemId, qty] of requested) {
      const invLine = lineByItem.get(itemId)
      if (!invLine) throw badRequest('That item is not part of this invoice.')
      const remaining = round3(Number(invLine.qty) - (returnedQty.get(itemId) ?? 0))
      if (qty > remaining + 0.0005) {
        throw badRequest(`Cannot return ${qty} × ${invLine.name}: only ${remaining} left on this bill.`, 'RETURN_QTY')
      }
      const lineGross = qty * Number(invLine.price)
      const discountShare = subtotalInvoice > 0 ? round2(Number(invoice.discount) * (lineGross / subtotalInvoice)) : 0
      const taxable = round2(lineGross - discountShare)
      const vat = round2(taxable * vatRatio)
      prepared.push({
        itemId,
        name: invLine.name,
        qty,
        price: Number(invLine.price),
        cost: Number(invLine.cost),
        taxable,
        vat,
        total: round2(taxable + vat),
      })
    }

    const subtotal = round2(prepared.reduce((s, l) => s + l.taxable, 0))
    const vat = round2(prepared.reduce((s, l) => s + l.vat, 0))
    let total = round2(prepared.reduce((s, l) => s + l.total, 0))
    const remainingTotal = round2(Number(invoice.total) - alreadyReturned)
    if (remainingTotal <= 0.009) throw conflict('This invoice has already been fully returned.', 'ALREADY_RETURNED')
    if (total > remainingTotal + 0.02) throw conflict('Return amount exceeds the remaining bill value.', 'RETURN_TOTAL')
    // When the last remaining quantity is returned, absorb rounding so totals reconcile exactly.
    const fullyReturned = invLines.every((l) => (returnedQty.get(l.item_id) ?? 0) + (requested.get(l.item_id) ?? 0) >= Number(l.qty) - 0.0005)
    let vatOut = vat
    if (fullyReturned && Math.abs(total - remainingTotal) > 0.001) {
      total = remainingTotal
      vatOut = Math.max(0, round2(total - subtotal))
    }

    const now = new Date()
    const nowDateTime = now.toISOString()
    const year = bsYear(now)
    const countRow = get<Row>(db, 'SELECT COUNT(*) AS count FROM credit_notes WHERE org_id = ? AND number LIKE ?', orgId, `CN-${year}-%`)
    const number = `CN-${year}-${String(Number(countRow?.count ?? 0) + 1).padStart(4, '0')}`
    const id = newId('cn')
    const restock = input.restock !== false

    run(
      db,
      `INSERT INTO credit_notes (org_id, id, number, invoice_id, invoice_number, date, branch_id, customer_id, customer_name, reason, subtotal, vat, total, restock, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      orgId,
      id,
      number,
      invoiceId,
      invoice.number,
      nowDateTime,
      invoice.branch_id,
      invoice.customer_id ?? null,
      invoice.customer_name ?? null,
      optionalText(input.reason),
      subtotal,
      vatOut,
      total,
      restock ? 1 : 0,
      nowDateTime,
    )
    prepared.forEach((line, index) => {
      run(
        db,
        'INSERT INTO credit_note_lines (org_id, credit_note_id, line_no, item_id, name, qty, price, cost) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        orgId,
        id,
        index + 1,
        line.itemId,
        line.name,
        line.qty,
        line.price,
        line.cost,
      )
      if (!restock) return
      const item = get<Row>(db, 'SELECT * FROM items WHERE org_id = ? AND id = ?', orgId, line.itemId)
      if (!item) return
      const recipe = item.recipe ? parseJson<{ inventoryId: string; qty: number }[]>(item.recipe, []) : []
      if (recipe.length > 0) {
        for (const part of recipe) {
          const ing = get<Row>(db, 'SELECT * FROM inventory_items WHERE org_id = ? AND id = ?', orgId, part.inventoryId)
          if (!ing) continue
          const delta = round3(part.qty * line.qty)
          run(db, 'UPDATE inventory_items SET stock = ?, updated_at = ? WHERE org_id = ? AND id = ?', round3(Number(ing.stock) + delta), nowDateTime, orgId, ing.id)
          run(
            db,
            'INSERT INTO stock_movements (org_id, id, date, ref_id, name, kind, type, qty, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            orgId, newId('mov'), nowDateTime, ing.id, ing.name, 'inventory', 'return', delta, number,
          )
        }
      } else if (item.track_stock) {
        run(db, 'UPDATE items SET stock = ?, updated_at = ? WHERE org_id = ? AND id = ?', round3(Number(item.stock ?? 0) + line.qty), nowDateTime, orgId, item.id)
        run(
          db,
          'INSERT INTO stock_movements (org_id, id, date, ref_id, name, kind, type, qty, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          orgId, newId('mov'), nowDateTime, item.id, item.name, 'item', 'return', line.qty, number,
        )
      }
    })

    if (invoice.customer_id) {
      const customer = get<Row>(db, 'SELECT * FROM customers WHERE org_id = ? AND id = ?', orgId, invoice.customer_id)
      if (customer) {
        const tenders = invoice.tenders ? parseJson<{ method: string; amount: number }[]>(invoice.tenders, []) : []
        const creditPortion = tenders.length > 0
          ? tenders.filter((t) => t.method === 'credit').reduce((s, t) => s + Number(t.amount), 0)
          : invoice.payment_method === 'credit'
            ? Number(invoice.total)
            : 0
        const creditRatio = Number(invoice.total) > 0 ? creditPortion / Number(invoice.total) : 0
        const creditReduction = Math.min(Number(customer.credit_balance), round2(total * creditRatio))
        const points = Math.max(0, Number(customer.points) - Math.floor(total / 100))
        run(
          db,
          'UPDATE customers SET credit_balance = ?, points = ? WHERE org_id = ? AND id = ?',
          Math.max(0, round2(Number(customer.credit_balance) - creditReduction)),
          points,
          orgId,
          customer.id,
        )
      }
    }

    audit(db, auth, `Credit note ${number} against ${invoice.number} (NPR ${total.toLocaleString('en-IN')})`, 'Return', { creditNoteId: id, invoiceId })
    return { creditNoteId: id, number, total }
  })
}

export function updateKdsStatus(db: Db, auth: OrgAuth, invoiceId: string, status: 'new' | 'preparing' | 'ready' | 'served') {
  const inv = get<Row>(db, 'SELECT id, number, kds_status FROM invoices WHERE org_id = ? AND id = ?', auth.orgId, invoiceId)
  if (!inv) throw notFound('Invoice not found.')
  run(db, 'UPDATE invoices SET kds_status = ? WHERE org_id = ? AND id = ?', status, auth.orgId, invoiceId)
  audit(db, auth, `KDS ${inv.number} → ${status}`, 'Kitchen')
}

/* -------------------------------- Payments -------------------------------- */

export function createPaymentIntent(
  db: Db,
  config: Config,
  auth: OrgAuth,
  input: { amount: number; method: 'fonepay' | 'esewa' | 'khalti'; branchId?: string },
) {
  const org = getOrg(db, auth.orgId)
  const id = newId('pi')
  const reference = `NB${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`
  const payload = {
    qr: `KHATALAYA|${input.method.toUpperCase()}|${org.name}|${input.amount.toFixed(2)}|${reference}`,
    expiresAt: new Date(Date.now() + 15 * 60000).toISOString(),
  }
  run(
    db,
    `INSERT INTO payment_intents (org_id, id, branch_id, amount, method, reference, status, provider_payload, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
    auth.orgId,
    id,
    input.branchId ? resolveBranch(db, auth.orgId, input.branchId) : null,
    round2(input.amount),
    input.method,
    reference,
    JSON.stringify(payload),
    nowIso(),
  )
  return { id, reference, amount: round2(input.amount), method: input.method, status: 'pending', ...payload }
}

export function settlePaymentIntent(db: Db, config: Config, auth: OrgAuth, intentId: string) {
  if (!config.demoPayments) throw forbidden('Simulated settlement is disabled.', 'DEMO_PAYMENTS_DISABLED')
  const intent = get<Row>(db, 'SELECT * FROM payment_intents WHERE org_id = ? AND id = ?', auth.orgId, intentId)
  if (!intent) throw notFound('Payment intent not found.')
  if (intent.status === 'paid') return intent
  if (intent.status !== 'pending') throw conflict('Payment intent is no longer pending.')
  const now = nowIso()
  run(db, "UPDATE payment_intents SET status = 'paid', settled_at = ? WHERE org_id = ? AND id = ?", now, auth.orgId, intentId)
  audit(db, auth, `Payment settled (${intent.method}) ${intent.reference}`, 'Payment')
  const updated = get<Row>(db, 'SELECT * FROM payment_intents WHERE org_id = ? AND id = ?', auth.orgId, intentId)
  if (!updated) throw notFound('Payment intent not found.')
  return updated
}

export function settlePaymentByReference(db: Db, provider: string, reference: string, amount: number) {
  const intent = get<Row>(db, 'SELECT * FROM payment_intents WHERE reference = ?', reference)
  if (!intent) throw notFound('Payment intent not found.')
  if (intent.method !== provider) throw badRequest('Provider mismatch.')
  if (Math.abs(Number(intent.amount) - amount) > 0.01) throw badRequest('Amount mismatch.')
  if (intent.status === 'paid') return intent
  run(db, "UPDATE payment_intents SET status = 'paid', settled_at = ? WHERE org_id = ? AND id = ?", nowIso(), intent.org_id, intent.id)
  return intent
}

/* -------------------------------- Inventory -------------------------------- */

export function adjustStock(
  db: Db,
  auth: OrgAuth,
  refId: string,
  input: { delta: number; type: 'adjustment' | 'waste'; note?: string },
) {
  if (!Number.isFinite(input.delta) || input.delta === 0) throw badRequest('Enter a non-zero stock adjustment.')
  return transaction(db, () => {
    const now = nowIso()
    const inv = get<Row>(db, 'SELECT * FROM inventory_items WHERE org_id = ? AND id = ?', auth.orgId, refId)
    const itm = inv ? undefined : get<Row>(db, 'SELECT * FROM items WHERE org_id = ? AND id = ?', auth.orgId, refId)
    if (!inv && !itm) throw notFound('Stock item not found.')
    if (itm && !itm.track_stock) throw badRequest('That item is not stock-tracked.')
    const current = inv ? Number(inv.stock) : Number(itm?.stock ?? 0)
    if (input.type === 'waste' && current + input.delta < 0) throw badRequest('Waste quantity cannot exceed available stock.')
    const nextStock = round3(current + input.delta)
    if (inv) {
      run(db, 'UPDATE inventory_items SET stock = ?, updated_at = ? WHERE org_id = ? AND id = ?', nextStock, now, auth.orgId, refId)
    } else if (itm) {
      run(db, 'UPDATE items SET stock = ?, updated_at = ? WHERE org_id = ? AND id = ?', nextStock, now, auth.orgId, refId)
    }
    const name = inv?.name ?? itm?.name ?? 'Item'
    run(
      db,
      'INSERT INTO stock_movements (org_id, id, date, ref_id, name, kind, type, qty, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      auth.orgId,
      newId('mov'),
      now,
      refId,
      name,
      inv ? 'inventory' : 'item',
      input.type,
      input.delta,
      optionalText(input.note),
    )
    audit(db, auth, `${input.type === 'waste' ? 'Logged wastage' : 'Adjusted stock'} for ${name}`, 'Inventory')
  })
}

export interface PurchaseInput {
  supplierId: string
  lines: { refId: string; qty: number; cost: number }[]
  paymentStatus: 'paid' | 'credit'
  branchId?: string
}

export function receivePurchase(db: Db, auth: OrgAuth, input: PurchaseInput) {
  if (input.lines.length === 0) throw badRequest('Add at least one line to the purchase.')
  return transaction(db, () => {
    const supplier = get<Row>(db, 'SELECT * FROM suppliers WHERE org_id = ? AND id = ?', auth.orgId, input.supplierId)
    if (!supplier) throw badRequest('Choose a supplier.')
    const settings = getSettings(db, auth.orgId)
    const now = new Date()
    const nowDateTime = now.toISOString()
    const branchId = resolveBranch(db, auth.orgId, input.branchId)

    const preparedLines = input.lines.map((line) => {
      if (!(line.qty > 0) || !(line.cost >= 0)) throw badRequest('Quantity and cost must be valid.')
      const inv = get<Row>(db, 'SELECT * FROM inventory_items WHERE org_id = ? AND id = ?', auth.orgId, line.refId)
      const itm = inv ? undefined : get<Row>(db, 'SELECT * FROM items WHERE org_id = ? AND id = ?', auth.orgId, line.refId)
      if (!inv && !itm) throw badRequest('Purchase item not found.')
      return {
        refId: line.refId,
        name: (inv?.name ?? itm?.name ?? 'Item') as string,
        qty: line.qty,
        cost: line.cost,
        kind: inv ? ('inventory' as const) : ('item' as const),
        currentStock: Number(inv?.stock ?? itm?.stock ?? 0),
      }
    })

    const subtotal = round2(preparedLines.reduce((s, l) => s + l.qty * l.cost, 0))
    const vat = round2(subtotal * Number(settings.vat_rate))
    const total = round2(subtotal + vat)
    const seq = Number(settings.purchase_seq) + 1
    const number = `PO-${bsYear(now)}-${String(seq).padStart(4, '0')}`
    const purchaseId = newId('pur')

    run(
      db,
      `INSERT INTO purchases (org_id, id, branch_id, number, date, supplier_id, supplier_name, subtotal, vat, total, payment_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      auth.orgId,
      purchaseId,
      branchId,
      number,
      nowDateTime,
      supplier.id,
      supplier.name,
      subtotal,
      vat,
      total,
      input.paymentStatus,
    )

    preparedLines.forEach((line, index) => {
      if (line.kind === 'inventory') {
        run(
          db,
          'UPDATE inventory_items SET stock = ?, cost = ?, updated_at = ? WHERE org_id = ? AND id = ?',
          round3(line.currentStock + line.qty),
          line.cost,
          nowDateTime,
          auth.orgId,
          line.refId,
        )
      } else {
        run(
          db,
          'UPDATE items SET stock = ?, cost = ?, updated_at = ? WHERE org_id = ? AND id = ?',
          round3(line.currentStock + line.qty),
          line.cost,
          nowDateTime,
          auth.orgId,
          line.refId,
        )
      }
      run(
        db,
        'INSERT INTO purchase_lines (org_id, purchase_id, line_no, ref_id, name, qty, cost) VALUES (?, ?, ?, ?, ?, ?, ?)',
        auth.orgId,
        purchaseId,
        index + 1,
        line.refId,
        line.name,
        line.qty,
        line.cost,
      )
      run(
        db,
        'INSERT INTO stock_movements (org_id, id, date, ref_id, name, kind, type, qty, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        auth.orgId,
        newId('mov'),
        nowDateTime,
        line.refId,
        line.name,
        line.kind,
        'purchase',
        line.qty,
        number,
      )
    })

    run(db, 'UPDATE settings SET purchase_seq = ?, updated_at = ? WHERE org_id = ?', seq, nowDateTime, auth.orgId)
    if (input.paymentStatus === 'credit') {
      run(
        db,
        'UPDATE suppliers SET balance = ? WHERE org_id = ? AND id = ?',
        round2(Number(supplier.balance) + total),
        auth.orgId,
        supplier.id,
      )
    }
    audit(db, auth, `Received purchase ${number}`, 'Purchase', { purchaseId, total })
    return { purchaseId, number }
  })
}

export function paySupplier(db: Db, auth: OrgAuth, supplierId: string, input: { amount: number; method: 'cash' | 'bank' | 'fonepay' }) {
  if (!(input.amount > 0)) throw badRequest('Payment amount must be greater than zero.')
  return transaction(db, () => {
    const supplier = get<Row>(db, 'SELECT * FROM suppliers WHERE org_id = ? AND id = ?', auth.orgId, supplierId)
    if (!supplier) throw notFound('Supplier not found.')
    if (input.amount > Number(supplier.balance) + 0.01) throw badRequest('Payment cannot exceed the payable balance.')
    run(
      db,
      'UPDATE suppliers SET balance = ? WHERE org_id = ? AND id = ?',
      Math.max(0, round2(Number(supplier.balance) - input.amount)),
      auth.orgId,
      supplierId,
    )
    run(
      db,
      'INSERT INTO supplier_payments (org_id, id, supplier_id, amount, date, method) VALUES (?, ?, ?, ?, ?, ?)',
      auth.orgId,
      newId('spay'),
      supplierId,
      round2(input.amount),
      nowIso(),
      input.method,
    )
    audit(db, auth, `Paid supplier ${supplier.name} NPR ${input.amount.toLocaleString('en-IN')}`, 'Supplier')
  })
}

/* -------------------------------- Catalogue -------------------------------- */

export interface ItemInput {
  name: string
  category: string
  kind: 'product' | 'dish' | 'service' | 'medicine' | 'membership'
  price: number
  cost: number
  sku?: string
  barcode?: string
  unit?: string
  trackStock?: boolean
  stock?: number
  reorderLevel?: number
  expiryDate?: string
  batch?: string
  supplierId?: string
  prescriptionRequired?: boolean
  durationMin?: number
  station?: string
  recipe?: { inventoryId: string; qty: number }[]
  description?: string
  active?: boolean
}

export function createItem(db: Db, auth: OrgAuth, input: ItemInput) {
  const id = newId('itm')
  const now = nowIso()
  run(
    db,
    `INSERT INTO items (org_id, id, name, category, kind, price, cost, sku, barcode, unit, track_stock, stock, reorder_level,
       expiry_date, batch, supplier_id, prescription_required, duration_min, station, recipe, description, active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    auth.orgId,
    id,
    input.name.trim(),
    input.category.trim(),
    input.kind,
    round2(input.price),
    round2(input.cost),
    optionalText(input.sku),
    optionalText(input.barcode),
    optionalText(input.unit),
    input.trackStock ? 1 : 0,
    input.trackStock ? (input.stock ?? 0) : null,
    input.trackStock ? (input.reorderLevel ?? 0) : null,
    optionalText(input.expiryDate),
    optionalText(input.batch),
    optionalText(input.supplierId),
    input.prescriptionRequired ? 1 : 0,
    input.durationMin ?? null,
    optionalText(input.station),
    input.recipe && input.recipe.length > 0 ? JSON.stringify(input.recipe) : null,
    optionalText(input.description),
    input.active === false ? 0 : 1,
    now,
    now,
  )
  audit(db, auth, `Added catalogue item ${input.name}`, 'Catalogue', { itemId: id })
  return { itemId: id }
}

export function updateItem(db: Db, auth: OrgAuth, itemId: string, input: Partial<ItemInput>) {
  const existing = get<Row>(db, 'SELECT * FROM items WHERE org_id = ? AND id = ?', auth.orgId, itemId)
  if (!existing) throw notFound('Catalogue item not found.')
  const merged: ItemInput = {
    name: input.name ?? existing.name,
    category: input.category ?? existing.category,
    kind: (input.kind ?? existing.kind) as ItemInput['kind'],
    price: input.price ?? Number(existing.price),
    cost: input.cost ?? Number(existing.cost),
    sku: input.sku ?? existing.sku ?? undefined,
    barcode: input.barcode ?? existing.barcode ?? undefined,
    unit: input.unit ?? existing.unit ?? undefined,
    trackStock: input.trackStock ?? Boolean(existing.track_stock),
    stock: input.stock ?? (existing.stock ?? undefined),
    reorderLevel: input.reorderLevel ?? (existing.reorder_level ?? undefined),
    expiryDate: input.expiryDate ?? existing.expiry_date ?? undefined,
    batch: input.batch ?? existing.batch ?? undefined,
    supplierId: input.supplierId ?? existing.supplier_id ?? undefined,
    prescriptionRequired: input.prescriptionRequired ?? Boolean(existing.prescription_required),
    durationMin: input.durationMin ?? (existing.duration_min ?? undefined),
    station: input.station ?? existing.station ?? undefined,
    recipe: input.recipe ?? (existing.recipe ? parseJson(existing.recipe, []) : undefined),
    description: input.description ?? existing.description ?? undefined,
    active: input.active ?? Boolean(existing.active),
  }
  if (!merged.name.trim()) throw badRequest('Item name is required.')
  const now = nowIso()
  run(
    db,
    `UPDATE items SET name = ?, category = ?, kind = ?, price = ?, cost = ?, sku = ?, barcode = ?, unit = ?,
       track_stock = ?, stock = ?, reorder_level = ?, expiry_date = ?, batch = ?, supplier_id = ?,
       prescription_required = ?, duration_min = ?, station = ?, recipe = ?, description = ?, active = ?, updated_at = ?
     WHERE org_id = ? AND id = ?`,
    merged.name.trim(),
    merged.category.trim(),
    merged.kind,
    round2(merged.price),
    round2(merged.cost),
    optionalText(merged.sku),
    optionalText(merged.barcode),
    optionalText(merged.unit),
    merged.trackStock ? 1 : 0,
    merged.trackStock ? (merged.stock ?? 0) : null,
    merged.trackStock ? (merged.reorderLevel ?? 0) : null,
    optionalText(merged.expiryDate),
    optionalText(merged.batch),
    optionalText(merged.supplierId),
    merged.prescriptionRequired ? 1 : 0,
    merged.durationMin ?? null,
    optionalText(merged.station),
    merged.recipe && merged.recipe.length > 0 ? JSON.stringify(merged.recipe) : null,
    optionalText(merged.description),
    merged.active ? 1 : 0,
    now,
    auth.orgId,
    itemId,
  )
  audit(db, auth, `Updated catalogue item ${merged.name}`, 'Catalogue', { itemId })
}

export function deleteItem(db: Db, auth: OrgAuth, itemId: string) {
  const existing = get<Row>(db, 'SELECT name FROM items WHERE org_id = ? AND id = ?', auth.orgId, itemId)
  if (!existing) throw notFound('Catalogue item not found.')
  run(db, 'UPDATE items SET active = 0, updated_at = ? WHERE org_id = ? AND id = ?', nowIso(), auth.orgId, itemId)
  audit(db, auth, `Archived catalogue item ${existing.name}`, 'Catalogue', { itemId })
}

/* -------------------------------- Customers -------------------------------- */

export function addCustomer(
  db: Db,
  auth: OrgAuth,
  input: { name: string; phone: string; email?: string; address?: string; creditLimit?: number; tags?: string[] },
) {
  if (!input.name.trim()) throw badRequest('Customer name is required.')
  if (!input.phone.trim()) throw badRequest('Phone number is required.')
  const id = newId('cus')
  run(
    db,
    `INSERT INTO customers (org_id, id, name, phone, email, address, points, credit_balance, credit_limit, joined_at, tags)
     VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)`,
    auth.orgId,
    id,
    input.name.trim(),
    input.phone.trim(),
    optionalText(input.email),
    optionalText(input.address),
    input.creditLimit !== undefined && input.creditLimit >= 0 ? input.creditLimit : 5000,
    nowIso(),
    JSON.stringify(input.tags?.length ? input.tags : ['New']),
  )
  audit(db, auth, `Added customer ${input.name.trim()}`, 'Customer', { customerId: id })
  return { customerId: id }
}

export function recordCreditPayment(db: Db, auth: OrgAuth, customerId: string, input: { amount: number; method: 'cash' | 'fonepay' | 'bank' }) {
  if (!(input.amount > 0)) throw badRequest('Payment amount must be greater than zero.')
  return transaction(db, () => {
    const customer = get<Row>(db, 'SELECT * FROM customers WHERE org_id = ? AND id = ?', auth.orgId, customerId)
    if (!customer) throw notFound('Customer not found.')
    if (input.amount > Number(customer.credit_balance) + 0.01) throw badRequest('Payment cannot exceed the outstanding balance.')
    run(
      db,
      'UPDATE customers SET credit_balance = ? WHERE org_id = ? AND id = ?',
      Math.max(0, round2(Number(customer.credit_balance) - input.amount)),
      auth.orgId,
      customerId,
    )
    run(
      db,
      'INSERT INTO payments (org_id, id, customer_id, amount, date, method) VALUES (?, ?, ?, ?, ?, ?)',
      auth.orgId,
      newId('pay'),
      customerId,
      round2(input.amount),
      nowIso(),
      input.method,
    )
    audit(db, auth, `Received NPR ${input.amount.toLocaleString('en-IN')} from ${customer.name}`, 'Khata')
  })
}

export async function sendReminder(db: Db, config: Config, auth: OrgAuth, customerId: string, channel?: 'email' | 'sms' | 'whatsapp') {
  const customer = get<Row>(db, 'SELECT name, phone, email, credit_balance FROM customers WHERE org_id = ? AND id = ?', auth.orgId, customerId)
  if (!customer) throw notFound('Customer not found.')
  const org = getOrg(db, auth.orgId)
  const due = round2(Number(customer.credit_balance ?? 0))
  const useChannel = channel ?? (customer.email ? 'email' : 'sms')
  const recipient = useChannel === 'email' ? (customer.email as string | null) : (customer.phone as string | null)
  const message = `Namaste ${customer.name}, this is a friendly reminder from ${org.name}. Your udhaaro balance is NPR ${due.toLocaleString('en-IN')}. Please settle when convenient. Dhanyabad.`
  let delivery: Awaited<ReturnType<typeof sendNotification>> | null = null
  if (recipient) {
    delivery = await sendNotification(db, config, {
      orgId: auth.orgId,
      channel: useChannel,
      recipient,
      subject: `${org.name}: udhaaro reminder`,
      body: message,
    })
  }
  run(db, 'UPDATE customers SET last_reminder_at = ? WHERE org_id = ? AND id = ?', nowIso(), auth.orgId, customerId)
  audit(db, auth, `Sent credit reminder to ${customer.name}${delivery ? ` (${useChannel})` : ' (no contact on file)'}`, 'Khata')
  return { channel: recipient ? useChannel : null, delivery: delivery?.status ?? null, amount: due }
}

export function renewMembership(db: Db, auth: OrgAuth, customerId: string, days = 30) {
  const customer = get<Row>(db, 'SELECT name, membership FROM customers WHERE org_id = ? AND id = ?', auth.orgId, customerId)
  if (!customer) throw notFound('Customer not found.')
  if (!customer.membership) throw badRequest('Customer does not have a membership.')
  const membership = parseJson<{ plan: string; expiresAt: string; status: string }>(customer.membership, {
    plan: 'Membership',
    expiresAt: kathmanduDate(),
    status: 'active',
  })
  const today = new Date(`${kathmanduDate()}T00:00:00+05:45`)
  const current = new Date(`${membership.expiresAt}T00:00:00+05:45`)
  const base = current.getTime() > today.getTime() ? current : today
  base.setDate(base.getDate() + days)
  const expiresAt = kathmanduDate(base)
  run(
    db,
    'UPDATE customers SET membership = ? WHERE org_id = ? AND id = ?',
    JSON.stringify({ ...membership, expiresAt, status: days > 30 ? 'active' : days >= 15 ? 'active' : 'expiring' }),
    auth.orgId,
    customerId,
  )
  audit(db, auth, `Renewed membership for ${customer.name}`, 'Membership')
  return { expiresAt }
}

/* ---------------------------------- Staff ---------------------------------- */

export function addStaff(
  db: Db,
  auth: OrgAuth,
  input: { name: string; role: string; phone: string; salary: number; shift: 'Morning' | 'Evening' | 'Full day'; branchId?: string },
) {
  if (!input.name.trim() || !input.role.trim()) throw badRequest('Name and role are required.')
  const branchId = resolveBranch(db, auth.orgId, input.branchId)
  const id = newId('stf')
  run(
    db,
    'INSERT INTO staff (org_id, id, name, role, phone, salary, branch_id, joined_at, shift) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    auth.orgId,
    id,
    input.name.trim(),
    input.role.trim(),
    input.phone.trim(),
    Math.max(0, safeNumber(input.salary)),
    branchId,
    nowIso(),
    input.shift,
  )
  audit(db, auth, `Added staff ${input.name.trim()}`, 'HR', { staffId: id })
  return { staffId: id }
}

export function toggleAttendance(db: Db, auth: OrgAuth, staffId: string) {
  const member = get<Row>(db, 'SELECT * FROM staff WHERE org_id = ? AND id = ?', auth.orgId, staffId)
  if (!member) throw notFound('Staff member not found.')
  const date = kathmanduDate()
  const time = kathmanduTime()
  const existing = get<Row>(db, 'SELECT * FROM attendance WHERE org_id = ? AND staff_id = ? AND date = ?', auth.orgId, staffId, date)
  if (!existing) {
    const id = newId('att')
    run(
      db,
      'INSERT INTO attendance (org_id, id, staff_id, date, clock_in, clock_out) VALUES (?, ?, ?, ?, ?, NULL)',
      auth.orgId,
      id,
      staffId,
      date,
      time,
    )
    audit(db, auth, `Clocked in ${member.name}`, 'Attendance')
    return { state: 'in' }
  }
  if (existing.clock_in && !existing.clock_out) {
    run(db, 'UPDATE attendance SET clock_out = ? WHERE org_id = ? AND id = ?', time, auth.orgId, existing.id)
    audit(db, auth, `Clocked out ${member.name}`, 'Attendance')
    return { state: 'out' }
  }
  return { state: 'unchanged' }
}

export interface LeaveInput {
  staffId: string
  type: 'sick' | 'annual' | 'unpaid' | 'other'
  startDate: string
  endDate: string
  reason?: string
}

function leaveDays(startDate: string, endDate: string) {
  const start = Date.parse(`${startDate}T00:00:00Z`)
  const end = Date.parse(`${endDate}T00:00:00Z`)
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) throw badRequest('Check the leave start and end dates.')
  return Math.round((end - start) / 86400000) + 1
}

export function addLeave(db: Db, auth: OrgAuth, input: LeaveInput) {
  const staff = get<Row>(db, 'SELECT id, name FROM staff WHERE org_id = ? AND id = ?', auth.orgId, input.staffId)
  if (!staff) throw badRequest('Choose a staff member.')
  const days = leaveDays(input.startDate, input.endDate)
  if (days > 120) throw badRequest('Leave requests cannot exceed 120 days.')
  const id = newId('lv')
  run(
    db,
    `INSERT INTO leave_requests (org_id, id, staff_id, type, start_date, end_date, days, reason, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
    auth.orgId,
    id,
    input.staffId,
    input.type,
    input.startDate,
    input.endDate,
    days,
    optionalText(input.reason),
    nowIso(),
  )
  audit(db, auth, `Requested ${input.type} leave for ${staff.name} (${days} day${days === 1 ? '' : 's'})`, 'HR', { leaveId: id })
  return { leaveId: id }
}

export function setLeaveStatus(db: Db, auth: OrgAuth, leaveId: string, status: 'approved' | 'rejected' | 'pending') {
  const leave = get<Row>(
    db,
    `SELECT l.*, s.name AS staff_name FROM leave_requests l JOIN staff s ON s.id = l.staff_id AND s.org_id = l.org_id
      WHERE l.org_id = ? AND l.id = ?`,
    auth.orgId,
    leaveId,
  )
  if (!leave) throw notFound('Leave request not found.')
  run(
    db,
    'UPDATE leave_requests SET status = ?, decided_at = ? WHERE org_id = ? AND id = ?',
    status,
    status === 'pending' ? null : nowIso(),
    auth.orgId,
    leaveId,
  )
  audit(db, auth, `${status === 'pending' ? 'Reopened' : status === 'approved' ? 'Approved' : 'Rejected'} leave for ${leave.staff_name}`, 'HR', { leaveId })
  return { status }
}

export function runPayroll(db: Db, auth: OrgAuth, input: { month: string; workingDays?: number; prorate?: boolean }) {
  const workingDays = input.workingDays ?? 26
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.month)) throw badRequest('Choose a payroll month (YYYY-MM).')
  if (!(workingDays >= 1 && workingDays <= 31)) throw badRequest('Working days must be between 1 and 31.')
  return transaction(db, () => {
    const staff = db.prepare('SELECT * FROM staff WHERE org_id = ? ORDER BY rowid').all(auth.orgId) as Row[]
    if (staff.length === 0) throw badRequest('Add staff before running payroll.')
    const now = nowIso()
    let totalNet = 0
    let totalCost = 0
    for (const member of staff) {
      const present = get<Row>(
        db,
        `SELECT COUNT(DISTINCT date) AS present FROM attendance
          WHERE org_id = ? AND staff_id = ? AND substr(date, 1, 7) = ? AND clock_in IS NOT NULL`,
        auth.orgId,
        member.id,
        input.month,
      )
      const tracked = Number(present?.present ?? 0)
      // Absence is not recorded in this workspace, so attendance only prorates when asked explicitly.
      const presentDays = input.prorate && tracked > 0 ? Math.min(workingDays, tracked) : workingDays
      const pay = calcPayroll(Number(member.salary), presentDays, workingDays, true)
      const existing = get<Row>(db, 'SELECT id FROM payslips WHERE org_id = ? AND staff_id = ? AND month = ?', auth.orgId, member.id, input.month)
      if (existing) {
        run(
          db,
          `UPDATE payslips SET gross = ?, ssf_employee = ?, ssf_employer = ?, tax = ?, net = ?, present_days = ?, working_days = ?, created_at = ?
            WHERE org_id = ? AND id = ?`,
          pay.gross, pay.ssfEmployee, pay.ssfEmployer, pay.monthlyTax, pay.net, pay.presentDays, pay.workingDays, now, auth.orgId, existing.id,
        )
      } else {
        run(
          db,
          `INSERT INTO payslips (org_id, id, staff_id, month, gross, ssf_employee, ssf_employer, tax, net, present_days, working_days, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          auth.orgId, newId('pay'), member.id, input.month, pay.gross, pay.ssfEmployee, pay.ssfEmployer, pay.monthlyTax, pay.net, pay.presentDays, pay.workingDays, now,
        )
      }
      totalNet += pay.net
      totalCost += pay.employerCost
    }
    audit(db, auth, `Ran payroll for ${input.month} (${staff.length} staff)`, 'Payroll', { month: input.month, totalNet: round2(totalNet) })
    return { month: input.month, count: staff.length, totalNet: round2(totalNet), totalCost: round2(totalCost) }
  })
}

/* --------------------------------- Bookings -------------------------------- */

export interface BookingInput {
  kind: 'appointment' | 'stay' | 'class'
  customerId?: string
  customerName: string
  serviceName: string
  staffId?: string
  staffName?: string
  roomId?: string
  roomName?: string
  date: string
  time: string
  nights?: number
  amount: number
  notes?: string
}

export function addBooking(db: Db, auth: OrgAuth, input: BookingInput) {
  if (!input.customerName.trim() || !input.serviceName.trim()) throw badRequest('Name and service are required.')
  return transaction(db, () => {
    const id = newId('bk')
    run(
      db,
      `INSERT INTO bookings (org_id, id, kind, customer_id, customer_name, service_name, staff_id, staff_name, room_id, room_name, date, time, nights, status, amount, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'upcoming', ?, ?)`,
      auth.orgId,
      id,
      input.kind,
      input.customerId ?? null,
      input.customerName.trim(),
      input.serviceName.trim(),
      input.staffId ?? null,
      input.staffName ?? null,
      input.roomId ?? null,
      input.roomName ?? null,
      input.date,
      input.time,
      input.nights ?? null,
      round2(input.amount),
      optionalText(input.notes),
    )
    if (input.kind === 'stay' && input.roomId) {
      const room = get<Row>(db, 'SELECT id, status FROM rooms WHERE org_id = ? AND id = ?', auth.orgId, input.roomId)
      if (room && room.status === 'available') {
        run(db, "UPDATE rooms SET status = 'reserved' WHERE org_id = ? AND id = ?", auth.orgId, input.roomId)
      }
    }
    audit(db, auth, `Added ${input.kind} for ${input.customerName.trim()}`, 'Bookings', { bookingId: id })
    return { bookingId: id }
  })
}

export function setBookingStatus(db: Db, auth: OrgAuth, bookingId: string, status: string) {
  const booking = get<Row>(db, 'SELECT * FROM bookings WHERE org_id = ? AND id = ?', auth.orgId, bookingId)
  if (!booking) throw notFound('Booking not found.')
  return transaction(db, () => {
    run(db, 'UPDATE bookings SET status = ? WHERE org_id = ? AND id = ?', status, auth.orgId, bookingId)
    if (booking.kind === 'stay' && booking.room_id) {
      const nextRoom = status === 'checked-in' ? 'occupied' : status === 'completed' ? 'cleaning' : status === 'cancelled' ? 'available' : null
      if (nextRoom) run(db, 'UPDATE rooms SET status = ? WHERE org_id = ? AND id = ?', nextRoom, auth.orgId, booking.room_id)
    }
    audit(db, auth, `Booking ${booking.customer_name} → ${status}`, 'Bookings')
  })
}

export function updateTableStatus(db: Db, auth: OrgAuth, tableId: string, status: 'free' | 'occupied' | 'reserved') {
  const table = get<Row>(db, 'SELECT id, name FROM dining_tables WHERE org_id = ? AND id = ?', auth.orgId, tableId)
  if (!table) throw notFound('Table not found.')
  run(db, 'UPDATE dining_tables SET status = ? WHERE org_id = ? AND id = ?', status, auth.orgId, tableId)
}

export function updateRoomStatus(db: Db, auth: OrgAuth, roomId: string, status: 'available' | 'occupied' | 'cleaning' | 'reserved') {
  const room = get<Row>(db, 'SELECT id, number FROM rooms WHERE org_id = ? AND id = ?', auth.orgId, roomId)
  if (!room) throw notFound('Room not found.')
  run(db, 'UPDATE rooms SET status = ? WHERE org_id = ? AND id = ?', status, auth.orgId, roomId)
}

/* -------------------------------- Accounting -------------------------------- */

export function addExpense(
  db: Db,
  auth: OrgAuth,
  input: { category: string; description: string; amount: number; paymentMethod: 'cash' | 'bank' | 'fonepay'; branchId?: string },
) {
  if (!input.description.trim()) throw badRequest('Add a short description for the expense.')
  if (!(input.amount > 0)) throw badRequest('Expense amount must be greater than zero.')
  const id = newId('exp')
  const now = nowIso()
  run(
    db,
    'INSERT INTO expenses (org_id, id, branch_id, date, category, description, amount, payment_method, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    auth.orgId,
    id,
    resolveBranch(db, auth.orgId, input.branchId),
    now,
    input.category || 'General',
    input.description.trim(),
    round2(input.amount),
    input.paymentMethod,
    now,
  )
  audit(db, auth, `Recorded expense ${input.description.trim()}`, 'Expense', { amount: input.amount })
  return { expenseId: id }
}

export async function syncCbms(db: Db, config: Config, auth: OrgAuth) {
  const pending = db
    .prepare('SELECT * FROM invoices WHERE org_id = ? AND cbms_synced = 0 ORDER BY date ASC')
    .all(auth.orgId) as Row[]
  if (pending.length === 0) return { syncedCount: 0 }
  if (config.cbmsMode === 'disabled') throw new AppError(503, 'CBMS_DISABLED', 'CBMS sync is not configured.')
  if (config.cbmsMode === 'http') {
    if (!config.cbmsUrl || !config.cbmsApiKey) {
      throw new AppError(503, 'CBMS_NOT_CONFIGURED', 'CBMS HTTP mode requires CBMS_URL and CBMS_API_KEY.')
    }
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 8000)
    try {
      const response = await fetch(config.cbmsUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${config.cbmsApiKey}` },
        body: JSON.stringify({
          orgPanVat: getOrg(db, auth.orgId).pan_vat,
          invoices: pending.map((i) => ({
            number: i.number,
            date: i.date,
            total: Number(i.total),
            vat: Number(i.vat),
            paymentMethod: i.payment_method,
          })),
        }),
        signal: controller.signal,
      })
      if (!response.ok) throw new AppError(502, 'CBMS_UPSTREAM', `CBMS sync failed (${response.status}).`)
    } finally {
      clearTimeout(timeout)
    }
  }
  const count = pending.length
  run(db, 'UPDATE invoices SET cbms_synced = 1 WHERE org_id = ? AND cbms_synced = 0', auth.orgId)
  audit(db, auth, `Synced ${count} invoices to IRD CBMS`, 'VAT', { count, mode: config.cbmsMode })
  return { syncedCount: count }
}

/* -------------------------------- Workspace -------------------------------- */

export function updateOrganization(
  db: Db,
  auth: OrgAuth,
  input: { name?: string; panVat?: string; phone?: string; email?: string; address?: string },
) {
  const org = getOrg(db, auth.orgId)
  const name = (input.name ?? org.name).trim()
  const panVat = (input.panVat ?? org.pan_vat).trim()
  if (!name || !panVat) throw badRequest('Business name and PAN/VAT are required.')
  run(
    db,
    'UPDATE organizations SET name = ?, pan_vat = ?, phone = ?, email = ?, address = ?, updated_at = ? WHERE id = ?',
    name,
    panVat,
    (input.phone ?? org.phone).trim(),
    (input.email ?? org.email).trim(),
    (input.address ?? org.address).trim(),
    nowIso(),
    auth.orgId,
  )
  audit(db, auth, 'Updated business profile', 'Organization')
}

export function updateSettings(
  db: Db,
  auth: OrgAuth,
  input: {
    vatRate?: number
    invoicePrefix?: string
    theme?: 'light' | 'dark'
    lang?: 'en' | 'ne'
    lowStockAlerts?: boolean
    receiptFooter?: string
    paymentMethods?: Partial<Record<PaymentMethod, boolean>>
  },
) {
  const current = getSettings(db, auth.orgId)
  const vatRate = input.vatRate ?? Number(current.vat_rate)
  if (!(vatRate >= 0 && vatRate <= 1)) throw badRequest('VAT rate must be between 0 and 100%.')
  const prefix = (input.invoicePrefix ?? current.invoice_prefix).trim().toUpperCase()
  if (!prefix) throw badRequest('Invoice prefix is required.')
  const mergedMethods = {
    ...parseJson<Record<string, boolean>>(current.payment_methods, {}),
    ...(input.paymentMethods ?? {}),
  }
  if (!Object.values(mergedMethods).some(Boolean)) throw badRequest('Keep at least one payment method enabled.')
  run(
    db,
    `UPDATE settings SET vat_rate = ?, invoice_prefix = ?, theme = ?, lang = ?, low_stock_alerts = ?, receipt_footer = ?, payment_methods = ?, updated_at = ? WHERE org_id = ?`,
    vatRate,
    prefix,
    input.theme ?? current.theme,
    input.lang ?? current.lang,
    input.lowStockAlerts === undefined ? Number(current.low_stock_alerts) : input.lowStockAlerts ? 1 : 0,
    input.receiptFooter ?? current.receipt_footer,
    JSON.stringify(mergedMethods),
    nowIso(),
    auth.orgId,
  )
}

export function addBranch(db: Db, auth: OrgAuth, input: { name: string; address?: string; phone?: string }) {
  if (!input.name.trim()) throw badRequest('Branch name is required.')
  const id = newId('br')
  run(
    db,
    'INSERT INTO branches (org_id, id, name, address, phone, is_main, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)',
    auth.orgId,
    id,
    input.name.trim(),
    (input.address ?? input.name).trim(),
    (input.phone ?? '').trim(),
    nowIso(),
  )
  audit(db, auth, `Added branch ${input.name.trim()}`, 'Branch', { branchId: id })
  return { branchId: id }
}

export function saveHeldOrder(
  db: Db,
  auth: OrgAuth,
  input: {
    lines: { itemId: string; name: string; qty: number; price: number; cost: number; station?: string }[]
    discount: number
    discountType: 'percent' | 'amount'
    orderType?: string
    tableId?: string
    customerId?: string
    customerName?: string
    note?: string
  },
) {
  const id = newId('hold')
  const createdAt = nowIso()
  const held = { id, createdAt, ...input }
  run(
    db,
    'INSERT INTO held_orders (org_id, id, created_at, payload) VALUES (?, ?, ?, ?)',
    auth.orgId,
    id,
    createdAt,
    JSON.stringify(held),
  )
  return { heldOrderId: id }
}

export function deleteHeldOrder(db: Db, auth: OrgAuth, id: string) {
  run(db, 'DELETE FROM held_orders WHERE org_id = ? AND id = ?', auth.orgId, id)
}


