import { calcTotals, round2 } from './calc'
import type { CartLine } from './calc'
import { bsYear, uid } from './format'
import type {
  AuditLog,
  Booking,
  Customer,
  Expense,
  HeldOrder,
  Invoice,
  InvoiceLine,
  PaymentMethod,
  Purchase,
  PurchaseLine,
  Room,
  Settings,
  Staff,
  StockMovement,
  TableDef,
  WorkspaceState,
} from './types'

const round3 = (n: number) => Math.round((n + Number.EPSILON) * 1000) / 1000

function withAudit(audit: AuditLog[], action: string, entity: string, user = 'Owner'): AuditLog[] {
  return [{ id: uid('aud'), at: new Date().toISOString(), user, action, entity }, ...audit].slice(0, 80)
}

export interface SaleInput {
  lines: CartLine[]
  discount: number
  discountType: 'percent' | 'amount'
  paymentMethod: PaymentMethod
  tenders?: { method: PaymentMethod; amount: number; ref?: string }[]
  customerId?: string
  orderType?: string
  tableId?: string
  note?: string
  branchId: string
  offline: boolean
  staffName?: string
  now?: Date
}

export function makeSale(state: WorkspaceState, input: SaleInput): { state: WorkspaceState; invoice: Invoice } {
  if (input.lines.length === 0) throw new Error('Add at least one item to the bill.')
  if (!state.settings.paymentMethods[input.paymentMethod]) throw new Error('That payment method is turned off in Settings.')
  const now = input.now ?? new Date()
  const items = state.items.map((i) => ({ ...i }))
  const inventory = state.inventory.map((i) => ({ ...i }))
  const customers = state.customers.map((c) => ({ ...c }))
  const movements: StockMovement[] = [...state.movements]

  const lines: InvoiceLine[] = input.lines.map((line) => {
    const item = items.find((i) => i.id === line.itemId)
    if (!item) throw new Error(`Item not found: ${line.name}`)
    if (!Number.isFinite(line.qty) || line.qty <= 0) throw new Error('Quantity must be greater than zero.')
    return { itemId: item.id, name: item.name, qty: line.qty, price: item.price, cost: item.cost, station: item.station }
  })

  const totals = calcTotals(lines, state.settings.vatRate, input.discount, input.discountType)
  const customer = input.customerId ? customers.find((c) => c.id === input.customerId) : undefined
  if (input.customerId && !customer) throw new Error('Customer not found.')
  if (input.paymentMethod === 'credit') {
    if (!customer) throw new Error('Choose a customer to record an udhaaro (credit) sale.')
    if (customer.creditBalance + totals.total > customer.creditLimit) {
      throw new Error(`Credit limit exceeded for ${customer.name}. Available: NPR ${Math.max(0, customer.creditLimit - customer.creditBalance).toLocaleString('en-IN')}`)
    }
  }

  const branchId = state.branches.some((b) => b.id === input.branchId) ? input.branchId : state.branches[0].id
  const seq = state.invoiceSeq + 1
  const invoice: Invoice = {
    id: uid('inv'),
    number: `${state.settings.invoicePrefix}-${bsYear(now)}-${String(seq).padStart(4, '0')}`,
    branchId,
    date: now.toISOString(),
    customerId: customer?.id,
    customerName: customer?.name,
    lines,
    subtotal: totals.subtotal,
    discount: totals.discount,
    vat: totals.vat,
    total: totals.total,
    paymentMethod: input.paymentMethod,
    status: input.paymentMethod === 'credit' ? 'credit' : 'paid',
    cbmsSynced: false,
    pendingSync: input.offline || undefined,
    orderType: input.orderType,
    tableId: input.tableId,
    kdsStatus: state.verticalId === 'restaurant' ? 'new' : undefined,
    staffName: input.staffName,
    note: input.note,
  }

  for (const line of lines) {
    const item = items.find((i) => i.id === line.itemId)
    if (!item) continue
    if (item.recipe && item.recipe.length > 0) {
      for (const r of item.recipe) {
        const ing = inventory.find((i) => i.id === r.inventoryId)
        if (!ing) continue
        ing.stock = round3(ing.stock - r.qty * line.qty)
        movements.push({
          id: uid('mov'),
          date: now.toISOString(),
          refId: ing.id,
          name: ing.name,
          kind: 'inventory',
          type: 'sale',
          qty: -round3(r.qty * line.qty),
          note: invoice.number,
        })
      }
    } else if (item.trackStock && item.stock != null) {
      item.stock = round3(item.stock - line.qty)
      movements.push({
        id: uid('mov'),
        date: now.toISOString(),
        refId: item.id,
        name: item.name,
        kind: 'item',
        type: 'sale',
        qty: -line.qty,
        note: invoice.number,
      })
    }
  }

  if (customer) {
    customer.points += Math.floor(totals.total / 100)
    if (input.paymentMethod === 'credit') customer.creditBalance = round2(customer.creditBalance + totals.total)
  }

  return {
    state: {
      ...state,
      items,
      inventory,
      customers,
      invoices: [...state.invoices, invoice],
      movements,
      invoiceSeq: seq,
      audit: withAudit(state.audit, `Created invoice ${invoice.number}`, 'Sale', input.staffName),
    },
    invoice,
  }
}

export function adjustStock(
  state: WorkspaceState,
  refId: string,
  delta: number,
  type: 'adjustment' | 'waste',
  note?: string,
): WorkspaceState {
  if (!Number.isFinite(delta) || delta === 0) throw new Error('Enter a non-zero stock adjustment.')
  const inventory = state.inventory.map((i) => ({ ...i }))
  const items = state.items.map((i) => ({ ...i }))
  const inv = inventory.find((i) => i.id === refId)
  const itm = items.find((i) => i.id === refId)
  if (!inv && !itm) throw new Error('Stock item not found.')
  const current = inv ? inv.stock : (itm?.stock ?? 0)
  if (type === 'waste' && current + delta < 0) throw new Error('Waste quantity cannot exceed available stock.')
  if (inv) inv.stock = round3(inv.stock + delta)
  else if (itm) itm.stock = round3((itm.stock ?? 0) + delta)
  const movement: StockMovement = {
    id: uid('mov'),
    date: new Date().toISOString(),
    refId,
    name: inv?.name ?? itm?.name ?? 'Item',
    kind: inv ? 'inventory' : 'item',
    type,
    qty: delta,
    note,
  }
  return {
    ...state,
    inventory,
    items,
    movements: [movement, ...state.movements],
    audit: withAudit(state.audit, `${type === 'waste' ? 'Logged wastage' : 'Adjusted stock'} for ${movement.name}`, 'Inventory'),
  }
}

export interface PurchaseInput {
  supplierId: string
  lines: PurchaseLine[]
  paymentStatus: 'paid' | 'credit'
  branchId: string
  now?: Date
}

export function receivePurchase(state: WorkspaceState, input: PurchaseInput): { state: WorkspaceState; purchase: Purchase } {
  if (input.lines.length === 0) throw new Error('Add at least one line to the purchase.')
  const supplier = state.suppliers.find((s) => s.id === input.supplierId)
  if (!supplier) throw new Error('Choose a supplier.')
  for (const line of input.lines) {
    if (line.qty <= 0 || line.cost < 0) throw new Error('Quantity and cost must be valid.')
  }
  const now = input.now ?? new Date()
  const subtotal = round2(input.lines.reduce((s, l) => s + l.qty * l.cost, 0))
  const vat = round2(subtotal * state.settings.vatRate)
  const total = round2(subtotal + vat)
  const seq = state.purchaseSeq + 1

  const inventory = state.inventory.map((i) => ({ ...i }))
  const items = state.items.map((i) => ({ ...i }))
  const movements: StockMovement[] = [...state.movements]
  for (const line of input.lines) {
    const inv = inventory.find((i) => i.id === line.refId)
    const itm = items.find((i) => i.id === line.refId)
    if (inv) {
      inv.stock = round3(inv.stock + line.qty)
      inv.cost = line.cost
    } else if (itm) {
      itm.stock = round3((itm.stock ?? 0) + line.qty)
      itm.cost = line.cost
    }
    movements.unshift({
      id: uid('mov'),
      date: now.toISOString(),
      refId: line.refId,
      name: line.name,
      kind: inv ? 'inventory' : 'item',
      type: 'purchase',
      qty: line.qty,
      note: `PO-${bsYear(now)}-${String(seq).padStart(4, '0')}`,
    })
  }

  const purchase: Purchase = {
    id: uid('pur'),
    number: `PO-${bsYear(now)}-${String(seq).padStart(4, '0')}`,
    branchId: input.branchId,
    date: now.toISOString(),
    supplierId: supplier.id,
    supplierName: supplier.name,
    lines: input.lines,
    subtotal,
    vat,
    total,
    paymentStatus: input.paymentStatus,
  }
  const suppliers = state.suppliers.map((s) =>
    s.id === supplier.id && input.paymentStatus === 'credit' ? { ...s, balance: round2(s.balance + total) } : s,
  )
  return {
    state: {
      ...state,
      inventory,
      items,
      suppliers,
      purchases: [...state.purchases, purchase],
      movements,
      purchaseSeq: seq,
      audit: withAudit(state.audit, `Received purchase ${purchase.number}`, 'Purchase'),
    },
    purchase,
  }
}

export function addExpense(
  state: WorkspaceState,
  input: { category: string; description: string; amount: number; paymentMethod: Expense['paymentMethod']; branchId: string; date?: string },
): WorkspaceState {
  if (!input.description.trim()) throw new Error('Add a short description for the expense.')
  if (!(input.amount > 0)) throw new Error('Expense amount must be greater than zero.')
  const expense: Expense = {
    id: uid('exp'),
    date: input.date ?? new Date().toISOString(),
    branchId: input.branchId,
    category: input.category || 'General',
    description: input.description.trim(),
    amount: round2(input.amount),
    paymentMethod: input.paymentMethod,
  }
  return {
    ...state,
    expenses: [expense, ...state.expenses],
    audit: withAudit(state.audit, `Recorded expense ${expense.description}`, 'Expense'),
  }
}

export function addCustomer(
  state: WorkspaceState,
  input: { name: string; phone: string; email?: string; address?: string; creditLimit?: number; tags?: string[] },
): { state: WorkspaceState; customer: Customer } {
  if (!input.name.trim()) throw new Error('Customer name is required.')
  if (!input.phone.trim()) throw new Error('Phone number is required.')
  const customer: Customer = {
    id: uid('cus'),
    name: input.name.trim(),
    phone: input.phone.trim(),
    email: input.email?.trim() || undefined,
    address: input.address?.trim() || undefined,
    points: 0,
    creditBalance: 0,
    creditLimit: input.creditLimit && input.creditLimit >= 0 ? input.creditLimit : 5000,
    joinedAt: new Date().toISOString(),
    tags: input.tags?.length ? input.tags : ['New'],
  }
  return {
    customer,
    state: {
      ...state,
      customers: [customer, ...state.customers],
      audit: withAudit(state.audit, `Added customer ${customer.name}`, 'Customer'),
    },
  }
}

export function recordCreditPayment(
  state: WorkspaceState,
  input: { customerId: string; amount: number; method: 'cash' | 'fonepay' | 'bank' },
): WorkspaceState {
  const customer = state.customers.find((c) => c.id === input.customerId)
  if (!customer) throw new Error('Customer not found.')
  if (!(input.amount > 0)) throw new Error('Payment amount must be greater than zero.')
  if (input.amount > customer.creditBalance + 0.01) throw new Error('Payment cannot exceed the outstanding balance.')
  return {
    ...state,
    customers: state.customers.map((c) =>
      c.id === customer.id ? { ...c, creditBalance: Math.max(0, round2(c.creditBalance - input.amount)) } : c,
    ),
    payments: [
      { id: uid('pay'), customerId: customer.id, amount: round2(input.amount), date: new Date().toISOString(), method: input.method },
      ...state.payments,
    ],
    audit: withAudit(state.audit, `Received NPR ${input.amount.toLocaleString('en-IN')} from ${customer.name}`, 'Khata'),
  }
}

export function sendReminder(state: WorkspaceState, customerId: string): WorkspaceState {
  return {
    ...state,
    customers: state.customers.map((c) => (c.id === customerId ? { ...c, lastReminderAt: new Date().toISOString() } : c)),
    audit: withAudit(state.audit, 'Sent credit reminder', 'Khata'),
  }
}

export function syncOffline(state: WorkspaceState): WorkspaceState {
  const pending = state.invoices.filter((i) => i.pendingSync).length
  if (pending === 0) return state
  return {
    ...state,
    invoices: state.invoices.map((i) => (i.pendingSync ? { ...i, pendingSync: false } : i)),
    audit: withAudit(state.audit, `Synced ${pending} offline invoice${pending > 1 ? 's' : ''}`, 'Sync'),
  }
}

export function syncCbms(state: WorkspaceState): WorkspaceState {
  const pending = state.invoices.filter((i) => !i.cbmsSynced).length
  if (pending === 0) return state
  return {
    ...state,
    invoices: state.invoices.map((i) => (i.cbmsSynced ? i : { ...i, cbmsSynced: true })),
    audit: withAudit(state.audit, `Synced ${pending} invoices to IRD CBMS`, 'VAT'),
  }
}

export function toggleAttendance(state: WorkspaceState, staffId: string): WorkspaceState {
  const today = new Date()
  const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const time = `${String(today.getHours()).padStart(2, '0')}:${String(today.getMinutes()).padStart(2, '0')}`
  const existing = state.attendance.find((a) => a.staffId === staffId && a.date === date)
  const member = state.staff.find((s) => s.id === staffId)
  if (!member) return state
  if (!existing) {
    return {
      ...state,
      attendance: [...state.attendance, { id: uid('att'), staffId, date, clockIn: time, clockOut: null }],
      audit: withAudit(state.audit, `Clocked in ${member.name}`, 'Attendance', member.name),
    }
  }
  if (existing.clockIn && !existing.clockOut) {
    return {
      ...state,
      attendance: state.attendance.map((a) => (a.id === existing.id ? { ...a, clockOut: time } : a)),
      audit: withAudit(state.audit, `Clocked out ${member.name}`, 'Attendance', member.name),
    }
  }
  return state
}

export function addStaff(
  state: WorkspaceState,
  input: { name: string; role: string; phone: string; salary: number; shift: Staff['shift']; branchId: string },
): WorkspaceState {
  if (!input.name.trim() || !input.role.trim()) throw new Error('Name and role are required.')
  const member: Staff = {
    id: uid('stf'),
    name: input.name.trim(),
    role: input.role.trim(),
    phone: input.phone.trim(),
    salary: input.salary > 0 ? input.salary : 0,
    branchId: input.branchId || state.branches[0].id,
    joinedAt: new Date().toISOString(),
    shift: input.shift,
  }
  return {
    ...state,
    staff: [...state.staff, member],
    audit: withAudit(state.audit, `Added staff ${member.name}`, 'HR'),
  }
}

export function addBooking(
  state: WorkspaceState,
  input: Omit<Booking, 'id' | 'status'> & { status?: Booking['status'] },
): { state: WorkspaceState; booking: Booking } {
  if (!input.customerName.trim() || !input.serviceName.trim()) throw new Error('Name and service are required.')
  const booking: Booking = { ...input, id: uid('bk'), status: input.status ?? 'upcoming' }
  return {
    booking,
    state: {
      ...state,
      bookings: [...state.bookings, booking],
      audit: withAudit(state.audit, `Added booking for ${booking.customerName}`, 'Bookings'),
    },
  }
}

export function setBookingStatus(state: WorkspaceState, bookingId: string, status: Booking['status']): WorkspaceState {
  const booking = state.bookings.find((b) => b.id === bookingId)
  if (!booking) return state
  const bookings = state.bookings.map((b) => (b.id === bookingId ? { ...b, status } : b))
  let rooms: Room[] = state.rooms
  if (booking.kind === 'stay' && booking.roomId) {
    const nextRoomStatus: Room['status'] | null =
      status === 'checked-in' ? 'occupied' : status === 'completed' ? 'cleaning' : status === 'cancelled' ? 'available' : null
    if (nextRoomStatus) {
      rooms = state.rooms.map((r) => (r.id === booking.roomId ? { ...r, status: nextRoomStatus } : r))
    }
  }
  return {
    ...state,
    bookings,
    rooms,
    audit: withAudit(state.audit, `Booking ${booking.customerName} → ${status}`, 'Bookings'),
  }
}

export function updateTable(state: WorkspaceState, tableId: string, status: TableDef['status']): WorkspaceState {
  return { ...state, tables: state.tables.map((t) => (t.id === tableId ? { ...t, status } : t)) }
}

export function updateRoomStatus(state: WorkspaceState, roomId: string, status: Room['status']): WorkspaceState {
  return { ...state, rooms: state.rooms.map((r) => (r.id === roomId ? { ...r, status } : r)) }
}

export function holdOrder(state: WorkspaceState, order: Omit<HeldOrder, 'id' | 'createdAt'>): WorkspaceState {
  const held: HeldOrder = { ...order, id: uid('hold'), createdAt: new Date().toISOString() }
  return { ...state, heldOrders: [held, ...state.heldOrders] }
}

export function dropHeldOrder(state: WorkspaceState, id: string): WorkspaceState {
  return { ...state, heldOrders: state.heldOrders.filter((h) => h.id !== id) }
}

export function updateSettings(state: WorkspaceState, patch: Partial<Settings>): WorkspaceState {
  return { ...state, settings: { ...state.settings, ...patch } }
}
