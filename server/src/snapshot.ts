import type {
  Attendance,
  AuditLog,
  LeaveRequest,
  Payslip,
  Booking,
  Branch,
  CreditNote,
  CreditNoteLine,
  CreditPayment,
  Customer,
  Expense,
  HeldOrder,
  InventoryItem,
  Invoice,
  InvoiceLine,
  Item,
  Organization,
  PaymentMethod,
  Purchase,
  Room,
  Settings,
  Staff,
  StockMovement,
  Supplier,
  SupplierPayment,
  TableDef,
  VerticalId,
  WorkspaceState,
} from '../../src/lib/types'
import { all, get, type Db } from './db'
import { parseJson } from './utils'

type Row = Record<string, any>

const opt = <T,>(value: T | null | undefined): T | undefined => (value === null || value === undefined ? undefined : value)

function defaultPaymentMethods(): Record<PaymentMethod, boolean> {
  return { cash: true, fonepay: true, esewa: true, khalti: true, card: true, credit: true }
}

export function buildSnapshot(db: Db, orgId: string): WorkspaceState {
  const orgRow = get<Row>(db, 'SELECT * FROM organizations WHERE id = ?', orgId)
  if (!orgRow) throw new Error('Organization not found')
  const settingsRow = get<Row>(db, 'SELECT * FROM settings WHERE org_id = ?', orgId)
  if (!settingsRow) throw new Error('Settings not found')

  const org: Organization = {
    name: orgRow.name,
    panVat: orgRow.pan_vat,
    address: orgRow.address,
    phone: orgRow.phone,
    email: orgRow.email,
    fiscalYear: orgRow.fiscal_year,
    currency: 'NPR',
  }

  const parsedMethods = parseJson<Partial<Record<PaymentMethod, boolean>>>(settingsRow.payment_methods, {})
  const settings: Settings = {
    vatRate: Number(settingsRow.vat_rate),
    invoicePrefix: settingsRow.invoice_prefix,
    theme: settingsRow.theme === 'dark' ? 'dark' : 'light',
    lang: settingsRow.lang === 'ne' ? 'ne' : 'en',
    lowStockAlerts: Boolean(settingsRow.low_stock_alerts),
    receiptFooter: settingsRow.receipt_footer,
    paymentMethods: { ...defaultPaymentMethods(), ...parsedMethods },
  }

  const branches: Branch[] = all<Row>(db, 'SELECT * FROM branches WHERE org_id = ? ORDER BY is_main DESC, rowid', orgId).map((b) => ({
    id: b.id,
    name: b.name,
    address: b.address,
    phone: b.phone,
    isMain: Boolean(b.is_main),
  }))

  const items: Item[] = all<Row>(db, 'SELECT * FROM items WHERE org_id = ? ORDER BY rowid', orgId).map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    kind: r.kind,
    price: Number(r.price),
    cost: Number(r.cost),
    sku: opt(r.sku),
    barcode: opt(r.barcode),
    unit: opt(r.unit),
    trackStock: Boolean(r.track_stock),
    stock: opt(r.stock) === undefined ? undefined : Number(r.stock),
    reorderLevel: opt(r.reorder_level) === undefined ? undefined : Number(r.reorder_level),
    expiryDate: opt(r.expiry_date),
    batch: opt(r.batch),
    supplierId: opt(r.supplier_id),
    prescriptionRequired: Boolean(r.prescription_required),
    durationMin: opt(r.duration_min) === undefined ? undefined : Number(r.duration_min),
    station: opt(r.station),
    recipe: r.recipe ? parseJson(r.recipe, []) : undefined,
    description: opt(r.description),
    active: Boolean(r.active),
  }))

  const inventory: InventoryItem[] = all<Row>(db, 'SELECT * FROM inventory_items WHERE org_id = ? ORDER BY rowid', orgId).map((r) => ({
    id: r.id,
    name: r.name,
    sku: r.sku,
    category: r.category,
    unit: r.unit,
    stock: Number(r.stock),
    reorderLevel: Number(r.reorder_level),
    cost: Number(r.cost),
    expiryDate: opt(r.expiry_date),
    batch: opt(r.batch),
    supplierId: opt(r.supplier_id),
  }))

  const customers: Customer[] = all<Row>(db, 'SELECT * FROM customers WHERE org_id = ? ORDER BY rowid', orgId).map((r) => ({
    id: r.id,
    name: r.name,
    phone: r.phone,
    email: opt(r.email),
    address: opt(r.address),
    pan: opt(r.pan),
    points: Number(r.points),
    creditBalance: Number(r.credit_balance),
    creditLimit: Number(r.credit_limit),
    joinedAt: r.joined_at,
    tags: r.tags ? parseJson<string[]>(r.tags, []) : undefined,
    membership: r.membership ? parseJson(r.membership, undefined) : undefined,
    lastReminderAt: opt(r.last_reminder_at),
    notes: opt(r.notes),
  }))

  const suppliers: Supplier[] = all<Row>(db, 'SELECT * FROM suppliers WHERE org_id = ? ORDER BY rowid', orgId).map((r) => ({
    id: r.id,
    name: r.name,
    phone: r.phone ?? undefined,
    pan: opt(r.pan),
    category: opt(r.category),
    balance: Number(r.balance),
  }))

  const supplierPayments: SupplierPayment[] = all<Row>(db, 'SELECT * FROM supplier_payments WHERE org_id = ? ORDER BY date DESC, rowid DESC', orgId).map((r) => ({
    id: r.id,
    supplierId: r.supplier_id,
    amount: Number(r.amount),
    date: r.date,
    method: r.method,
  }))

  const staff: Staff[] = all<Row>(db, 'SELECT * FROM staff WHERE org_id = ? ORDER BY rowid', orgId).map((r) => ({
    id: r.id,
    name: r.name,
    role: r.role,
    phone: r.phone ?? '',
    salary: Number(r.salary),
    branchId: r.branch_id,
    joinedAt: r.joined_at,
    shift: r.shift,
  }))

  const attendance: Attendance[] = all<Row>(db, 'SELECT * FROM attendance WHERE org_id = ? ORDER BY rowid', orgId).map((r) => ({
    id: r.id,
    staffId: r.staff_id,
    date: r.date,
    clockIn: opt(r.clock_in),
    clockOut: opt(r.clock_out),
  }))

  const leaveRequests: LeaveRequest[] = all<Row>(db, 'SELECT * FROM leave_requests WHERE org_id = ? ORDER BY created_at DESC, rowid DESC', orgId).map((r) => ({
    id: r.id,
    staffId: r.staff_id,
    type: r.type,
    startDate: r.start_date,
    endDate: r.end_date,
    days: Number(r.days),
    reason: opt(r.reason),
    status: r.status,
    createdAt: r.created_at,
    decidedAt: opt(r.decided_at),
  }))

  const payslips: Payslip[] = all<Row>(db, 'SELECT * FROM payslips WHERE org_id = ? ORDER BY month DESC, rowid DESC', orgId).map((r) => ({
    id: r.id,
    staffId: r.staff_id,
    month: r.month,
    gross: Number(r.gross),
    ssfEmployee: Number(r.ssf_employee),
    ssfEmployer: Number(r.ssf_employer),
    tax: Number(r.tax),
    net: Number(r.net),
    presentDays: Number(r.present_days),
    workingDays: Number(r.working_days),
    createdAt: r.created_at,
  }))

  const linesByInvoice = new Map<string, InvoiceLine[]>()
  for (const r of all<Row>(db, 'SELECT * FROM invoice_lines WHERE org_id = ? ORDER BY rowid, line_no', orgId)) {
    const line: InvoiceLine = {
      itemId: r.item_id,
      name: r.name,
      qty: Number(r.qty),
      price: Number(r.price),
      cost: Number(r.cost),
      station: opt(r.station),
    }
    const list = linesByInvoice.get(r.invoice_id) ?? []
    list.push(line)
    linesByInvoice.set(r.invoice_id, list)
  }

  const invoices: Invoice[] = all<Row>(db, 'SELECT * FROM invoices WHERE org_id = ? ORDER BY date ASC, rowid', orgId).map((r) => ({
    id: r.id,
    number: r.number,
    branchId: r.branch_id,
    date: r.date,
    customerId: opt(r.customer_id),
    customerName: opt(r.customer_name),
    lines: linesByInvoice.get(r.id) ?? [],
    subtotal: Number(r.subtotal),
    discount: Number(r.discount),
    vat: Number(r.vat),
    total: Number(r.total),
    paymentMethod: r.payment_method,
    tenders: r.tenders ? parseJson(r.tenders, undefined) : undefined,
    status: r.status,
    cbmsSynced: Boolean(r.cbms_synced),
    pendingSync: r.pending_sync ? true : undefined,
    orderType: opt(r.order_type),
    tableId: opt(r.table_id),
    kdsStatus: opt(r.kds_status),
    staffName: opt(r.staff_name),
    note: opt(r.note),
  }))

  const cnLines = new Map<string, CreditNoteLine[]>()
  for (const r of all<Row>(db, 'SELECT * FROM credit_note_lines WHERE org_id = ? ORDER BY rowid, line_no', orgId)) {
    const list = cnLines.get(r.credit_note_id) ?? []
    list.push({ itemId: r.item_id, name: r.name, qty: Number(r.qty), price: Number(r.price), cost: Number(r.cost) })
    cnLines.set(r.credit_note_id, list)
  }
  const creditNotes: CreditNote[] = all<Row>(db, 'SELECT * FROM credit_notes WHERE org_id = ? ORDER BY date DESC, rowid DESC', orgId).map((r) => ({
    id: r.id,
    number: r.number,
    invoiceId: r.invoice_id,
    invoiceNumber: r.invoice_number,
    date: r.date,
    branchId: r.branch_id,
    customerId: opt(r.customer_id),
    customerName: opt(r.customer_name),
    reason: opt(r.reason),
    lines: cnLines.get(r.id) ?? [],
    subtotal: Number(r.subtotal),
    vat: Number(r.vat),
    total: Number(r.total),
    restock: Boolean(r.restock),
  }))

  const linesByPurchase = new Map<string, Purchase['lines']>()
  for (const r of all<Row>(db, 'SELECT * FROM purchase_lines WHERE org_id = ? ORDER BY rowid, line_no', orgId)) {
    const list = linesByPurchase.get(r.purchase_id) ?? []
    list.push({ refId: r.ref_id, name: r.name, qty: Number(r.qty), cost: Number(r.cost) })
    linesByPurchase.set(r.purchase_id, list)
  }

  const purchases: Purchase[] = all<Row>(db, 'SELECT * FROM purchases WHERE org_id = ? ORDER BY date ASC, rowid', orgId).map((r) => ({
    id: r.id,
    number: r.number,
    branchId: r.branch_id,
    date: r.date,
    supplierId: r.supplier_id,
    supplierName: r.supplier_name,
    lines: linesByPurchase.get(r.id) ?? [],
    subtotal: Number(r.subtotal),
    vat: Number(r.vat),
    total: Number(r.total),
    paymentStatus: r.payment_status,
  }))

  const expenses: Expense[] = all<Row>(db, 'SELECT * FROM expenses WHERE org_id = ? ORDER BY date DESC, rowid DESC', orgId).map((r) => ({
    id: r.id,
    date: r.date,
    branchId: r.branch_id,
    category: r.category,
    description: r.description,
    amount: Number(r.amount),
    paymentMethod: r.payment_method,
  }))

  const payments: CreditPayment[] = all<Row>(db, 'SELECT * FROM payments WHERE org_id = ? ORDER BY date DESC, rowid DESC', orgId).map((r) => ({
    id: r.id,
    customerId: r.customer_id,
    amount: Number(r.amount),
    date: r.date,
    method: r.method,
  }))

  const movements: StockMovement[] = all<Row>(db, 'SELECT * FROM stock_movements WHERE org_id = ? ORDER BY date DESC, rowid DESC', orgId).map((r) => ({
    id: r.id,
    date: r.date,
    refId: r.ref_id,
    name: r.name,
    kind: r.kind,
    type: r.type,
    qty: Number(r.qty),
    note: opt(r.note),
  }))

  const heldOrders: HeldOrder[] = all<Row>(db, 'SELECT * FROM held_orders WHERE org_id = ? ORDER BY created_at DESC, rowid DESC', orgId).map((r) => {
    const parsed = parseJson<HeldOrder | null>(r.payload, null)
    return parsed ?? { id: r.id, createdAt: r.created_at, lines: [], discount: 0, discountType: 'percent' }
  })

  const tables: TableDef[] = all<Row>(db, 'SELECT * FROM dining_tables WHERE org_id = ? ORDER BY rowid', orgId).map((r) => ({
    id: r.id,
    name: r.name,
    seats: Number(r.seats),
    zone: r.zone,
    status: r.status,
  }))

  const rooms: Room[] = all<Row>(db, 'SELECT * FROM rooms WHERE org_id = ? ORDER BY floor, number', orgId).map((r) => ({
    id: r.id,
    number: r.number,
    name: r.name,
    type: r.type,
    rate: Number(r.rate),
    floor: Number(r.floor),
    beds: Number(r.beds),
    status: r.status,
  }))

  const bookings: Booking[] = all<Row>(db, 'SELECT * FROM bookings WHERE org_id = ? ORDER BY rowid', orgId).map((r) => ({
    id: r.id,
    kind: r.kind,
    customerId: opt(r.customer_id),
    customerName: r.customer_name,
    serviceName: r.service_name,
    staffId: opt(r.staff_id),
    staffName: opt(r.staff_name),
    roomId: opt(r.room_id),
    roomName: opt(r.room_name),
    date: r.date,
    time: r.time,
    nights: opt(r.nights) === undefined ? undefined : Number(r.nights),
    status: r.status,
    amount: Number(r.amount),
    notes: opt(r.notes),
  }))

  const audit: AuditLog[] = all<Row>(db, 'SELECT * FROM audit_logs WHERE org_id = ? ORDER BY at DESC, rowid DESC', orgId).map((r) => ({
    id: r.id,
    at: r.at,
    user: r.user_name ?? 'System',
    action: r.action,
    entity: r.entity,
  }))

  return {
    version: 1,
    verticalId: orgRow.vertical_id as VerticalId,
    offline: false,
    org,
    branches,
    currentBranchId: 'all',
    items,
    inventory,
    customers,
    suppliers,
    supplierPayments,
    staff,
    attendance,
    leaveRequests,
    payslips,
    invoices,
    creditNotes,
    purchases,
    expenses,
    payments,
    movements,
    heldOrders,
    tables,
    rooms,
    bookings,
    settings,
    audit,
    invoiceSeq: Number(settingsRow.invoice_seq),
    purchaseSeq: Number(settingsRow.purchase_seq),
  }
}

export function workspaceMeta(db: Db, orgId: string) {
  const row = get<Row>(db, 'SELECT id, name, vertical_id, is_demo FROM organizations WHERE id = ?', orgId)
  if (!row) return null
  return { id: row.id, name: row.name, verticalId: row.vertical_id as VerticalId, isDemo: Boolean(row.is_demo) }
}
