export type VerticalId = 'restaurant' | 'retail' | 'pharmacy' | 'salon' | 'gym' | 'hotel'
export type Lang = 'en' | 'ne'
export type Role =
  | 'owner'
  | 'admin'
  | 'manager'
  | 'cashier'
  | 'accountant'
  | 'hr'
  | 'warehouse'
  | 'auditor'
export type PaymentMethod = 'cash' | 'fonepay' | 'esewa' | 'khalti' | 'card' | 'credit'
export type ItemKind = 'product' | 'dish' | 'service' | 'medicine' | 'membership'
export type BranchFilter = 'all' | string

export interface Organization {
  name: string
  panVat: string
  address: string
  phone: string
  email: string
  fiscalYear: string
  currency: 'NPR'
}

export interface Branch {
  id: string
  name: string
  address: string
  phone: string
  isMain?: boolean
}

export interface RecipeLine {
  inventoryId: string
  qty: number
}

export interface Item {
  id: string
  name: string
  category: string
  kind: ItemKind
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
  recipe?: RecipeLine[]
  description?: string
  active: boolean
}

export interface InventoryItem {
  id: string
  name: string
  sku: string
  category: string
  unit: string
  stock: number
  reorderLevel: number
  cost: number
  expiryDate?: string
  batch?: string
  supplierId?: string
}

export interface Membership {
  plan: string
  expiresAt: string
  status: 'active' | 'expiring' | 'expired'
}

export interface Customer {
  id: string
  name: string
  phone: string
  email?: string
  address?: string
  pan?: string
  points: number
  creditBalance: number
  creditLimit: number
  joinedAt: string
  tags?: string[]
  membership?: Membership
  lastReminderAt?: string
  notes?: string
}

export interface Supplier {
  id: string
  name: string
  phone: string
  pan?: string
  category?: string
  balance: number
}

export interface SupplierPayment {
  id: string
  supplierId: string
  amount: number
  date: string
  method: 'cash' | 'bank' | 'fonepay'
}

export interface Staff {
  id: string
  name: string
  role: string
  phone: string
  salary: number
  branchId: string
  joinedAt: string
  shift: 'Morning' | 'Evening' | 'Full day'
}

export interface Attendance {
  id: string
  staffId: string
  date: string
  clockIn: string | null
  clockOut: string | null
}

export interface TableDef {
  id: string
  name: string
  seats: number
  zone: string
  status: 'free' | 'occupied' | 'reserved'
}

export interface Booking {
  id: string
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
  status: 'upcoming' | 'in-progress' | 'checked-in' | 'completed' | 'cancelled'
  amount: number
  notes?: string
}

export interface Room {
  id: string
  number: string
  name: string
  type: string
  rate: number
  floor: number
  beds: number
  status: 'available' | 'occupied' | 'cleaning' | 'reserved'
}

export interface InvoiceLine {
  itemId: string
  name: string
  qty: number
  price: number
  cost: number
  station?: string
}

export interface Tender {
  method: PaymentMethod
  amount: number
  ref?: string
}

export interface Invoice {
  id: string
  number: string
  branchId: string
  date: string
  customerId?: string
  customerName?: string
  lines: InvoiceLine[]
  subtotal: number
  discount: number
  vat: number
  total: number
  paymentMethod: PaymentMethod
  tenders?: Tender[]
  status: 'paid' | 'credit'
  cbmsSynced: boolean
  pendingSync?: boolean
  orderType?: string
  tableId?: string
  kdsStatus?: 'new' | 'preparing' | 'ready' | 'served'
  staffName?: string
  note?: string
}

export interface CreditNoteLine {
  itemId: string
  name: string
  qty: number
  price: number
  cost: number
}

export interface CreditNote {
  id: string
  number: string
  invoiceId: string
  invoiceNumber: string
  date: string
  branchId: string
  customerId?: string
  customerName?: string
  reason?: string
  lines: CreditNoteLine[]
  subtotal: number
  vat: number
  total: number
  restock: boolean
}

export interface PurchaseLine {
  refId: string
  name: string
  qty: number
  cost: number
}

export interface Purchase {
  id: string
  number: string
  branchId: string
  date: string
  supplierId: string
  supplierName: string
  lines: PurchaseLine[]
  subtotal: number
  vat: number
  total: number
  paymentStatus: 'paid' | 'credit'
}

export interface Expense {
  id: string
  date: string
  branchId: string
  category: string
  description: string
  amount: number
  paymentMethod: 'cash' | 'bank' | 'fonepay'
}

export interface StockMovement {
  id: string
  date: string
  refId: string
  name: string
  kind: 'item' | 'inventory'
  type: 'sale' | 'purchase' | 'adjustment' | 'waste' | 'return'
  qty: number
  note?: string
}

export interface HeldOrder {
  id: string
  createdAt: string
  lines: InvoiceLine[]
  discount: number
  discountType: 'percent' | 'amount'
  orderType?: string
  tableId?: string
  customerId?: string
  customerName?: string
  note?: string
}

export interface CreditPayment {
  id: string
  customerId: string
  amount: number
  date: string
  method: 'cash' | 'fonepay' | 'bank'
}

export interface LeaveRequest {
  id: string
  staffId: string
  type: 'sick' | 'annual' | 'unpaid' | 'other'
  startDate: string
  endDate: string
  days: number
  reason?: string
  status: 'pending' | 'approved' | 'rejected'
  createdAt: string
  decidedAt?: string
}

export interface Payslip {
  id: string
  staffId: string
  month: string
  gross: number
  ssfEmployee: number
  ssfEmployer: number
  tax: number
  net: number
  presentDays: number
  workingDays: number
  createdAt: string
}

export interface AuditLog {
  id: string
  at: string
  user: string
  action: string
  entity: string
}

export interface Settings {
  vatRate: number
  invoicePrefix: string
  theme: 'light' | 'dark'
  lang: Lang
  lowStockAlerts: boolean
  receiptFooter: string
  paymentMethods: Record<PaymentMethod, boolean>
}

export interface WorkspaceState {
  version: 1
  verticalId: VerticalId
  offline: boolean
  org: Organization
  branches: Branch[]
  currentBranchId: BranchFilter
  items: Item[]
  inventory: InventoryItem[]
  customers: Customer[]
  suppliers: Supplier[]
  supplierPayments: SupplierPayment[]
  staff: Staff[]
  attendance: Attendance[]
  leaveRequests: LeaveRequest[]
  payslips: Payslip[]
  invoices: Invoice[]
  creditNotes: CreditNote[]
  purchases: Purchase[]
  expenses: Expense[]
  payments: CreditPayment[]
  movements: StockMovement[]
  heldOrders: HeldOrder[]
  tables: TableDef[]
  bookings: Booking[]
  rooms: Room[]
  settings: Settings
  audit: AuditLog[]
  invoiceSeq: number
  purchaseSeq: number
}
