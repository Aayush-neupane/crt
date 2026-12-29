import { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileText,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { HBarList } from '../components/charts'
import { ReceiptModal } from '../components/Receipt'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Segmented,
  SegmentedTabs,
  Select,
  StatCard,
} from '../components/ui'
import { round2 } from '../lib/calc'
import { cn, formatDate, formatDateTime, npr, PAYMENT_SHORT, percentage } from '../lib/format'
import { translate } from '../lib/i18n'
import {
  branchName,
  categoryMix,
  filterInvoices,
  paymentMix,
  periodCreditNotes,
  periodExpenses,
  periodInvoices,
  periodPurchases,
  periodRange,
  pnlSummary,
  summarizeInvoices,
  vatSummary,
  type Period,
} from '../lib/selectors'
import { useWorkspace } from '../lib/store'
import type { Expense, Invoice, PaymentMethod } from '../lib/types'

type Tab = 'overview' | 'invoices' | 'vat' | 'expenses' | 'daybook' | 'ledger'

const PERIOD_LABELS: Record<Period, string> = { today: 'Today', '7d': 'Last 7 days', '30d': 'Last 30 days' }

const EXPENSE_CATEGORIES = ['Rent', 'Utilities', 'Salaries', 'Supplies', 'Marketing', 'Maintenance', 'Other']

export default function Accounting() {
  const { state, vertical, addExpense } = useWorkspace()
  const [tab, setTab] = useState<Tab>('overview')
  const [period, setPeriod] = useState<Period>('30d')
  const [expenseOpen, setExpenseOpen] = useState(false)
  const [expCategory, setExpCategory] = useState('Supplies')
  const [expDescription, setExpDescription] = useState('')
  const [expAmount, setExpAmount] = useState('')
  const [expMethod, setExpMethod] = useState<Expense['paymentMethod']>('cash')

  if (!state || !vertical) return null
  const lang = state.settings.lang
  const t = (key: string) => translate(lang, key)
  const branch = state.currentBranchId
  const branchLabel = branch === 'all' ? t('app.branch.all') : branchName(state, branch)

  const openExpense = () => {
    setExpCategory('Supplies')
    setExpDescription('')
    setExpAmount('')
    setExpMethod('cash')
    setExpenseOpen(true)
  }

  const saveExpense = async () => {
    const amount = Number(expAmount)
    const ok = await addExpense({
      category: expCategory,
      description: expDescription,
      amount,
      paymentMethod: expMethod,
      branchId: branch === 'all' ? state.branches[0].id : branch,
    })
    if (ok) setExpenseOpen(false)
  }

  const tabs: { value: Tab; label: string }[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'invoices', label: 'Sales invoices' },
    { value: 'vat', label: 'VAT return' },
    { value: 'expenses', label: 'Expenses' },
    { value: 'daybook', label: 'Day book' },
    { value: 'ledger', label: 'Ledger' },
  ]

  return (
    <div>
      <PageHeader
        eyebrow={`${vertical.name} · ${branchLabel}`}
        title={t('accounting.title')}
        subtitle={`${t('accounting.sub')} · ${PERIOD_LABELS[period]}`}
        actions={
          <>
            <Segmented
              value={period}
              onChange={setPeriod}
              size="sm"
              options={[
                { value: 'today', label: 'Today' },
                { value: '7d', label: '7 days' },
                { value: '30d', label: '30 days' },
              ]}
            />
            <Button size="md" onClick={openExpense}>
              <Plus className="size-4" /> Record expense
            </Button>
          </>
        }
      />

      <SegmentedTabs tabs={tabs} value={tab} onChange={setTab} />

      {tab === 'overview' && <OverviewTab period={period} onOpenVat={() => setTab('vat')} />}
      {tab === 'invoices' && <InvoicesTab period={period} />}
      {tab === 'vat' && <VatTab period={period} />}
      {tab === 'expenses' && <ExpensesTab period={period} onAdd={openExpense} />}
      {tab === 'daybook' && <DayBookTab period={period} />}
      {tab === 'ledger' && <LedgerTab period={period} />}

      <Modal
        open={expenseOpen}
        onClose={() => setExpenseOpen(false)}
        title="Record expense"
        subtitle="Daily overheads reduce net profit immediately"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setExpenseOpen(false)}>Cancel</Button>
            <Button onClick={() => void saveExpense()} disabled={!expDescription.trim() || !(Number(expAmount) > 0)}>Save expense</Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Category">
              <Select value={expCategory} onChange={(e) => setExpCategory(e.target.value)}>
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field label="Amount (NPR)">
              <Input type="number" min={0} value={expAmount} onChange={(e) => setExpAmount(e.target.value)} placeholder="0" />
            </Field>
          </div>
          <Field label="Description">
            <Input value={expDescription} onChange={(e) => setExpDescription(e.target.value)} placeholder="e.g. Fresh produce from Kalimati" maxLength={80} />
          </Field>
          <Field label="Paid from">
            <Select value={expMethod} onChange={(e) => setExpMethod(e.target.value as Expense['paymentMethod'])}>
              <option value="cash">Cash</option>
              <option value="bank">Bank transfer</option>
              <option value="fonepay">FonePay</option>
            </Select>
          </Field>
        </div>
      </Modal>
    </div>
  )
}

/* --------------------------------- Overview --------------------------------- */

function OverviewTab({ period, onOpenVat }: { period: Period; onOpenVat: () => void }) {
  const { state } = useWorkspace()
  if (!state) return null
  const branch = state.currentBranchId
  const pnl = pnlSummary(state, period, branch)
  const vat = vatSummary(state, period, branch)
  const invoices = periodInvoices(state, period, branch)
  const summary = summarizeInvoices(invoices)
  const expenses = periodExpenses(state, period, branch)

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Net sales (excl. VAT)" value={npr(pnl.netSales)} icon={<TrendingUp className="size-4" />} hint={`${summary.count} bills`} tone="brand" />
        <StatCard label="Gross profit" value={npr(pnl.grossProfit)} icon={<Wallet className="size-4" />} hint={`${percentage(pnl.grossProfit, pnl.netSales)}% margin after COGS`} />
        <StatCard label="Operating expenses" value={npr(pnl.expenseTotal)} icon={<FileText className="size-4" />} hint={`${expenses.length} entries`} />
        <StatCard label="Net profit before tax" value={npr(pnl.netProfit)} icon={<ShieldCheck className="size-4" />} hint={`VAT payable ${npr(vat.netPayable)}`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_1fr]">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-ink">Profit &amp; loss</h2>
              <p className="mt-0.5 text-xs text-muted">Excludes VAT collected on behalf of IRD</p>
            </div>
            <Badge tone="neutral">{PERIOD_LABELS[period]}</Badge>
          </div>
          <div className="mt-5 space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-ink-soft">Net sales</span>
              <span className="num font-medium text-ink">{npr(pnl.netSales)}</span>
            </div>
            <div className="flex items-center justify-between text-muted">
              <span>Cost of goods sold</span>
              <span className="num">− {npr(pnl.cogs)}</span>
            </div>
            <div className="flex items-center justify-between border-t border-line pt-2.5 font-medium text-ink">
              <span>Gross profit</span>
              <span className="num">{npr(pnl.grossProfit)}</span>
            </div>
            {pnl.expenseByCategory.slice(0, 5).map((e) => (
              <div key={e.category} className="flex items-center justify-between pl-3 text-xs text-muted">
                <span>{e.category}</span>
                <span className="num">− {npr(e.amount)}</span>
              </div>
            ))}
            {expenses.length > 0 && (
              <div className="flex items-center justify-between border-t border-line pt-2.5 text-muted">
                <span>Total operating expenses</span>
                <span className="num">− {npr(pnl.expenseTotal)}</span>
              </div>
            )}
            <div className="mt-1 flex items-center justify-between rounded-xl bg-brand-soft px-3.5 py-3">
              <span className="text-sm font-semibold text-ink">Net profit before tax</span>
              <span className={cn('num font-display text-lg font-semibold', pnl.netProfit >= 0 ? 'text-brand' : 'text-danger')}>{npr(pnl.netProfit)}</span>
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-ink">VAT snapshot</h2>
                <p className="mt-0.5 text-xs text-muted">13% output vs input VAT</p>
              </div>
              <Badge tone={vat.pendingCount > 0 ? 'warn' : 'success'}>
                {vat.pendingCount > 0 ? `${vat.pendingCount} pending CBMS` : 'CBMS synced'}
              </Badge>
            </div>
            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between text-muted"><span>Output VAT on sales</span><span className="num font-medium text-ink">{npr(vat.outputVat)}</span></div>
              <div className="flex justify-between text-muted"><span>Input VAT on purchases</span><span className="num">− {npr(vat.inputVat)}</span></div>
              <div className="flex justify-between border-t border-line pt-2.5 text-sm font-semibold text-ink">
                <span>Net VAT payable</span>
                <span className="num">{npr(vat.netPayable)}</span>
              </div>
            </div>
            <Button size="sm" variant="secondary" className="mt-4 w-full" onClick={onOpenVat}>
              Open VAT return
            </Button>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-ink">Revenue by category</h2>
              <span className="text-[11px] text-muted">{PERIOD_LABELS[period]}</span>
            </div>
            <div className="mt-4">
              {categoryMix(state, invoices).length > 0 ? (
                <HBarList
                  items={categoryMix(state, invoices)
                    .slice(0, 6)
                    .map((c) => ({ label: c.category, value: c.amount, display: `${npr(c.amount)} · ${c.pct}%` }))}
                />
              ) : (
                <p className="text-xs text-muted">No sales in this period.</p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

/* --------------------------------- Invoices --------------------------------- */

function InvoicesTab({ period }: { period: Period }) {
  const { state, syncCbmsNow, recordReturn } = useWorkspace()
  const [query, setQuery] = useState('')
  const [cbms, setCbms] = useState<'all' | 'pending' | 'synced'>('all')
  const [limit, setLimit] = useState(12)
  const [receipt, setReceipt] = useState<Invoice | null>(null)
  const [returnInv, setReturnInv] = useState<Invoice | null>(null)
  const [returnQty, setReturnQty] = useState<Record<string, string>>({})
  const [returnReason, setReturnReason] = useState('')
  const [returnRestock, setReturnRestock] = useState(true)
  const [returnError, setReturnError] = useState('')
  const [returnSaving, setReturnSaving] = useState(false)
  if (!state) return null

  const all = periodInvoices(state, period, state.currentBranchId).sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  )
  const creditNotes = periodCreditNotes(state, period, state.currentBranchId)
  const pendingTotal = all.filter((i) => !i.cbmsSynced).length
  const q = query.trim().toLowerCase()
  const filtered = all.filter((inv) => {
    if (cbms === 'pending' && inv.cbmsSynced) return false
    if (cbms === 'synced' && !inv.cbmsSynced) return false
    if (!q) return true
    return inv.number.toLowerCase().includes(q) || (inv.customerName ?? '').toLowerCase().includes(q)
  })
  const shown = filtered.slice(0, limit)

  const returnedFor = (invoiceId: string) => {
    const notes = (state.creditNotes ?? []).filter((cn) => cn.invoiceId === invoiceId)
    const total = notes.reduce((s, cn) => s + cn.total, 0)
    const byItem = new Map<string, number>()
    for (const cn of notes) for (const l of cn.lines) byItem.set(l.itemId, (byItem.get(l.itemId) ?? 0) + l.qty)
    return { total, byItem }
  }

  const openReturn = (inv: Invoice) => {
    const { byItem } = returnedFor(inv.id)
    const initial: Record<string, string> = {}
    for (const line of inv.lines) {
      const remaining = Math.max(0, round2(line.qty - (byItem.get(line.itemId) ?? 0)))
      initial[line.itemId] = remaining > 0 ? String(remaining) : ''
    }
    setReturnQty(initial)
    setReturnReason('')
    setReturnRestock(true)
    setReturnError('')
    setReturnInv(inv)
  }

  const returnPreview = (() => {
    if (!returnInv) return { subtotal: 0, vat: 0, total: 0, count: 0 }
    const { byItem } = returnedFor(returnInv.id)
    const vatRatio = returnInv.subtotal > 0 ? returnInv.vat / returnInv.subtotal : 0
    let subtotal = 0
    let vat = 0
    let count = 0
    for (const line of returnInv.lines) {
      const max = Math.max(0, line.qty - (byItem.get(line.itemId) ?? 0))
      const qty = Math.min(max, Math.max(0, Number(returnQty[line.itemId]) || 0))
      if (qty <= 0) continue
      count += 1
      const gross = round2(qty * line.price)
      const discountShare = returnInv.subtotal > 0 ? round2(returnInv.discount * (gross / returnInv.subtotal)) : 0
      const taxable = round2(gross - discountShare)
      subtotal += taxable
      vat += round2(taxable * vatRatio)
    }
    return { subtotal: round2(subtotal), vat: round2(vat), total: round2(subtotal + vat), count }
  })()

  const submitReturn = async () => {
    if (!returnInv) return
    setReturnError('')
    const lines = returnInv.lines
      .map((line) => ({ itemId: line.itemId, qty: Number(returnQty[line.itemId]) || 0 }))
      .filter((l) => l.qty > 0)
    if (lines.length === 0) {
      setReturnError('Enter a return quantity for at least one item.')
      return
    }
    const { byItem } = returnedFor(returnInv.id)
    const over = returnInv.lines.find((line) => {
      const max = Math.max(0, line.qty - (byItem.get(line.itemId) ?? 0))
      return (Number(returnQty[line.itemId]) || 0) > max + 0.0005
    })
    if (over) {
      setReturnError(`Cannot return more than the remaining quantity of ${over.name}.`)
      return
    }
    setReturnSaving(true)
    const ok = await recordReturn(returnInv.id, { lines, restock: returnRestock, reason: returnReason.trim() || undefined })
    setReturnSaving(false)
    if (ok) setReturnInv(null)
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-ink">Sales invoices &amp; tax bills</h2>
          <p className="mt-0.5 text-xs text-muted">
            {all.length} invoices in {PERIOD_LABELS[period].toLowerCase()} · {pendingTotal} pending CBMS sync
            {creditNotes.length > 0 ? ` · ${creditNotes.length} credit note${creditNotes.length === 1 ? '' : 's'}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[190px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search invoice or customer…"
              className="h-9 w-full rounded-xl border border-line bg-surface pl-8 pr-3 text-xs text-ink outline-none placeholder:text-muted/65 focus:border-brand"
            />
          </div>
          <Select value={cbms} onChange={(e) => setCbms(e.target.value as 'all' | 'pending' | 'synced')} className="h-9 w-[140px] text-xs" aria-label="CBMS filter">
            <option value="all">All CBMS</option>
            <option value="pending">Pending sync</option>
            <option value="synced">Synced</option>
          </Select>
          <Button size="sm" variant={pendingTotal > 0 ? 'primary' : 'secondary'} onClick={syncCbmsNow} disabled={pendingTotal === 0}>
            <RefreshCw className="size-3.5" /> Sync CBMS{pendingTotal > 0 ? ` (${pendingTotal})` : ''}
          </Button>
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState icon={<FileText className="size-4" />} title="No invoices found" description="Try another period, filter or search." />
      ) : (
        <Card className="overflow-hidden">
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-2/50 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                  <th className="px-4 py-2.5 font-semibold">Invoice</th>
                  <th className="px-3 py-2.5 font-semibold">Date</th>
                  <th className="px-3 py-2.5 font-semibold">Customer</th>
                  <th className="px-3 py-2.5 font-semibold">Payment</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Taxable</th>
                  <th className="px-3 py-2.5 text-right font-semibold">VAT</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Total</th>
                  <th className="px-3 py-2.5 font-semibold">CBMS</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((inv) => {
                  const returned = returnedFor(inv.id).total
                  const fullyReturned = returned >= inv.total - 0.01
                  const split = Boolean(inv.tenders && inv.tenders.length > 1)
                  return (
                    <tr key={inv.id} className="transition hover:bg-surface-2/50">
                      <td className="num px-4 py-3 text-xs font-semibold text-ink">
                        {inv.number}
                        {returned > 0 && <div className="mt-0.5 font-sans text-[9.5px] font-medium text-warn">Returned {npr(returned)}</div>}
                      </td>
                      <td className="num px-3 py-3 text-xs text-muted">{formatDate(inv.date, { day: 'numeric', month: 'short' })}</td>
                      <td className="px-3 py-3 text-xs text-ink-soft">{inv.customerName ?? 'Walk-in'}</td>
                      <td className="px-3 py-3">
                        <Badge tone={split ? 'info' : inv.paymentMethod === 'credit' ? 'warn' : 'neutral'}>{split ? 'Split' : PAYMENT_SHORT[inv.paymentMethod]}</Badge>
                      </td>
                      <td className="num px-3 py-3 text-right text-xs text-muted">{npr(inv.subtotal - inv.discount)}</td>
                      <td className="num px-3 py-3 text-right text-xs text-muted">{npr(inv.vat)}</td>
                      <td className="num px-3 py-3 text-right text-xs font-semibold text-ink">{npr(inv.total)}</td>
                      <td className="px-3 py-3">
                        {inv.cbmsSynced ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ok"><CheckCircle2 className="size-3.5" /> Synced</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-warn"><AlertTriangle className="size-3.5" /> Pending</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-0.5">
                          <button
                            type="button"
                            onClick={() => openReturn(inv)}
                            disabled={fullyReturned}
                            title={fullyReturned ? 'Fully returned' : 'Return items or issue credit note'}
                            aria-label={`Return or credit note for ${inv.number}`}
                            className="focus-ring inline-flex size-8 items-center justify-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-warn disabled:opacity-30"
                          >
                            <RotateCcw className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setReceipt(inv)}
                            aria-label={`View receipt ${inv.number}`}
                            className="focus-ring inline-flex size-8 items-center justify-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-brand"
                          >
                            <Eye className="size-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {filtered.length > limit && (
            <div className="border-t border-line px-4 py-3 text-center">
              <Button variant="ghost" size="sm" onClick={() => setLimit((n) => n + 12)}>
                Show more invoices ({filtered.length - limit} left)
              </Button>
            </div>
          )}
        </Card>
      )}

      {creditNotes.length > 0 && (
        <Card className="mt-4 overflow-hidden">
          <div className="border-b border-line px-5 py-3.5">
            <h3 className="font-display text-[1.15rem] font-medium text-ink">Credit notes &amp; returns</h3>
            <p className="mt-0.5 text-[11px] text-muted">Reduce taxable sales, output VAT and restock returned items in the window shown.</p>
          </div>
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-2/50 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                  <th className="px-4 py-2.5 font-semibold">Credit note</th>
                  <th className="px-3 py-2.5 font-semibold">Invoice</th>
                  <th className="px-3 py-2.5 font-semibold">Date</th>
                  <th className="px-3 py-2.5 font-semibold">Customer</th>
                  <th className="px-3 py-2.5 font-semibold">Reason</th>
                  <th className="px-3 py-2.5 font-semibold">Restocked</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {creditNotes.map((cn) => (
                  <tr key={cn.id}>
                    <td className="num px-4 py-2.5 font-semibold text-ink">{cn.number}</td>
                    <td className="num px-3 py-2.5 text-muted">{cn.invoiceNumber}</td>
                    <td className="num px-3 py-2.5 text-muted">{formatDate(cn.date, { day: 'numeric', month: 'short' })}</td>
                    <td className="px-3 py-2.5 text-ink-soft">{cn.customerName ?? 'Walk-in'}</td>
                    <td className="px-3 py-2.5 text-muted">{cn.reason ?? 'Customer return'}</td>
                    <td className="px-3 py-2.5"><Badge tone={cn.restock ? 'success' : 'neutral'}>{cn.restock ? 'Yes' : 'No'}</Badge></td>
                    <td className="num px-4 py-2.5 text-right font-semibold text-ink">{npr(cn.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={Boolean(returnInv)}
        onClose={() => setReturnInv(null)}
        title="Return items / credit note"
        subtitle={returnInv ? `Against invoice ${returnInv.number} · ${returnInv.customerName ?? 'Walk-in'}` : ''}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setReturnInv(null)}>Cancel</Button>
            <Button onClick={() => void submitReturn()} disabled={returnSaving || returnPreview.count === 0}>
              {returnSaving ? 'Saving…' : `Record return ${npr(returnPreview.total)}`}
            </Button>
          </>
        }
      >
        {returnInv && (
          <div className="space-y-3.5">
            {returnError && (
              <div role="alert" className="rounded-[10px] border border-danger/25 bg-danger/[0.06] px-3.5 py-2.5 text-xs text-danger">{returnError}</div>
            )}
            <div className="overflow-hidden rounded-xl border border-line">
              {returnInv.lines.map((line) => {
                const already = returnedFor(returnInv.id).byItem.get(line.itemId) ?? 0
                const max = Math.max(0, round2(line.qty - already))
                return (
                  <div key={line.itemId} className="grid grid-cols-[1fr_92px] items-center gap-3 border-b border-line px-3 py-2.5 last:border-0">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-ink">{line.name}</div>
                      <div className="num mt-0.5 text-[10px] text-muted">
                        {npr(line.price)} each · sold {line.qty}{already > 0 ? ` · already returned ${already}` : ''}
                      </div>
                    </div>
                    <Input
                      type="number"
                      min={0}
                      max={max}
                      step="any"
                      disabled={max <= 0}
                      value={returnQty[line.itemId] ?? ''}
                      onChange={(e) => setReturnQty((prev) => ({ ...prev, [line.itemId]: e.target.value }))}
                      aria-label={`Return quantity for ${line.name}`}
                      className="num h-8 text-right text-xs"
                    />
                  </div>
                )
              })}
            </div>
            <Field label="Reason (optional)">
              <Input value={returnReason} onChange={(e) => setReturnReason(e.target.value)} placeholder="e.g. Wrong item, damaged packaging" maxLength={160} />
            </Field>
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-surface-2/60 px-3 py-2.5">
              <input type="checkbox" checked={returnRestock} onChange={(e) => setReturnRestock(e.target.checked)} className="mt-0.5 size-3.5 accent-[var(--brand)]" />
              <span className="text-[11px] leading-relaxed text-muted">
                <span className="font-medium text-ink-soft">Restock returned items.</span> Adds stock (and recipe ingredients) back and reverses their cost. Turn off for damaged or expired goods.
              </span>
            </label>
            <div className="space-y-1 rounded-xl bg-surface-2 px-3.5 py-3 text-xs">
              <div className="flex justify-between text-muted"><span>Taxable value</span><span className="num">{npr(returnPreview.subtotal)}</span></div>
              <div className="flex justify-between text-muted"><span>VAT reversal</span><span className="num">− {npr(returnPreview.vat)}</span></div>
              <div className="flex justify-between border-t border-line pt-1.5 font-semibold text-ink"><span>Credit note total</span><span className="num">{npr(returnPreview.total)}</span></div>
            </div>
          </div>
        )}
      </Modal>

      <ReceiptModal invoice={receipt} onClose={() => setReceipt(null)} />
    </div>
  )
}

/* --------------------------------- VAT tab --------------------------------- */

function VatTab({ period }: { period: Period }) {
  const { state, syncCbmsNow } = useWorkspace()
  if (!state) return null
  const branch = state.currentBranchId
  const vat = vatSummary(state, period, branch)
  const invoices = periodInvoices(state, period, branch)
  const purchases = periodPurchases(state, period, branch)
  const pending = invoices.filter((i) => !i.cbmsSynced)
  const syncedPct = vat.invoiceCount > 0 ? Math.round((vat.syncedCount / vat.invoiceCount) * 100) : 100

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Taxable sales" value={npr(vat.taxableSales)} icon={<TrendingUp className="size-4" />} hint={`${vat.invoiceCount} invoices${vat.returnCount ? ` · ${vat.returnCount} credit note${vat.returnCount === 1 ? '' : 's'}` : ''}`} />
        <StatCard label="Output VAT" value={npr(vat.outputVat)} icon={<ShieldCheck className="size-4" />} hint="13% on taxable sales" />
        <StatCard label="Input VAT" value={npr(vat.inputVat)} icon={<FileText className="size-4" />} hint={`${purchases.length} purchases`} />
        <StatCard label="Net VAT payable" value={npr(vat.netPayable)} icon={<Wallet className="size-4" />} hint={`VAT ${PERIOD_LABELS[period].toLowerCase()}`} tone="brand" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.1fr_1fr]">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-ink">VAT return summary</h2>
              <p className="mt-0.5 text-xs text-muted">Nepal VAT 13% · {PERIOD_LABELS[period]}</p>
            </div>
            <Badge tone="neutral">NPR</Badge>
          </div>
          <div className="mt-5 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-soft">Taxable sales (excl. VAT)</span>
              <span className="num font-medium text-ink">{npr(vat.taxableSales, true)}</span>
            </div>
            <div className="flex justify-between text-muted">
              <span>Output VAT @ {Math.round(state.settings.vatRate * 100)}%</span>
              <span className="num">{npr(vat.outputVat, true)}</span>
            </div>
            <div className="flex justify-between border-t border-line pt-2.5 text-muted">
              <span>Taxable purchases (excl. VAT)</span>
              <span className="num">{npr(vat.taxablePurchases, true)}</span>
            </div>
            <div className="flex justify-between text-muted">
              <span>Input VAT on purchases</span>
              <span className="num">− {npr(vat.inputVat, true)}</span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-brand-soft px-3.5 py-3">
              <span className="font-semibold text-ink">Net VAT payable</span>
              <span className="num font-display text-lg font-semibold text-brand">{npr(vat.netPayable, true)}</span>
            </div>
            <p className="text-[11px] leading-relaxed text-muted">
              Due by the 25th of the following Nepali month for monthly filers. Purchases without a valid VAT bill cannot be claimed as input VAT.
            </p>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-ink">IRD CBMS sync</h2>
                <p className="mt-0.5 text-xs text-muted">Centralized Billing Monitoring System (demo)</p>
              </div>
              <Badge tone={pending.length > 0 ? 'warn' : 'success'}>
                {pending.length > 0 ? `${pending.length} pending` : 'All synced'}
              </Badge>
            </div>
            <div className="mt-4">
              <div className="mb-1.5 flex justify-between text-[11px] text-muted">
                <span>{vat.syncedCount} of {vat.invoiceCount} invoices synced</span>
                <span className="num">{syncedPct}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${syncedPct}%` }} />
              </div>
            </div>
            {pending.length > 0 ? (
              <div className="mt-4 space-y-1.5">
                {pending.slice(0, 5).map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2 text-xs">
                    <span className="num font-medium text-ink">{inv.number}</span>
                    <span className="text-muted">{formatDateTime(inv.date)} · {npr(inv.total)}</span>
                  </div>
                ))}
                {pending.length > 5 && <div className="px-1 text-[10px] text-muted">+ {pending.length - 5} more pending invoices</div>}
              </div>
            ) : (
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-ok/10 px-3 py-3 text-xs font-medium text-ok">
                <CheckCircle2 className="size-4" /> Every invoice in this period is synced with IRD CBMS.
              </div>
            )}
            <Button className="mt-4 w-full" onClick={syncCbmsNow} disabled={pending.length === 0}>
              <RefreshCw className="size-4" /> {pending.length > 0 ? `Sync ${pending.length} invoice${pending.length > 1 ? 's' : ''} to CBMS` : 'Nothing left to sync'}
            </Button>
            <p className="mt-2 text-[10px] leading-relaxed text-muted">
              Demo action marks invoices as synced. Production connects to the IRD CBMS API with your registered PAN/VAT credentials.
            </p>
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-base font-semibold text-ink">Sales register</h2>
            <div className="mt-3 space-y-1.5">
              {invoices.slice(-4).reverse().map((inv) => (
                <div key={inv.id} className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2 text-xs">
                  <div>
                    <div className="num font-medium text-ink">{inv.number}</div>
                    <div className="text-[10px] text-muted">{inv.customerName ?? 'Walk-in'} · {formatDate(inv.date, { day: 'numeric', month: 'short' })}</div>
                  </div>
                  <div className="text-right">
                    <div className="num font-semibold text-ink">{npr(inv.total)}</div>
                    <div className="num text-[10px] text-muted">VAT {npr(inv.vat)}</div>
                  </div>
                </div>
              ))}
              {invoices.length === 0 && <p className="text-xs text-muted">No sales in this period.</p>}
            </div>
          </Card>
        </div>
      </div>
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-ink">Payment mix in period</h2>
          <span className="text-[11px] text-muted">{PERIOD_LABELS[period]}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {paymentMix(invoices).map((m) => (
            <div key={m.method} className="rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-xs">
              <div className="font-medium text-ink">{PAYMENT_SHORT[m.method]}</div>
              <div className="num mt-0.5 text-muted">{npr(m.amount)} · {m.pct}%</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

/* -------------------------------- Expenses -------------------------------- */

function ExpensesTab({ period, onAdd }: { period: Period; onAdd: () => void }) {
  const { state } = useWorkspace()
  if (!state) return null
  const expenses = periodExpenses(state, period, state.currentBranchId).sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  )
  const total = expenses.reduce((s, e) => s + e.amount, 0)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-ink">Expenses &amp; overheads</h2>
          <p className="mt-0.5 text-xs text-muted">{expenses.length} entries · {npr(total)} in {PERIOD_LABELS[period].toLowerCase()}</p>
        </div>
        <Button size="sm" onClick={onAdd}>
          <Plus className="size-3.5" /> Record expense
        </Button>
      </div>
      {expenses.length === 0 ? (
        <EmptyState icon={<FileText className="size-4" />} title="No expenses in this period" description="Record rent, utilities, supplies or salaries to see true net profit." action={<Button size="sm" onClick={onAdd}>Record expense</Button>} />
      ) : (
        <Card className="overflow-hidden">
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-2/50 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                  <th className="px-4 py-2.5 font-semibold">Date</th>
                  <th className="px-3 py-2.5 font-semibold">Category</th>
                  <th className="px-3 py-2.5 font-semibold">Description</th>
                  <th className="px-3 py-2.5 font-semibold">Paid via</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {expenses.map((e) => (
                  <tr key={e.id} className="transition hover:bg-surface-2/40">
                    <td className="num px-4 py-3 text-xs text-muted">{formatDate(e.date, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td className="px-3 py-3"><Badge tone="neutral">{e.category}</Badge></td>
                    <td className="px-3 py-3 text-xs text-ink-soft">{e.description}</td>
                    <td className="px-3 py-3 text-xs capitalize text-muted">{e.paymentMethod}</td>
                    <td className="num px-4 py-3 text-right text-xs font-semibold text-ink">{npr(e.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}

/* -------------------------------- Day book -------------------------------- */

interface DayBookRow {
  id: string
  date: string
  particulars: string
  method: string
  debit: number
  credit: number
}

function DayBookTab({ period }: { period: Period }) {
  const { state } = useWorkspace()
  if (!state) return null
  const branch = state.currentBranchId
  const invoices = periodInvoices(state, period, branch)
  const purchases = periodPurchases(state, period, branch)
  const expenses = periodExpenses(state, period, branch)
  const returns = periodCreditNotes(state, period, branch)
  const { from, to } = periodRange(period)
  const payments = state.payments.filter((p) => {
    const t = new Date(p.date).getTime()
    return t >= from.getTime() && t <= to.getTime()
  })
  const supplierPayments = (state.supplierPayments ?? []).filter((p) => {
    const t = new Date(p.date).getTime()
    return t >= from.getTime() && t <= to.getTime()
  })
  const methodLabel = (m: string) => (m === 'cash' ? 'Cash' : m === 'credit' ? 'Udhaaro' : m === 'fonepay' ? 'FonePay' : m === 'card' ? 'Card' : m === 'esewa' ? 'eSewa' : m === 'khalti' ? 'Khalti' : 'Bank')

  const rows: DayBookRow[] = []
  for (const inv of invoices) {
    const parts = inv.tenders && inv.tenders.length > 0 ? inv.tenders : [{ method: inv.paymentMethod, amount: inv.total }]
    for (const part of parts) {
      if (part.method === 'credit') continue
      rows.push({ id: `${inv.id}-${part.method}`, date: inv.date, particulars: `Sale ${inv.number}${inv.customerName ? ` · ${inv.customerName}` : ''}${parts.length > 1 ? ' (split)' : ''}`, method: methodLabel(part.method), debit: part.amount, credit: 0 })
    }
  }
  for (const cn of returns) {
    const original = state.invoices.find((i) => i.id === cn.invoiceId)
    rows.push({ id: cn.id, date: cn.date, particulars: `Refund credit note ${cn.number} · ${cn.invoiceNumber}`, method: methodLabel(original?.paymentMethod ?? 'cash'), debit: 0, credit: cn.total })
  }
  for (const p of payments) {
    rows.push({ id: p.id, date: p.date, particulars: `Khata payment · ${state.customers.find((c) => c.id === p.customerId)?.name ?? 'Customer'}`, method: methodLabel(p.method), debit: p.amount, credit: 0 })
  }
  for (const p of purchases) {
    if (p.paymentStatus !== 'paid') continue
    rows.push({ id: p.id, date: p.date, particulars: `Supplier bill ${p.number} · ${p.supplierName}`, method: 'Bank / wallet', debit: 0, credit: p.total })
  }
  for (const p of supplierPayments) {
    rows.push({ id: p.id, date: p.date, particulars: `Supplier payment · ${state.suppliers.find((s) => s.id === p.supplierId)?.name ?? 'Supplier'}`, method: methodLabel(p.method), debit: 0, credit: p.amount })
  }
  for (const e of expenses) {
    rows.push({ id: e.id, date: e.date, particulars: `Expense · ${e.description}`, method: methodLabel(e.paymentMethod), debit: 0, credit: e.amount })
  }
  rows.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

  const totalDebit = round2(rows.reduce((s, r) => s + r.debit, 0))
  const totalCredit = round2(rows.reduce((s, r) => s + r.credit, 0))
  const withBalance: (DayBookRow & { balance: number })[] = []
  let balance = 0
  for (const row of rows) {
    balance = round2(balance + row.debit - row.credit)
    withBalance.push({ ...row, balance })
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Money in" value={npr(totalDebit)} icon={<TrendingUp className="size-4" />} hint={`Cash, wallet, bank & khata receipts · ${PERIOD_LABELS[period].toLowerCase()}`} />
        <StatCard label="Money out" value={npr(totalCredit)} icon={<Wallet className="size-4" />} hint="Refunds, supplier bills & expenses" />
        <StatCard label="Net movement" value={npr(round2(totalDebit - totalCredit))} icon={<FileText className="size-4" />} hint="Excludes unpaid udhaaro & credit purchases" tone="brand" />
      </div>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
          <div>
            <h2 className="font-display text-base font-semibold text-ink">Day book</h2>
            <p className="mt-0.5 text-[11px] text-muted">Every cash, wallet and bank movement in {PERIOD_LABELS[period].toLowerCase()}, in date order.</p>
          </div>
          <Badge tone="neutral">{rows.length} entries</Badge>
        </div>
        {withBalance.length === 0 ? (
          <EmptyState icon={<FileText className="size-4" />} title="No cash movements yet" description="Sales, khata receipts, expenses and supplier payments in this period will appear here." />
        ) : (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-2/50 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                  <th className="px-4 py-2.5 font-semibold">Date</th>
                  <th className="px-3 py-2.5 font-semibold">Particulars</th>
                  <th className="px-3 py-2.5 font-semibold">Mode</th>
                  <th className="px-3 py-2.5 text-right font-semibold">In</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Out</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {withBalance.map((r) => (
                  <tr key={r.id} className="transition hover:bg-surface-2/40">
                    <td className="num px-4 py-2.5 text-muted">{formatDate(r.date, { day: 'numeric', month: 'short' })}</td>
                    <td className="px-3 py-2.5 text-ink-soft">{r.particulars}</td>
                    <td className="px-3 py-2.5"><Badge tone="neutral">{r.method}</Badge></td>
                    <td className="num px-3 py-2.5 text-right font-medium text-ok">{r.debit ? npr(r.debit) : '—'}</td>
                    <td className="num px-3 py-2.5 text-right font-medium text-danger">{r.credit ? npr(r.credit) : '—'}</td>
                    <td className={cn('num px-4 py-2.5 text-right font-semibold', r.balance >= 0 ? 'text-ink' : 'text-danger')}>{npr(r.balance)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-line bg-surface-2/50 font-semibold text-ink">
                  <td className="px-4 py-2.5" colSpan={3}>Totals</td>
                  <td className="num px-3 py-2.5 text-right">{npr(totalDebit)}</td>
                  <td className="num px-3 py-2.5 text-right">{npr(totalCredit)}</td>
                  <td className="num px-4 py-2.5 text-right">{npr(round2(totalDebit - totalCredit))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}

/* --------------------------------- Ledger --------------------------------- */

interface JournalLine {
  account: string
  debit: number
  credit: number
}

interface JournalEntry {
  id: string
  date: string
  description: string
  lines: JournalLine[]
}

function LedgerTab({ period }: { period: Period }) {
  const { state } = useWorkspace()
  const [limit, setLimit] = useState(8)
  if (!state) return null
  const branch = state.currentBranchId
  const invoices = periodInvoices(state, period, branch)
  const purchases = periodPurchases(state, period, branch)
  const expenses = periodExpenses(state, period, branch)
  const returns = periodCreditNotes(state, period, branch)
  const { from: periodFrom, to: periodTo } = periodRange(period)
  const inPeriod = (date: string) => {
    const t = new Date(date).getTime()
    return t >= periodFrom.getTime() && t <= periodTo.getTime()
  }
  const khataPayments = (state.payments ?? []).filter((p) => inPeriod(p.date))
  const supplierPayments = (state.supplierPayments ?? []).filter((p) => inPeriod(p.date))

  const entries = (() => {
    const list: JournalEntry[] = []
    for (const inv of invoices) {
      const debitLines: JournalLine[] = []
      if (inv.tenders && inv.tenders.length > 0) {
        const buckets = new Map<string, number>()
        for (const t of inv.tenders) {
          const account = t.method === 'credit' ? 'Accounts receivable (Udhaaro)' : t.method === 'cash' ? 'Cash in hand' : 'Bank & digital wallets'
          buckets.set(account, (buckets.get(account) ?? 0) + t.amount)
        }
        for (const [account, amount] of buckets) debitLines.push({ account, debit: Math.round(amount * 100) / 100, credit: 0 })
      } else {
        const debitAccount =
          inv.paymentMethod === 'credit'
            ? 'Accounts receivable (Udhaaro)'
            : inv.paymentMethod === 'cash'
              ? 'Cash in hand'
              : 'Bank & digital wallets'
        debitLines.push({ account: debitAccount, debit: inv.total, credit: 0 })
      }
      list.push({
        id: inv.id,
        date: inv.date,
        description: `Sale · ${inv.number}`,
        lines: [
          ...debitLines,
          { account: 'Sales revenue', debit: 0, credit: Math.round((inv.subtotal - inv.discount) * 100) / 100 },
          ...(inv.vat > 0 ? [{ account: 'VAT payable (output)', debit: 0, credit: inv.vat }] : []),
        ],
      })
    }
    for (const cn of returns) {
      const original = state.invoices.find((i) => i.id === cn.invoiceId)
      const refundAccount =
        original?.paymentMethod === 'credit'
          ? 'Accounts receivable (Udhaaro)'
          : original?.paymentMethod === 'cash'
            ? 'Cash in hand'
            : 'Bank & digital wallets'
      list.push({
        id: cn.id,
        date: cn.date,
        description: `Credit note · ${cn.number} (${cn.invoiceNumber})`,
        lines: [
          { account: 'Sales returns', debit: cn.subtotal, credit: 0 },
          ...(cn.vat > 0 ? [{ account: 'VAT payable (output)', debit: cn.vat, credit: 0 }] : []),
          { account: refundAccount, debit: 0, credit: cn.total },
        ],
      })
    }
    for (const p of purchases) {
      list.push({
        id: p.id,
        date: p.date,
        description: `Purchase · ${p.number}`,
        lines: [
          { account: 'Purchases / inventory', debit: p.subtotal, credit: 0 },
          ...(p.vat > 0 ? [{ account: 'Input VAT', debit: p.vat, credit: 0 }] : []),
          {
            account: p.paymentStatus === 'credit' ? 'Accounts payable (suppliers)' : 'Bank & digital wallets',
            debit: 0,
            credit: p.total,
          },
        ],
      })
    }
    for (const e of expenses) {
      list.push({
        id: e.id,
        date: e.date,
        description: `Expense · ${e.description}`,
        lines: [
          { account: `Expense · ${e.category}`, debit: e.amount, credit: 0 },
          { account: e.paymentMethod === 'cash' ? 'Cash in hand' : 'Bank & digital wallets', debit: 0, credit: e.amount },
        ],
      })
    }
    for (const p of khataPayments) {
      const customerName = state.customers.find((c) => c.id === p.customerId)?.name ?? 'Customer'
      list.push({
        id: p.id,
        date: p.date,
        description: `Khata receipt · ${customerName}`,
        lines: [
          { account: p.method === 'cash' ? 'Cash in hand' : 'Bank & digital wallets', debit: p.amount, credit: 0 },
          { account: 'Accounts receivable (Udhaaro)', debit: 0, credit: p.amount },
        ],
      })
    }
    for (const p of supplierPayments) {
      const supplierName = state.suppliers.find((s) => s.id === p.supplierId)?.name ?? 'Supplier'
      list.push({
        id: p.id,
        date: p.date,
        description: `Supplier payment · ${supplierName}`,
        lines: [
          { account: 'Accounts payable (suppliers)', debit: p.amount, credit: 0 },
          { account: p.method === 'cash' ? 'Cash in hand' : 'Bank & digital wallets', debit: 0, credit: p.amount },
        ],
      })
    }
    return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  })()

  const balances = new Map<string, { debit: number; credit: number }>()
  for (const entry of entries) {
    for (const line of entry.lines) {
      const cur = balances.get(line.account) ?? { debit: 0, credit: 0 }
      cur.debit += line.debit
      cur.credit += line.credit
      balances.set(line.account, cur)
    }
  }
  const rows = [...balances.entries()]
    .map(([account, v]) => ({ account, debit: Math.round(v.debit * 100) / 100, credit: Math.round(v.credit * 100) / 100, net: Math.round((v.debit - v.credit) * 100) / 100 }))
    .sort((a, b) => Math.abs(b.net) - Math.abs(a.net))
  const totalDebit = Math.round(entries.reduce((s, e) => s + e.lines.reduce((x, l) => x + l.debit, 0), 0) * 100) / 100
  const totalCredit = Math.round(entries.reduce((s, e) => s + e.lines.reduce((x, l) => x + l.credit, 0), 0) * 100) / 100

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
            <div>
              <h2 className="font-display text-sm font-semibold text-ink">Trial balance</h2>
              <p className="mt-0.5 text-[11px] text-muted">Derived from every sale, purchase and expense</p>
            </div>
            <Badge tone={Math.abs(totalDebit - totalCredit) < 0.01 ? 'success' : 'danger'}>
              {Math.abs(totalDebit - totalCredit) < 0.01 ? 'Balanced' : 'Check'}
            </Badge>
          </div>
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[460px] text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-2/50 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                  <th className="px-4 py-2 font-semibold">Account</th>
                  <th className="px-3 py-2 text-right font-semibold">Debit</th>
                  <th className="px-3 py-2 text-right font-semibold">Credit</th>
                  <th className="px-4 py-2 text-right font-semibold">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.account}>
                    <td className="px-4 py-2.5 font-medium text-ink-soft">{r.account}</td>
                    <td className="num px-3 py-2.5 text-right text-muted">{r.debit ? npr(r.debit) : '—'}</td>
                    <td className="num px-3 py-2.5 text-right text-muted">{r.credit ? npr(r.credit) : '—'}</td>
                    <td className={cn('num px-4 py-2.5 text-right font-semibold', r.net >= 0 ? 'text-ink' : 'text-muted')}>{npr(Math.abs(r.net))} {r.net >= 0 ? 'Dr' : 'Cr'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-line bg-surface-2/50 text-xs font-semibold text-ink">
                  <td className="px-4 py-2.5">Total</td>
                  <td className="num px-3 py-2.5 text-right">{npr(totalDebit)}</td>
                  <td className="num px-3 py-2.5 text-right">{npr(totalCredit)}</td>
                  <td className="px-4 py-2.5" />
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-semibold text-ink">How double-entry works here</h2>
              <p className="mt-0.5 text-[11px] text-muted">Every transaction creates balanced debit &amp; credit lines</p>
            </div>
          </div>
          <div className="mt-4 grid gap-2.5 text-xs">
            {[
              ['Sale', 'Cash / Bank / Udhaaro Dr', 'Sales Cr + VAT payable Cr'],
              ['Purchase', 'Purchases Dr + Input VAT Dr', 'Cash / Bank / Supplier payable Cr'],
              ['Expense', 'Expense category Dr', 'Cash / Bank Cr'],
              ['Credit note', 'Sales returns Dr + VAT payable Dr', 'Cash / Bank / Udhaaro Cr'],
              ['Khata receipt', 'Cash / Bank Dr', 'Accounts receivable Cr'],
              ['Supplier payment', 'Accounts payable Dr', 'Cash / Bank Cr'],
            ].map(([type, debit, credit]) => (
              <div key={type} className="rounded-xl border border-line bg-surface-2/50 p-3">
                <div className="font-semibold text-ink">{type}</div>
                <div className="mt-1 text-muted"><span className="font-medium text-ink-soft">Dr</span> {debit}</div>
                <div className="text-muted"><span className="font-medium text-ink-soft">Cr</span> {credit}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-ink">Journal entries</h2>
          <span className="text-[11px] text-muted">{entries.length} entries in {PERIOD_LABELS[period].toLowerCase()}</span>
        </div>
        {entries.length === 0 ? (
          <EmptyState icon={<FileText className="size-4" />} title="No journal entries" description="Sales, purchases and expenses in this period will appear here." />
        ) : (
          <div className="space-y-2.5">
            {entries.slice(0, limit).map((entry) => (
              <Card key={entry.id} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-ink">{entry.description}</div>
                    <div className="num mt-0.5 text-[10px] text-muted">{formatDateTime(entry.date)}</div>
                  </div>
                  <Badge tone="neutral">{entry.lines.length} lines</Badge>
                </div>
                <div className="mt-2.5 overflow-hidden rounded-xl border border-line">
                  {entry.lines.map((l, i) => (
                    <div key={`${l.account}-${i}`} className={cn('grid grid-cols-[1fr_90px_90px] items-center gap-2 px-3 py-1.5 text-[11px]', i % 2 === 0 ? 'bg-surface-2/40' : '')}>
                      <span className="truncate text-ink-soft">{l.account}</span>
                      <span className="num text-right text-muted">{l.debit ? npr(l.debit) : '—'}</span>
                      <span className="num text-right text-muted">{l.credit ? npr(l.credit) : '—'}</span>
                    </div>
                  ))}
                </div>
              </Card>
            ))}
            {entries.length > limit && (
              <div className="text-center">
                <Button variant="ghost" size="sm" onClick={() => setLimit((n) => n + 8)}>
                  Show more entries ({entries.length - limit} left)
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
