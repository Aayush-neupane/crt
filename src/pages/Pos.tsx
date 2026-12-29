import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Banknote,
  Check,
  Clock,
  CreditCard,
  HandCoins,
  Loader2,
  Minus,
  PauseCircle,
  Plus,
  QrCode,
  Search,
  Smartphone,
  Trash2,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react'
import { QrCode as QrGraphic } from '../components/QrCode'
import { ReceiptModal } from '../components/Receipt'
import { Badge, Button, Card, EmptyState, Modal, PageHeader, Select } from '../components/ui'
import { calcTotals, round2 } from '../lib/calc'
import type { CartLine } from '../lib/calc'
import { cn, npr, PAYMENT_SHORT } from '../lib/format'
import { translate } from '../lib/i18n'
import type { PaymentIntent } from '../lib/api'
import { useWorkspace } from '../lib/store'
import type { HeldOrder, Invoice, PaymentMethod } from '../lib/types'
import { PAYMENT_OPTIONS } from '../lib/verticals'

const DIGITAL_METHODS: PaymentMethod[] = ['fonepay', 'esewa', 'khalti', 'card']

const METHOD_ICONS: Record<PaymentMethod, typeof Banknote> = {
  cash: Banknote,
  fonepay: QrCode,
  esewa: Wallet,
  khalti: Smartphone,
  card: CreditCard,
  credit: HandCoins,
}

export default function PosPage() {
  const { state, vertical, sale, createPaymentIntent, simulatePaymentIntent, holdOrder, dropHeldOrder, toast, setBranch, pendingCount } = useWorkspace()
  const [searchParams] = useSearchParams()

  const paramTable = searchParams.get('table')
  const validParamTable = state?.tables.some((tb) => tb.id === paramTable) ? paramTable! : ''
  const defaultOrderType = validParamTable ? 'Dine-in' : (vertical?.posOrderTypes[0] ?? '')
  const enabledMethods = PAYMENT_OPTIONS.filter((m) => state?.settings.paymentMethods[m.id])
  const firstMethod = enabledMethods[0]?.id ?? 'cash'

  const [lines, setLines] = useState<CartLine[]>([])
  const [category, setCategory] = useState('All')
  const [query, setQuery] = useState('')
  const [orderType, setOrderType] = useState(defaultOrderType)
  const [tableId, setTableId] = useState(validParamTable)
  const [customerId, setCustomerId] = useState('')
  const [note, setNote] = useState('')
  const [discount, setDiscount] = useState('')
  const [discountType, setDiscountType] = useState<'percent' | 'amount'>('percent')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(firstMethod)
  const [splitMode, setSplitMode] = useState(false)
  const [splitAmounts, setSplitAmounts] = useState<Record<string, string>>({})
  const [qrOpen, setQrOpen] = useState(false)
  const [intent, setIntent] = useState<PaymentIntent | null>(null)
  const [processing, setProcessing] = useState(false)
  const [paying, setPaying] = useState(false)
  const [receipt, setReceipt] = useState<Invoice | null>(null)

  useEffect(() => {
    if (state && !state.settings.paymentMethods[paymentMethod]) setPaymentMethod(firstMethod)
  }, [state, paymentMethod, firstMethod])

  const activeItems = useMemo(() => (state?.items ?? []).filter((i) => i.active), [state?.items])
  const categories = useMemo(() => ['All', ...Array.from(new Set(activeItems.map((i) => i.category)))], [activeItems])
  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase()
    return activeItems.filter((i) => {
      if (category !== 'All' && i.category !== category) return false
      if (!q) return true
      return (
        i.name.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q) ||
        (i.sku ?? '').toLowerCase().includes(q) ||
        (i.barcode ?? '').toLowerCase().includes(q)
      )
    })
  }, [activeItems, category, query])

  const inCartQty = useMemo(() => {
    const map = new Map<string, number>()
    for (const l of lines) map.set(l.itemId, (map.get(l.itemId) ?? 0) + l.qty)
    return map
  }, [lines])

  if (!state || !vertical) return null

  const lang = state.settings.lang
  const t = (key: string) => translate(lang, key)

  const customer = state.customers.find((c) => c.id === customerId)
  const branchId = state.currentBranchId === 'all' ? state.branches[0].id : state.currentBranchId
  const billingBranch = state.branches.find((b) => b.id === branchId)
  const discountValue = Math.max(0, Number(discount) || 0)
  const totals = calcTotals(lines, state.settings.vatRate, discountValue, discountType)
  const owner = state.staff[0]?.name
  const splitTenders = enabledMethods
    .map((m) => ({ method: m.id, amount: Math.round((Number(splitAmounts[m.id]) || 0) * 100) / 100 }))
    .filter((t) => t.amount > 0)
  const splitTotal = Math.round(splitTenders.reduce((sum, t) => sum + t.amount, 0) * 100) / 100
  const splitMatch = Math.abs(splitTotal - totals.total) <= 0.01
  const splitCredit = splitMode ? Math.max(0, Number(splitAmounts.credit) || 0) : 0
  const splitFonepay = splitMode ? Math.max(0, Number(splitAmounts.fonepay) || 0) : 0
  const qrAmount = splitMode ? splitFonepay : totals.total
  const creditAmount = splitMode ? splitCredit : paymentMethod === 'credit' ? totals.total : 0

  const toggleSplit = () => {
    if (state.offline) return
    setSplitMode((prev) => {
      const next = !prev
      if (next) {
        setSplitAmounts({ [paymentMethod]: totals.total.toFixed(2) })
      }
      return next
    })
  }

  const fillRemainingInCash = () => {
    const others = enabledMethods
      .filter((m) => m.id !== 'cash')
      .reduce((sum, m) => sum + (Math.round((Number(splitAmounts[m.id]) || 0) * 100) / 100), 0)
    const remaining = Math.max(0, Math.round((totals.total - others) * 100) / 100)
    setSplitAmounts((prev) => ({ ...prev, cash: remaining.toFixed(2) }))
  }

  const addItem = (itemId: string) => {
    const item = state.items.find((i) => i.id === itemId)
    if (!item) return
    if (item.trackStock && (item.stock ?? 0) <= 0) {
      toast(`${item.name} is out of stock.`, 'error')
      return
    }
    setLines((prev) => {
      const existing = prev.find((l) => l.itemId === itemId)
      if (existing) return prev.map((l) => (l.itemId === itemId ? { ...l, qty: l.qty + 1 } : l))
      return [...prev, { itemId: item.id, name: item.name, qty: 1, price: item.price, cost: item.cost, station: item.station }]
    })
  }

  const setQty = (itemId: string, qty: number) => {
    setLines((prev) => (qty <= 0 ? prev.filter((l) => l.itemId !== itemId) : prev.map((l) => (l.itemId === itemId ? { ...l, qty } : l))))
  }

  const resetCart = () => {
    setLines([])
    setDiscount('')
    setDiscountType('percent')
    setNote('')
    setCustomerId('')
    setPaymentMethod(firstMethod)
    setSplitMode(false)
    setSplitAmounts({})
    setTableId('')
    setOrderType(vertical.posOrderTypes[0])
  }

  const completeSale = async (paymentRef?: string) => {
    if (processing) return
    setProcessing(true)
    const tenders = splitMode
      ? splitTenders.map((t) => ({ ...t, ref: t.method === 'fonepay' ? paymentRef : undefined }))
      : undefined
    const invoice = await sale({
      lines,
      discount: discountValue,
      discountType,
      paymentMethod: splitMode && splitTenders.length > 0 ? splitTenders[0].method : paymentMethod,
      tenders,
      customerId: customerId || undefined,
      orderType,
      tableId: vertical.modules.tables && orderType === 'Dine-in' && tableId ? tableId : undefined,
      note: note.trim() || undefined,
      staffName: owner,
      branchId,
      paymentRef: splitMode ? undefined : paymentRef,
    })
    setProcessing(false)
    if (!invoice) return
    setQrOpen(false)
    setIntent(null)
    setReceipt(invoice)
    resetCart()
  }

  const startCheckout = async () => {
    if (lines.length === 0 || processing) return
    if (splitMode) {
      if (state.offline) {
        toast('Split payments need a connection. Use a single method offline.', 'error')
        return
      }
      if (splitTenders.length === 0 || !splitMatch) {
        toast(`Payment amounts must add up to ${npr(totals.total, true)}.`, 'error')
        return
      }
      if (splitCredit > 0 && !customerId) {
        toast('Choose a customer to put part of this bill on udhaaro.', 'error')
        return
      }
      if (splitFonepay > 0) {
        setProcessing(true)
        const created = await createPaymentIntent(qrAmount, 'fonepay', branchId)
        setProcessing(false)
        if (created) {
          setIntent(created)
          setQrOpen(true)
        }
        return
      }
      await completeSale()
      return
    }
    if (paymentMethod === 'credit' && !customerId) {
      toast('Choose a customer to record an udhaaro sale.', 'error')
      return
    }
    if (state.offline && DIGITAL_METHODS.includes(paymentMethod)) {
      toast('Digital payments need a connection. Use cash or credit while offline.', 'error')
      return
    }
    if (paymentMethod === 'fonepay') {
      setProcessing(true)
      const created = await createPaymentIntent(totals.total, 'fonepay', branchId)
      setProcessing(false)
      if (created) {
        setIntent(created)
        setQrOpen(true)
      }
      return
    }
    await completeSale()
  }

  const payQr = async () => {
    if (!intent || paying) return
    setPaying(true)
    const settled = await simulatePaymentIntent(intent.id)
    setPaying(false)
    if (!settled) return
    await completeSale(intent.id)
  }

  const holdCurrent = async () => {
    if (lines.length === 0) return
    const ok = await holdOrder({
      lines,
      discount: discountValue,
      discountType,
      orderType,
      tableId: tableId || undefined,
      customerId: customerId || undefined,
      customerName: customer?.name,
      note: note.trim() || undefined,
    })
    if (ok) resetCart()
  }

  const restoreHeld = async (held: HeldOrder) => {
    setLines(held.lines)
    setDiscount(held.discount ? String(held.discount) : '')
    setDiscountType(held.discountType)
    setOrderType(held.orderType ?? vertical.posOrderTypes[0])
    setTableId(held.tableId ?? '')
    setCustomerId(held.customerId ?? '')
    setNote(held.note ?? '')
    setPaymentMethod(firstMethod)
    const ok = await dropHeldOrder(held.id)
    if (ok) toast('Held order restored.', 'info')
  }

  const activeMethod = METHOD_ICONS[paymentMethod]
  const ActiveMethodIcon = activeMethod

  return (
    <div className="pb-16 xl:pb-0">
      <PageHeader
        eyebrow={`${vertical.name} · ${billingBranch?.name ?? ''}`}
        title={t('pos.title')}
        subtitle={`${t('pos.sub')} · ${vertical.catalogLabel}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-2.5 py-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">Billing branch</span>
              <select
                value={branchId}
                onChange={(e) => setBranch(e.target.value)}
                className="bg-transparent text-xs font-medium text-ink outline-none"
                aria-label="Billing branch"
              >
                {state.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            {state.offline && (
              <Badge tone="warn">
                <WifiOff className="size-3" /> Offline queue: {pendingCount}
              </Badge>
            )}
          </div>
        }
      />

      {state.heldOrders.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted">Held orders</span>
          {state.heldOrders.map((h) => {
            const ht = calcTotals(h.lines, state.settings.vatRate, h.discount, h.discountType)
            return (
              <div key={h.id} className="flex items-center gap-1 rounded-xl border border-line bg-surface py-1 pl-2.5 pr-1 text-xs">
                <button type="button" onClick={() => void restoreHeld(h)} className="focus-ring flex items-center gap-1.5 rounded-lg py-1 text-left">
                  <PauseCircle className="size-3.5 text-warn" />
                  <span className="font-medium text-ink">
                    {h.tableId ? h.tableId.replace('t-', 'Table ') : h.orderType ?? 'Order'}
                  </span>
                  <span className="text-muted">· {h.lines.length} items · {npr(ht.total)}</span>
                </button>
                <button
                  type="button"
                  aria-label="Delete held order"
                  onClick={() => void dropHeldOrder(h.id)}
                  className="focus-ring grid size-6 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-danger"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            )
          })}
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
        {/* Catalogue */}
        <div className="min-w-0">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return
                  const needle = query.trim().toLowerCase()
                  const match = activeItems.find((i) => (i.barcode ?? '').toLowerCase() === needle || (i.sku ?? '').toLowerCase() === needle)
                  if (match) {
                    addItem(match.id)
                    setQuery('')
                  }
                }}
                placeholder={`Search ${vertical.catalogLabel.toLowerCase()}, SKU or scan barcode…`}
                className="h-10 w-full rounded-xl border border-line bg-surface pl-9 pr-3 text-sm text-ink outline-none transition placeholder:text-muted/65 focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={cn(
                    'focus-ring shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition',
                    category === cat ? 'border-brand bg-brand text-white dark:text-[#0a0c11]' : 'border-line bg-surface text-ink-soft hover:border-line-strong',
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {visibleItems.length === 0 ? (
            <div className="mt-4">
              <EmptyState icon={<Search className="size-4" />} title="No items found" description="Try another search or category." />
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 2xl:grid-cols-4">
              {visibleItems.map((item) => {
                const qty = inCartQty.get(item.id) ?? 0
                const out = Boolean(item.trackStock && (item.stock ?? 0) <= 0)
                const low = Boolean(item.trackStock && !out && (item.stock ?? 0) <= (item.reorderLevel ?? 0))
                const nearExpiry = item.expiryDate ? (new Date(item.expiryDate).getTime() - Date.now()) / 86400000 <= 60 : false
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={out}
                    onClick={() => addItem(item.id)}
                    className={cn(
                      'focus-ring group relative flex min-h-[116px] flex-col rounded-2xl border bg-surface p-3 text-left transition',
                      qty > 0 ? 'border-brand/55 ring-1 ring-brand/20' : 'border-line hover:border-brand/40 hover:shadow-sm',
                      out ? 'cursor-not-allowed opacity-50' : 'active:scale-[0.99]',
                    )}
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted">{item.category}</span>
                      <span className="flex items-center gap-1">
                        {item.prescriptionRequired && <span className="rounded bg-brand-soft px-1.5 py-0.5 text-[9px] font-bold text-brand">Rx</span>}
                        {nearExpiry && <span className="rounded bg-warn/10 px-1.5 py-0.5 text-[9px] font-semibold text-warn">Exp soon</span>}
                        {low && <span className="rounded bg-warn/10 px-1.5 py-0.5 text-[9px] font-semibold text-warn">Low</span>}
                      </span>
                    </div>
                    <div className="mt-1.5 line-clamp-2 text-[13px] font-semibold leading-snug text-ink">{item.name}</div>
                    <div className="mt-auto flex items-end justify-between gap-2 pt-2">
                      <div>
                        <div className="num font-display text-sm font-semibold text-ink">{npr(item.price)}</div>
                        <div className="text-[10px] text-muted">
                          {out ? 'Out of stock' : item.durationMin ? `${item.durationMin} min` : item.trackStock ? `${item.stock} ${item.unit ?? 'left'}` : item.station ?? 'Service'}
                        </div>
                      </div>
                      <span
                        className={cn(
                          'grid size-7 shrink-0 place-items-center rounded-full transition',
                          qty > 0 ? 'bg-lime text-lime-ink' : 'bg-brand-soft text-brand group-hover:bg-brand group-hover:text-white dark:group-hover:text-[#0a0c11]',
                        )}
                      >
                        {qty > 0 ? <span className="num text-[11px] font-bold">{qty}</span> : <Plus className="size-3.5" />}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Order panel */}
        <Card id="pos-order" className="flex scroll-mt-20 flex-col overflow-hidden xl:sticky xl:top-[84px] xl:max-h-[calc(100vh-104px)]">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3.5">
            <div>
              <div className="font-display text-sm font-semibold text-ink">{vertical.posTitle}</div>
              <div className="text-[11px] text-muted">
                {lines.length} line{lines.length === 1 ? '' : 's'} · {lines.reduce((s, l) => s + l.qty, 0)} item
                {lines.reduce((s, l) => s + l.qty, 0) === 1 ? '' : 's'}
              </div>
            </div>
            {lines.length > 0 && (
              <button
                type="button"
                onClick={resetCart}
                className="focus-ring inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-muted transition hover:bg-surface-2 hover:text-danger"
              >
                <Trash2 className="size-3.5" /> Clear
              </button>
            )}
          </div>

          <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 py-3.5">
            <div className="flex flex-wrap gap-1.5">
              {vertical.posOrderTypes.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setOrderType(type)}
                  className={cn(
                    'focus-ring rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition',
                    orderType === type ? 'border-brand bg-brand-soft text-brand' : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink',
                  )}
                >
                  {type}
                </button>
              ))}
            </div>

            {vertical.modules.tables && orderType === 'Dine-in' && (
              <div className="mt-2.5 grid grid-cols-[72px_1fr] items-center gap-2">
                <span className="text-[11px] font-medium text-muted">Table</span>
                <Select value={tableId} onChange={(e) => setTableId(e.target.value)} className="h-9 text-xs" aria-label="Table">
                  <option value="">Takeaway / no table</option>
                  {state.tables.map((tb) => (
                    <option key={tb.id} value={tb.id}>
                      {tb.name} · {tb.seats} seats · {tb.status}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <div className="mt-2.5 grid grid-cols-[72px_1fr] items-center gap-2">
              <span className="text-[11px] font-medium text-muted">{vertical.customerLabel}</span>
              <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="h-9 text-xs" aria-label="Customer">
                <option value="">Walk-in</option>
                {state.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.phone}
                  </option>
                ))}
              </Select>
            </div>
            {customer && (
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 pl-[80px] text-[10px] text-muted">
                <span className="num">{customer.points} points</span>
                {customer.creditBalance > 0 && (
                  <span className="num text-warn">Udhaaro {npr(customer.creditBalance)} / {npr(customer.creditLimit)}</span>
                )}
              </div>
            )}

            <div className="mt-3.5 border-t border-line pt-3">
              {lines.length === 0 ? (
                <EmptyState
                  icon={<Plus className="size-4" />}
                  title="No items yet"
                  description={`Tap a ${vertical.catalogLabel.toLowerCase()} item on the left to start building this order.`}
                />
              ) : (
                <div className="space-y-1.5">
                  {lines.map((line) => (
                    <div key={line.itemId} className="rounded-xl border border-line bg-surface-2/60 px-2.5 py-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-ink">{line.name}</div>
                          <div className="num mt-0.5 text-[10px] text-muted">{npr(line.price)} each</div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${line.name}`}
                          onClick={() => setQty(line.itemId, 0)}
                          className="focus-ring grid size-6 shrink-0 place-items-center rounded-md text-muted hover:bg-surface hover:text-danger"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between">
                        <div className="flex items-center gap-1 rounded-lg border border-line bg-surface p-0.5">
                          <button
                            type="button"
                            aria-label={`Decrease ${line.name}`}
                            onClick={() => setQty(line.itemId, line.qty - 1)}
                            className="focus-ring grid size-6 place-items-center rounded-md text-ink-soft hover:bg-surface-2"
                          >
                            <Minus className="size-3" />
                          </button>
                          <span className="num w-7 text-center text-xs font-semibold text-ink">{line.qty}</span>
                          <button
                            type="button"
                            aria-label={`Increase ${line.name}`}
                            onClick={() => setQty(line.itemId, line.qty + 1)}
                            className="focus-ring grid size-6 place-items-center rounded-md text-ink-soft hover:bg-surface-2"
                          >
                            <Plus className="size-3" />
                          </button>
                        </div>
                        <span className="num text-xs font-semibold text-ink">{npr(round2(line.qty * line.price), true)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {lines.length > 0 && (
              <>
                <div className="mt-3 grid grid-cols-[72px_1fr] items-center gap-2">
                  <span className="text-[11px] font-medium text-muted">Note</span>
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Kitchen / delivery note (optional)"
                    className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink outline-none placeholder:text-muted/60 focus:border-brand"
                  />
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-muted">Discount</span>
                  <div className="flex items-center gap-1.5">
                    <div className="inline-flex rounded-lg border border-line bg-surface p-0.5 text-[10px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setDiscountType('percent')}
                        className={cn('rounded-md px-2 py-1 transition', discountType === 'percent' ? 'bg-brand text-white dark:text-[#0a0c11]' : 'text-muted')}
                      >
                        %
                      </button>
                      <button
                        type="button"
                        onClick={() => setDiscountType('amount')}
                        className={cn('rounded-md px-2 py-1 transition', discountType === 'amount' ? 'bg-brand text-white dark:text-[#0a0c11]' : 'text-muted')}
                      >
                        NPR
                      </button>
                    </div>
                    <input
                      type="number"
                      min={0}
                      value={discount}
                      onChange={(e) => setDiscount(e.target.value)}
                      placeholder="0"
                      className="num h-8 w-20 rounded-lg border border-line bg-surface px-2 text-right text-xs text-ink outline-none focus:border-brand"
                      aria-label="Discount value"
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="border-t border-line bg-surface-2/50 px-4 py-3.5">
            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-muted">
                <span>Subtotal</span>
                <span className="num text-ink-soft">{npr(totals.subtotal, true)}</span>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-muted">
                  <span>Discount</span>
                  <span className="num">− {npr(totals.discount, true)}</span>
                </div>
              )}
              <div className="flex justify-between text-muted">
                <span>VAT {Math.round(state.settings.vatRate * 100)}%</span>
                <span className="num text-ink-soft">{npr(totals.vat, true)}</span>
              </div>
              <div className="flex items-baseline justify-between border-t border-line pt-2 font-semibold text-ink">
                <span className="text-sm">Total</span>
                <span className="num font-display text-xl font-semibold tracking-tight">{npr(totals.total, true)}</span>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">{splitMode ? 'Split payment' : 'Payment method'}</span>
              <button
                type="button"
                onClick={toggleSplit}
                disabled={state.offline}
                aria-pressed={splitMode}
                title={state.offline ? 'Split payments need a connection' : 'Split this bill across two or more methods'}
                className={cn(
                  'focus-ring rounded-md px-1.5 py-0.5 text-[10px] font-semibold transition disabled:opacity-40',
                  splitMode ? 'bg-brand text-white dark:text-[#0a0c11]' : 'text-brand hover:bg-brand-soft',
                )}
              >
                {splitMode ? 'Use single method' : 'Split payment'}
              </button>
            </div>
            {splitMode ? (
              <div className="mt-2 space-y-1.5">
                {enabledMethods.map((m) => {
                  const Icon = METHOD_ICONS[m.id]
                  const value = splitAmounts[m.id] ?? ''
                  return (
                    <div key={m.id} className="grid grid-cols-[1fr_104px] items-center gap-2">
                      <label htmlFor={`split-${m.id}`} className="flex items-center gap-1.5 text-[11px] text-ink-soft">
                        <Icon className="size-3.5 shrink-0 text-muted" /> {m.label}
                      </label>
                      <input
                        id={`split-${m.id}`}
                        type="number"
                        min={0}
                        step="any"
                        inputMode="decimal"
                        value={value}
                        onChange={(e) => setSplitAmounts((prev) => ({ ...prev, [m.id]: e.target.value }))}
                        placeholder="0"
                        className="num h-8 w-full rounded-lg border border-line bg-surface px-2 text-right text-xs text-ink outline-none placeholder:text-muted/50 focus:border-brand"
                      />
                    </div>
                  )
                })}
                <div className="flex items-center justify-between gap-2 pt-1 text-[10px]">
                  {splitMatch ? (
                    <span className="inline-flex items-center gap-1 font-medium text-ok">
                      <Check className="size-3" /> Matched {npr(totals.total, true)}
                    </span>
                  ) : (
                    <span className={cn('num font-medium', splitTotal > totals.total ? 'text-danger' : 'text-warn')}>
                      {splitTotal > totals.total ? 'Over by' : 'Remaining'} {npr(Math.abs(totals.total - splitTotal), true)}
                    </span>
                  )}
                  <button type="button" onClick={fillRemainingInCash} className="focus-ring rounded font-medium text-brand hover:underline">
                    Fill remaining in cash
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {enabledMethods.map((m) => {
                  const Icon = METHOD_ICONS[m.id]
                  const active = paymentMethod === m.id
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      title={m.hint}
                      className={cn(
                        'focus-ring flex flex-col items-center gap-1 rounded-xl border px-1.5 py-2 text-[10px] font-medium transition',
                        active
                          ? 'border-brand bg-brand-soft text-brand ring-1 ring-brand/15'
                          : 'border-line bg-surface text-ink-soft hover:border-line-strong hover:bg-surface-2',
                      )}
                    >
                      <Icon className="size-3.5" />
                      {PAYMENT_SHORT[m.id]}
                    </button>
                  )
                })}
              </div>
            )}
            {creditAmount > 0 && (
              <p className={cn('mt-2 text-[10px] leading-snug', customerId ? 'text-muted' : 'text-warn')}>
                {customer
                  ? `Adds ${npr(creditAmount)} to ${customer.name}'s khata · ${npr(Math.max(0, customer.creditLimit - customer.creditBalance))} credit available.`
                  : 'Choose a customer above to record this sale on udhaaro.'}
              </p>
            )}
            {(splitMode ? splitFonepay > 0 : paymentMethod === 'fonepay') && (
              <p className="mt-2 text-[10px] leading-snug text-muted">A dynamic QR for {npr(qrAmount)} opens at checkout, scannable by eSewa, Khalti or bank apps.</p>
            )}
            {!splitMode && state.offline && DIGITAL_METHODS.includes(paymentMethod) && (
              <p className="mt-2 rounded-lg bg-warn/10 px-2.5 py-2 text-[10px] leading-snug text-warn">
                {PAYMENT_SHORT[paymentMethod]} needs a connection. Use cash or credit while offline: it will queue and sync automatically.
              </p>
            )}
            {splitMode && splitTenders.length > 0 && (
              <p className="mt-2 text-[10px] leading-snug text-muted">
                {splitTenders.map((t) => `${PAYMENT_SHORT[t.method]} ${npr(t.amount)}`).join(' + ')}
              </p>
            )}

            <div className="mt-3 grid grid-cols-[auto_1fr] gap-2">
              <Button variant="secondary" onClick={() => void holdCurrent()} disabled={lines.length === 0 || processing} title="Park this order">
                <PauseCircle className="size-4" /> Hold
              </Button>
              <Button
                onClick={() => void startCheckout()}
                disabled={
                  lines.length === 0 ||
                  processing ||
                  (splitMode
                    ? !splitMatch || (splitCredit > 0 && !customerId)
                    : (paymentMethod === 'credit' && !customerId) || (state.offline && DIGITAL_METHODS.includes(paymentMethod)))
                }
                className="justify-between"
              >
                <span className="flex items-center gap-1.5">
                  {processing ? <Loader2 className="size-4 animate-spin" /> : <ActiveMethodIcon className="size-4" />}
                  {splitMode ? (splitFonepay > 0 ? 'Show QR' : 'Charge') : paymentMethod === 'fonepay' ? 'Show QR' : 'Charge'}
                </span>
                <span className="num font-semibold">{npr(totals.total, true)}</span>
              </Button>
            </div>
            {state.offline && !splitMode && !DIGITAL_METHODS.includes(paymentMethod) && (
              <p className="mt-2 flex items-center gap-1.5 text-[10px] font-medium text-warn">
                <WifiOff className="size-3" /> Offline: this sale saves locally and syncs when you go online.
              </p>
            )}
          </div>
        </Card>
      </div>

      {state.heldOrders.length === 0 && lines.length === 0 && (
        <p className="mt-4 flex items-center gap-1.5 text-[11px] text-muted">
          <Clock className="size-3.5" /> Tip: use Hold for tables that are still ordering, or press ⌘K to jump anywhere.
          <Link to="/app/operations" className="ml-1 font-medium text-brand hover:underline">
            Open {vertical.operationsLabel.toLowerCase()} →
          </Link>
        </p>
      )}

      {/* FonePay QR modal */}
      <Modal
        open={qrOpen}
        onClose={() => {
          setQrOpen(false)
          setIntent(null)
        }}
        title="FonePay · Dynamic QR"
        subtitle="Scan with eSewa, Khalti or any bank app"
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setQrOpen(false)
                setIntent(null)
              }}
            >
              Cancel
            </Button>
            <Button onClick={() => void payQr()} disabled={!intent || paying || processing}>
              {paying || processing ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
              Mark as paid &amp; complete
            </Button>
          </>
        }
      >
        <div className="flex flex-col items-center text-center">
          <div className="rounded-[14px] border border-line bg-white p-3">
            <QrGraphic
              value={intent?.qr ?? `KHATALAYA|FONEPAY|${state.org.name}|${qrAmount.toFixed(2)}|${intent?.reference ?? ''}`}
              size={196}
            />
          </div>
          <div className="mt-4 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">Amount payable</div>
          <div className="num mt-1 font-sans text-2xl font-semibold tracking-tight text-ink">{npr(qrAmount, true)}</div>
          {splitMode && <div className="mt-0.5 text-[10px] text-muted">Part of a {npr(totals.total, true)} split bill</div>}
          <div className="mt-1 text-[11px] text-muted">
            {state.org.name} · {billingBranch?.name}
            {customer ? ` · ${customer.name}` : ''}
          </div>
          {intent && (
            <div className="mt-2 font-mono text-[10px] text-muted">
              Ref {intent.reference} · intent {intent.status}
            </div>
          )}
          <div className="mt-3 rounded-[10px] bg-surface-2 px-3 py-2 text-[10px] leading-relaxed text-muted">
            Demo mode settles this payment intent instantly. In production, simulation is disabled and the bill closes when the provider webhook confirms the exact amount.
          </div>
        </div>
      </Modal>

      <ReceiptModal invoice={receipt} onClose={() => setReceipt(null)} />

      {lines.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur-xl xl:hidden">
          <Button
            className="w-full justify-between"
            onClick={() => document.getElementById('pos-order')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          >
            <span>
              View order · {lines.reduce((s, l) => s + l.qty, 0)} item
              {lines.reduce((s, l) => s + l.qty, 0) === 1 ? '' : 's'}
            </span>
            <span className="num">{npr(totals.total, true)}</span>
          </Button>
        </div>
      )}
    </div>
  )
}
