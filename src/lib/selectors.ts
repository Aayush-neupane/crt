import { round2 } from './calc'
import { addDays, formatDate, toISODate } from './format'
import type {
  Booking,
  BranchFilter,
  Customer,
  Invoice,
  Item,
  PaymentMethod,
  WorkspaceState,
} from './types'

export interface StockRow {
  id: string
  kind: 'item' | 'inventory'
  name: string
  sku: string
  category: string
  unit: string
  stock: number
  reorderLevel: number
  cost: number
  price?: number
  expiryDate?: string
  batch?: string
  supplierId?: string
  prescriptionRequired?: boolean
}

export function stockRows(state: WorkspaceState): StockRow[] {
  const fromItems: StockRow[] = state.items
    .filter((i) => i.trackStock && i.stock != null)
    .map((i) => ({
      id: i.id,
      kind: 'item' as const,
      name: i.name,
      sku: i.sku ?? i.id,
      category: i.category,
      unit: i.unit ?? 'pcs',
      stock: i.stock ?? 0,
      reorderLevel: i.reorderLevel ?? 0,
      cost: i.cost,
      price: i.price,
      expiryDate: i.expiryDate,
      batch: i.batch,
      supplierId: i.supplierId,
      prescriptionRequired: i.prescriptionRequired,
    }))
  const fromInventory: StockRow[] = state.inventory.map((i) => ({
    id: i.id,
    kind: 'inventory' as const,
    name: i.name,
    sku: i.sku,
    category: i.category,
    unit: i.unit,
    stock: i.stock,
    reorderLevel: i.reorderLevel,
    cost: i.cost,
    expiryDate: i.expiryDate,
    batch: i.batch,
    supplierId: i.supplierId,
  }))
  return [...fromItems, ...fromInventory]
}

export function lowStockRows(rows: StockRow[]) {
  return rows.filter((r) => r.stock <= r.reorderLevel)
}

export function expiringRows(rows: StockRow[], days = 60, now = new Date()) {
  return rows
    .filter((r) => {
      if (!r.expiryDate) return false
      const diff = (new Date(r.expiryDate).getTime() - now.getTime()) / 86400000
      return diff <= days
    })
    .sort((a, b) => new Date(a.expiryDate!).getTime() - new Date(b.expiryDate!).getTime())
}

export function expiryStatus(dateStr?: string, now = new Date()) {
  if (!dateStr) return { days: Infinity, label: '—', tone: 'ok' as const }
  const days = Math.ceil((new Date(dateStr).getTime() - now.getTime()) / 86400000)
  if (days < 0) return { days, label: `Expired ${Math.abs(days)}d ago`, tone: 'expired' as const }
  if (days <= 60) return { days, label: days === 0 ? 'Expires today' : `${days}d left`, tone: 'soon' as const }
  return { days, label: formatDate(dateStr, { month: 'short', year: 'numeric' }), tone: 'ok' as const }
}

export function inventoryValue(rows: StockRow[]) {
  return rows.reduce((sum, r) => sum + r.stock * r.cost, 0)
}

export function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0)
}

export function endOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999)
}

export type Period = 'today' | '7d' | '30d'

export function periodRange(period: Period, now = new Date()) {
  const to = endOfDay(now)
  if (period === 'today') return { from: startOfDay(now), to }
  const days = period === '7d' ? 7 : 30
  const from = startOfDay(addDays(now, -(days - 1)))
  return { from, to }
}

export function filterInvoices(invoices: Invoice[], opts: { from?: Date; to?: Date; branch?: BranchFilter } = {}) {
  return invoices.filter((inv) => {
    const t = new Date(inv.date).getTime()
    if (opts.from && t < opts.from.getTime()) return false
    if (opts.to && t > opts.to.getTime()) return false
    if (opts.branch && opts.branch !== 'all' && inv.branchId !== opts.branch) return false
    return true
  })
}

export function periodInvoices(state: WorkspaceState, period: Period, branch: BranchFilter = state.currentBranchId, now = new Date()) {
  const { from, to } = periodRange(period, now)
  return filterInvoices(state.invoices, { from, to, branch })
}

export function periodCreditNotes(state: WorkspaceState, period: Period, branch: BranchFilter = state.currentBranchId, now = new Date()) {
  const { from, to } = periodRange(period, now)
  return (state.creditNotes ?? []).filter((cn) => {
    const t = new Date(cn.date).getTime()
    if (t < from.getTime() || t > to.getTime()) return false
    if (branch !== 'all' && cn.branchId !== branch) return false
    return true
  })
}

export function periodExpenses(state: WorkspaceState, period: Period, branch: BranchFilter = state.currentBranchId, now = new Date()) {
  const { from, to } = periodRange(period, now)
  return state.expenses.filter((e) => {
    const t = new Date(e.date).getTime()
    if (t < from.getTime() || t > to.getTime()) return false
    if (branch !== 'all' && e.branchId !== branch) return false
    return true
  })
}

export function periodPurchases(state: WorkspaceState, period: Period, branch: BranchFilter = state.currentBranchId, now = new Date()) {
  const { from, to } = periodRange(period, now)
  return state.purchases.filter((p) => {
    const t = new Date(p.date).getTime()
    if (t < from.getTime() || t > to.getTime()) return false
    if (branch !== 'all' && p.branchId !== branch) return false
    return true
  })
}

export function summarizeInvoices(invoices: Invoice[]) {
  const gross = invoices.reduce((s, i) => s + i.total, 0)
  const discounts = invoices.reduce((s, i) => s + i.discount, 0)
  const vat = invoices.reduce((s, i) => s + i.vat, 0)
  const netSales = invoices.reduce((s, i) => s + (i.subtotal - i.discount), 0)
  const cogs = invoices.reduce((s, i) => s + i.lines.reduce((x, l) => x + l.qty * l.cost, 0), 0)
  const credit = invoices.reduce((sum, i) => {
    if (i.tenders) return sum + i.tenders.filter((t) => t.method === 'credit').reduce((a, t) => a + t.amount, 0)
    return sum + (i.status === 'credit' ? i.total : 0)
  }, 0)
  return {
    gross,
    netSales,
    vat,
    discounts,
    cogs,
    grossProfit: netSales - cogs,
    credit,
    count: invoices.length,
    avgTicket: invoices.length ? gross / invoices.length : 0,
  }
}

export function salesByDay(invoices: Invoice[], days = 14, now = new Date()) {
  const out: { key: string; label: string; fullLabel: string; amount: number; count: number }[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = addDays(now, -i)
    const key = toISODate(d)
    const matches = invoices.filter((inv) => toISODate(new Date(inv.date)) === key)
    out.push({
      key,
      label: formatDate(d, { day: 'numeric', month: 'short' }),
      fullLabel: formatDate(d),
      amount: matches.reduce((s, x) => s + x.total, 0),
      count: matches.length,
    })
  }
  return out
}

export function hourlySales(invoices: Invoice[], now = new Date()) {
  const key = toISODate(now)
  const hours = Array.from({ length: 13 }, (_, i) => i + 8)
  return hours.map((h) => ({
    hour: h,
    label: h === 12 ? '12p' : h > 12 ? `${h - 12}p` : `${h}a`,
    amount: invoices
      .filter((inv) => toISODate(new Date(inv.date)) === key && new Date(inv.date).getHours() === h)
      .reduce((s, x) => s + x.total, 0),
  }))
}

export function topItems(invoices: Invoice[], limit = 5) {
  const map = new Map<string, { name: string; qty: number; revenue: number }>()
  for (const inv of invoices) {
    for (const line of inv.lines) {
      const cur = map.get(line.itemId) ?? { name: line.name, qty: 0, revenue: 0 }
      cur.qty += line.qty
      cur.revenue += line.qty * line.price
      map.set(line.itemId, cur)
    }
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, limit)
}

export function topCustomers(invoices: Invoice[], limit = 5) {
  const map = new Map<string, { id: string; name: string; total: number; visits: number }>()
  for (const inv of invoices) {
    if (!inv.customerId) continue
    const cur = map.get(inv.customerId) ?? { id: inv.customerId, name: inv.customerName ?? 'Customer', total: 0, visits: 0 }
    cur.total += inv.total
    cur.visits += 1
    map.set(inv.customerId, cur)
  }
  return [...map.values()].sort((a, b) => b.total - a.total).slice(0, limit)
}

export function paymentMix(invoices: Invoice[]) {
  const map = new Map<PaymentMethod, { amount: number; count: number }>()
  for (const inv of invoices) {
    const parts = inv.tenders && inv.tenders.length > 0 ? inv.tenders : [{ method: inv.paymentMethod, amount: inv.total }]
    const seen = new Set<PaymentMethod>()
    for (const part of parts) {
      const cur = map.get(part.method) ?? { amount: 0, count: 0 }
      cur.amount += part.amount
      if (!seen.has(part.method)) {
        cur.count += 1
        seen.add(part.method)
      }
      map.set(part.method, cur)
    }
  }
  const total = invoices.reduce((s, i) => s + i.total, 0)
  return [...map.entries()]
    .map(([method, v]) => ({ method, ...v, pct: total ? Math.round((v.amount / total) * 100) : 0 }))
    .sort((a, b) => b.amount - a.amount)
}

export function categoryMix(state: WorkspaceState, invoices: Invoice[]) {
  const catById = new Map<string, string>(state.items.map((i: Item) => [i.id, i.category]))
  const map = new Map<string, number>()
  for (const inv of invoices) {
    for (const line of inv.lines) {
      const cat = catById.get(line.itemId) ?? 'Other'
      map.set(cat, (map.get(cat) ?? 0) + line.qty * line.price)
    }
  }
  const total = [...map.values()].reduce((s, v) => s + v, 0)
  return [...map.entries()]
    .map(([category, amount]) => ({ category, amount, pct: total ? Math.round((amount / total) * 100) : 0 }))
    .sort((a, b) => b.amount - a.amount)
}

export function vatSummary(state: WorkspaceState, period: Period, branch: BranchFilter = state.currentBranchId, now = new Date()) {
  const invoices = periodInvoices(state, period, branch, now)
  const purchases = periodPurchases(state, period, branch, now)
  const returns = periodCreditNotes(state, period, branch, now)
  const outputVat = round2(invoices.reduce((s, i) => s + i.vat, 0) - returns.reduce((s, r) => s + r.vat, 0))
  const inputVat = purchases.reduce((s, p) => s + p.vat, 0)
  const taxableSales = round2(invoices.reduce((s, i) => s + (i.subtotal - i.discount), 0) - returns.reduce((s, r) => s + r.subtotal, 0))
  const taxablePurchases = purchases.reduce((s, p) => s + p.subtotal, 0)
  return {
    outputVat,
    inputVat,
    netPayable: round2(outputVat - inputVat),
    taxableSales,
    taxablePurchases,
    returnVat: round2(returns.reduce((s, r) => s + r.vat, 0)),
    returnCount: returns.length,
    pendingCount: invoices.filter((i) => !i.cbmsSynced).length,
    syncedCount: invoices.filter((i) => i.cbmsSynced).length,
    invoiceCount: invoices.length,
  }
}

export function pnlSummary(state: WorkspaceState, period: Period, branch: BranchFilter = state.currentBranchId, now = new Date()) {
  const invoices = periodInvoices(state, period, branch, now)
  const expenses = periodExpenses(state, period, branch, now)
  const returns = periodCreditNotes(state, period, branch, now)
  const s = summarizeInvoices(invoices)
  const returnSales = round2(returns.reduce((x, r) => x + r.subtotal, 0))
  const returnVat = round2(returns.reduce((x, r) => x + r.vat, 0))
  const returnCogs = round2(returns.reduce((x, r) => x + (r.restock ? r.lines.reduce((y, l) => y + l.qty * l.cost, 0) : 0), 0))
  const netSales = round2(s.netSales - returnSales)
  const cogs = round2(s.cogs - returnCogs)
  const grossProfit = round2(netSales - cogs)
  const expenseTotal = expenses.reduce((x, e) => x + e.amount, 0)
  const expenseByCategory = new Map<string, number>()
  for (const e of expenses) expenseByCategory.set(e.category, (expenseByCategory.get(e.category) ?? 0) + e.amount)
  return {
    netSales,
    cogs,
    grossProfit,
    returns: returnSales,
    expenseTotal,
    netProfit: round2(grossProfit - expenseTotal),
    vatCollected: round2(s.vat - returnVat),
    expenseByCategory: [...expenseByCategory.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount),
  }
}

export interface CustomerStat {
  totalSpent: number
  visits: number
  lastVisit?: string
  avgTicket: number
}

export function customerStats(state: WorkspaceState): Map<string, CustomerStat> {
  const map = new Map<string, CustomerStat>()
  for (const inv of state.invoices) {
    if (!inv.customerId) continue
    const cur = map.get(inv.customerId) ?? { totalSpent: 0, visits: 0, lastVisit: undefined, avgTicket: 0 }
    cur.totalSpent += inv.total
    cur.visits += 1
    if (!cur.lastVisit || new Date(inv.date) > new Date(cur.lastVisit)) cur.lastVisit = inv.date
    cur.avgTicket = cur.totalSpent / cur.visits
    map.set(inv.customerId, cur)
  }
  return map
}

export interface LedgerEntry {
  id: string
  date: string
  type: 'invoice' | 'payment' | 'return'
  description: string
  debit: number
  credit: number
}

export function creditLedger(state: WorkspaceState, customerId: string): LedgerEntry[] {
  const entries: LedgerEntry[] = []
  for (const inv of state.invoices) {
    const creditPortion = inv.tenders
      ? inv.tenders.filter((t) => t.method === 'credit').reduce((sum, t) => sum + t.amount, 0)
      : inv.paymentMethod === 'credit'
        ? inv.total
        : 0
    if (inv.customerId === customerId && creditPortion > 0) {
      entries.push({ id: inv.id, date: inv.date, type: 'invoice', description: `Invoice ${inv.number}`, debit: creditPortion, credit: 0 })
    }
  }
  for (const cn of state.creditNotes ?? []) {
    if (cn.customerId !== customerId) continue
    const original = state.invoices.find((i) => i.id === cn.invoiceId)
    const creditPortion = original
      ? original.tenders
        ? (original.tenders.filter((t) => t.method === 'credit').reduce((sum, t) => sum + t.amount, 0) / Math.max(1, original.total)) * cn.total
        : original.paymentMethod === 'credit'
          ? cn.total
          : 0
      : 0
    if (creditPortion > 0.005) {
      entries.push({
        id: cn.id,
        date: cn.date,
        type: 'return',
        description: `Credit note ${cn.number} · ${cn.invoiceNumber}`,
        debit: 0,
        credit: round2(creditPortion),
      })
    }
  }
  for (const p of state.payments) {
    if (p.customerId === customerId) {
      entries.push({ id: p.id, date: p.date, type: 'payment', description: `Payment received (${p.method})`, debit: 0, credit: p.amount })
    }
  }
  return entries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
}

export function kdsTickets(state: WorkspaceState, branch: BranchFilter = state.currentBranchId) {
  const key = toISODate(new Date())
  return state.invoices
    .filter((i) => i.kdsStatus && i.kdsStatus !== 'served' && toISODate(new Date(i.date)) === key)
    .filter((i) => branch === 'all' || i.branchId === branch)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
}

export function bookingsForToday(state: WorkspaceState, kind?: Booking['kind']) {
  const key = toISODate(new Date())
  return state.bookings
    .filter((b) => b.date === key && (!kind || b.kind === kind))
    .sort((a, b) => a.time.localeCompare(b.time))
}

export function membershipCounts(customers: Customer[]) {
  const members = customers.filter((c) => c.membership)
  return {
    active: members.filter((c) => c.membership?.status === 'active').length,
    expiring: members.filter((c) => c.membership?.status === 'expiring').length,
    expired: members.filter((c) => c.membership?.status === 'expired').length,
    total: members.length,
  }
}

export function branchName(state: WorkspaceState, id: string) {
  return state.branches.find((b) => b.id === id)?.name ?? id
}
