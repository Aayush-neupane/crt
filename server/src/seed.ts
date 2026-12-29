import { buildSeed } from '../../src/lib/seed'
import type { VerticalId } from '../../src/lib/types'
import type { Role } from './auth'
import { transaction, type Db } from './db'
import { newId, nowIso } from './utils'

type SqlValue = string | number | null

function bulkInsert(db: Db, table: string, columns: string[], rows: SqlValue[][]) {
  if (rows.length === 0) return
  const stmt = db.prepare(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
  )
  for (const row of rows) stmt.run(...(row as never[]))
}

function jsonOrNull(value: unknown): string | null {
  return value === undefined || value === null ? null : JSON.stringify(value)
}

export function seedOrganization(
  db: Db,
  opts: {
    userId: string
    verticalId: VerticalId
    orgName?: string
    branchName?: string
    role?: Role
    isDemo?: boolean
    orgId?: string
    now?: Date
  },
): string {
  const seeded = buildSeed(opts.verticalId, { orgName: opts.orgName, branchName: opts.branchName, now: opts.now })
  const orgId = opts.orgId ?? newId('org')
  const now = nowIso()

  transaction(db, () => {
    bulkInsert(
      db,
      'organizations',
      ['id', 'name', 'pan_vat', 'address', 'phone', 'email', 'currency', 'fiscal_year', 'vertical_id', 'is_demo', 'created_at', 'updated_at'],
      [[
        orgId,
        seeded.org.name,
        seeded.org.panVat,
        seeded.org.address,
        seeded.org.phone,
        seeded.org.email,
        seeded.org.currency,
        seeded.org.fiscalYear,
        opts.verticalId,
        opts.isDemo ? 1 : 0,
        now,
        now,
      ]],
    )

    bulkInsert(db, 'org_members', ['org_id', 'user_id', 'role', 'created_at'], [[orgId, opts.userId, opts.role ?? 'owner', now]])

    bulkInsert(
      db,
      'settings',
      ['org_id', 'vat_rate', 'invoice_prefix', 'theme', 'lang', 'low_stock_alerts', 'receipt_footer', 'payment_methods', 'invoice_seq', 'purchase_seq', 'updated_at'],
      [[
        orgId,
        seeded.settings.vatRate,
        seeded.settings.invoicePrefix,
        seeded.settings.theme,
        seeded.settings.lang,
        seeded.settings.lowStockAlerts ? 1 : 0,
        seeded.settings.receiptFooter,
        JSON.stringify(seeded.settings.paymentMethods),
        seeded.invoiceSeq,
        seeded.purchaseSeq,
        now,
      ]],
    )

    bulkInsert(
      db,
      'branches',
      ['org_id', 'id', 'name', 'address', 'phone', 'is_main', 'created_at'],
      seeded.branches.map((b) => [orgId, b.id, b.name, b.address, b.phone, b.isMain ? 1 : 0, now]),
    )

    bulkInsert(
      db,
      'items',
      [
        'org_id', 'id', 'name', 'category', 'kind', 'price', 'cost', 'sku', 'barcode', 'unit',
        'track_stock', 'stock', 'reorder_level', 'expiry_date', 'batch', 'supplier_id',
        'prescription_required', 'duration_min', 'station', 'recipe', 'description', 'active',
        'created_at', 'updated_at',
      ],
      seeded.items.map((i) => [
        orgId, i.id, i.name, i.category, i.kind, i.price, i.cost, i.sku ?? null, i.barcode ?? null, i.unit ?? null,
        i.trackStock ? 1 : 0, i.stock ?? null, i.reorderLevel ?? null, i.expiryDate ?? null, i.batch ?? null,
        i.supplierId ?? null, i.prescriptionRequired ? 1 : 0, i.durationMin ?? null, i.station ?? null,
        jsonOrNull(i.recipe), i.description ?? null, i.active ? 1 : 0, now, now,
      ]),
    )

    bulkInsert(
      db,
      'inventory_items',
      ['org_id', 'id', 'name', 'sku', 'category', 'unit', 'stock', 'reorder_level', 'cost', 'expiry_date', 'batch', 'supplier_id', 'created_at', 'updated_at'],
      seeded.inventory.map((i) => [
        orgId, i.id, i.name, i.sku, i.category, i.unit, i.stock, i.reorderLevel, i.cost,
        i.expiryDate ?? null, i.batch ?? null, i.supplierId ?? null, now, now,
      ]),
    )

    bulkInsert(
      db,
      'customers',
      ['org_id', 'id', 'name', 'phone', 'email', 'address', 'pan', 'points', 'credit_balance', 'credit_limit', 'joined_at', 'tags', 'membership', 'last_reminder_at', 'notes'],
      seeded.customers.map((c) => [
        orgId, c.id, c.name, c.phone, c.email ?? null, c.address ?? null, c.pan ?? null, c.points,
        c.creditBalance, c.creditLimit, c.joinedAt, jsonOrNull(c.tags), jsonOrNull(c.membership),
        c.lastReminderAt ?? null, c.notes ?? null,
      ]),
    )

    bulkInsert(
      db,
      'suppliers',
      ['org_id', 'id', 'name', 'phone', 'pan', 'category', 'balance'],
      seeded.suppliers.map((s) => [orgId, s.id, s.name, s.phone ?? null, s.pan ?? null, s.category ?? null, s.balance]),
    )

    bulkInsert(
      db,
      'staff',
      ['org_id', 'id', 'name', 'role', 'phone', 'salary', 'branch_id', 'joined_at', 'shift'],
      seeded.staff.map((s) => [orgId, s.id, s.name, s.role, s.phone ?? null, s.salary, s.branchId, s.joinedAt, s.shift]),
    )

    bulkInsert(
      db,
      'attendance',
      ['org_id', 'id', 'staff_id', 'date', 'clock_in', 'clock_out'],
      seeded.attendance.map((a) => [orgId, a.id, a.staffId, a.date, a.clockIn ?? null, a.clockOut ?? null]),
    )

    bulkInsert(
      db,
      'invoices',
      [
        'org_id', 'id', 'branch_id', 'number', 'client_uuid', 'date', 'customer_id', 'customer_name',
        'subtotal', 'discount', 'vat', 'total', 'payment_method', 'status', 'cbms_synced', 'pending_sync',
        'order_type', 'table_id', 'kds_status', 'staff_name', 'note', 'payment_ref', 'created_at',
      ],
      seeded.invoices.map((inv) => [
        orgId, inv.id, inv.branchId, inv.number, null, inv.date, inv.customerId ?? null, inv.customerName ?? null,
        inv.subtotal, inv.discount, inv.vat, inv.total, inv.paymentMethod, inv.status,
        inv.cbmsSynced ? 1 : 0, inv.pendingSync ? 1 : 0, inv.orderType ?? null, inv.tableId ?? null,
        inv.kdsStatus ?? null, inv.staffName ?? null, inv.note ?? null, null, inv.date,
      ]),
    )

    const invoiceLineRows: SqlValue[][] = []
    for (const inv of seeded.invoices) {
      inv.lines.forEach((line, index) => {
        invoiceLineRows.push([orgId, inv.id, index + 1, line.itemId, line.name, line.qty, line.price, line.cost, line.station ?? null])
      })
    }
    bulkInsert(db, 'invoice_lines', ['org_id', 'invoice_id', 'line_no', 'item_id', 'name', 'qty', 'price', 'cost', 'station'], invoiceLineRows)

    bulkInsert(
      db,
      'purchases',
      ['org_id', 'id', 'branch_id', 'number', 'date', 'supplier_id', 'supplier_name', 'subtotal', 'vat', 'total', 'payment_status'],
      seeded.purchases.map((p) => [orgId, p.id, p.branchId, p.number, p.date, p.supplierId, p.supplierName, p.subtotal, p.vat, p.total, p.paymentStatus]),
    )
    const purchaseLineRows: SqlValue[][] = []
    for (const p of seeded.purchases) {
      p.lines.forEach((line, index) => {
        purchaseLineRows.push([orgId, p.id, index + 1, line.refId, line.name, line.qty, line.cost])
      })
    }
    bulkInsert(db, 'purchase_lines', ['org_id', 'purchase_id', 'line_no', 'ref_id', 'name', 'qty', 'cost'], purchaseLineRows)

    bulkInsert(
      db,
      'expenses',
      ['org_id', 'id', 'branch_id', 'date', 'category', 'description', 'amount', 'payment_method', 'created_at'],
      seeded.expenses.map((e) => [orgId, e.id, e.branchId, e.date, e.category, e.description, e.amount, e.paymentMethod, e.date]),
    )

    bulkInsert(
      db,
      'payments',
      ['org_id', 'id', 'customer_id', 'amount', 'date', 'method'],
      seeded.payments.map((p) => [orgId, p.id, p.customerId, p.amount, p.date, p.method]),
    )

    bulkInsert(
      db,
      'stock_movements',
      ['org_id', 'id', 'date', 'ref_id', 'name', 'kind', 'type', 'qty', 'note'],
      seeded.movements.map((m) => [orgId, m.id, m.date, m.refId, m.name, m.kind, m.type, m.qty, m.note ?? null]),
    )

    bulkInsert(
      db,
      'held_orders',
      ['org_id', 'id', 'created_at', 'payload'],
      seeded.heldOrders.map((h) => [orgId, h.id, h.createdAt, JSON.stringify(h)]),
    )

    bulkInsert(
      db,
      'dining_tables',
      ['org_id', 'id', 'name', 'seats', 'zone', 'status'],
      seeded.tables.map((t) => [orgId, t.id, t.name, t.seats, t.zone, t.status]),
    )

    bulkInsert(
      db,
      'rooms',
      ['org_id', 'id', 'number', 'name', 'type', 'rate', 'floor', 'beds', 'status'],
      seeded.rooms.map((r) => [orgId, r.id, r.number, r.name, r.type, r.rate, r.floor, r.beds, r.status]),
    )

    bulkInsert(
      db,
      'bookings',
      ['org_id', 'id', 'kind', 'customer_id', 'customer_name', 'service_name', 'staff_id', 'staff_name', 'room_id', 'room_name', 'date', 'time', 'nights', 'status', 'amount', 'notes'],
      seeded.bookings.map((b) => [
        orgId, b.id, b.kind, b.customerId ?? null, b.customerName, b.serviceName, b.staffId ?? null, b.staffName ?? null,
        b.roomId ?? null, b.roomName ?? null, b.date, b.time, b.nights ?? null, b.status, b.amount, b.notes ?? null,
      ]),
    )

    bulkInsert(
      db,
      'audit_logs',
      ['org_id', 'id', 'at', 'user_id', 'user_name', 'action', 'entity', 'meta'],
      seeded.audit.map((a) => [orgId, `${orgId}-${a.id}`, a.at, null, a.user, a.action, a.entity, null]),
    )
  })

  return orgId
}

export function deleteOrganization(db: Db, orgId: string) {
  // Every tenant table cascades from organizations(id).
  db.prepare('DELETE FROM organizations WHERE id = ?').run(orgId)
}

export function cleanupDemoOrganizations(db: Db, retentionHours: number) {
  const cutoff = new Date(Date.now() - retentionHours * 3600000).toISOString()
  const expired = db
    .prepare('SELECT id FROM organizations WHERE is_demo = 1 AND created_at < ?')
    .all(cutoff) as { id: string }[]
  for (const row of expired) deleteOrganization(db, row.id)
  if (expired.length > 0) {
    db.prepare('DELETE FROM users WHERE id NOT IN (SELECT user_id FROM org_members) AND email LIKE ?').run('demo+%@khatalaya.app')
  }
  return expired.length
}
