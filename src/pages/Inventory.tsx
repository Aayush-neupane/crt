import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  History,
  Package,
  Plus,
  Search,
  Truck,
} from 'lucide-react'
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
  Select,
  StatCard,
  Toggle,
} from '../components/ui'
import { cn, formatDateTime, formatDate, npr, nprCompact } from '../lib/format'
import { translate } from '../lib/i18n'
import {
  branchName,
  expiryStatus,
  expiringRows,
  inventoryValue,
  lowStockRows,
  stockRows,
  type StockRow,
} from '../lib/selectors'
import { useWorkspace } from '../lib/store'
import type { PurchaseLine, Supplier } from '../lib/types'

type Filter = 'all' | 'low' | 'expiry'

export default function Inventory() {
  const { state, vertical, adjustStock, receivePurchase, paySupplier, setSettings, toast } = useWorkspace()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [adjusting, setAdjusting] = useState<StockRow | null>(null)
  const [adjustMode, setAdjustMode] = useState<'add' | 'remove' | 'waste'>('add')
  const [adjustQty, setAdjustQty] = useState('1')
  const [adjustNote, setAdjustNote] = useState('')

  const [purchaseOpen, setPurchaseOpen] = useState(false)
  const [supplierId, setSupplierId] = useState('')
  const [refId, setRefId] = useState('')
  const [purchaseQty, setPurchaseQty] = useState('5')
  const [unitCost, setUnitCost] = useState('')
  const [purchaseStatus, setPurchaseStatus] = useState<'paid' | 'credit'>('paid')
  const [purchaseDraft, setPurchaseDraft] = useState<PurchaseLine[]>([])
  const [payingSupplier, setPayingSupplier] = useState<Supplier | null>(null)
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState<'cash' | 'bank' | 'fonepay'>('cash')

  const rows = useMemo(() => (state ? stockRows(state) : []), [state])
  if (!state || !vertical) return null
  const lang = state.settings.lang
  const t = (key: string) => translate(lang, key)
  const branchLabel = state.currentBranchId === 'all' ? t('app.branch.all') : branchName(state, state.currentBranchId)

  const low = lowStockRows(rows)
  const expiring = expiringRows(rows)
  const outOfStock = rows.filter((r) => r.stock <= 0)
  const q = query.trim().toLowerCase()

  const filtered = rows.filter((r) => {
    if (filter === 'low' && !(r.stock <= r.reorderLevel)) return false
    if (filter === 'expiry' && !(r.expiryDate && expiryStatus(r.expiryDate).tone !== 'ok')) return false
    if (!q) return true
    return (
      r.name.toLowerCase().includes(q) ||
      r.sku.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q) ||
      (r.batch ?? '').toLowerCase().includes(q)
    )
  })

  const openAdjust = (row: StockRow) => {
    setAdjusting(row)
    setAdjustMode('add')
    setAdjustQty('1')
    setAdjustNote('')
  }

  const submitAdjust = async () => {
    if (!adjusting) return
    const qty = Number(adjustQty)
    if (!Number.isFinite(qty) || qty <= 0) {
      toast('Enter a quantity greater than zero.', 'error')
      return
    }
    const delta = adjustMode === 'add' ? qty : -qty
    const type = adjustMode === 'waste' ? 'waste' : 'adjustment'
    const note = adjustNote.trim() || (adjustMode === 'waste' ? 'Wastage logged' : 'Stock count adjustment')
    const ok = await adjustStock(adjusting.id, delta, type, note)
    if (ok) setAdjusting(null)
  }

  const openPurchase = (row?: StockRow) => {
    const first = row ?? rows[0]
    setSupplierId(state.suppliers[0]?.id ?? '')
    setRefId(first?.id ?? '')
    setPurchaseQty('5')
    setUnitCost(String(first?.cost ?? 0))
    setPurchaseStatus('paid')
    setPurchaseDraft(row ? [{ refId: row.id, name: row.name, qty: 5, cost: row.cost }] : [])
    setPurchaseOpen(true)
  }

  const addDraftLine = () => {
    const row = rows.find((r) => r.id === refId)
    const qty = Number(purchaseQty)
    const cost = Number(unitCost)
    if (!row || !(qty > 0) || !(cost >= 0)) {
      toast('Choose a valid item, quantity and unit cost.', 'error')
      return
    }
    setPurchaseDraft((prev) => {
      const existing = prev.findIndex((l) => l.refId === refId && l.cost === cost)
      if (existing >= 0) {
        return prev.map((l, i) => (i === existing ? { ...l, qty: l.qty + qty } : l))
      }
      return [...prev, { refId: row.id, name: row.name, qty, cost }]
    })
    setPurchaseQty('5')
  }

  const submitPurchase = async () => {
    if (purchaseDraft.length === 0) {
      toast('Add at least one line to the purchase.', 'error')
      return
    }
    const result = await receivePurchase({
      supplierId,
      lines: purchaseDraft.map((l) => ({ refId: l.refId, qty: l.qty, cost: l.cost })),
      paymentStatus: purchaseStatus,
      branchId: state.currentBranchId === 'all' ? state.branches[0].id : state.currentBranchId,
    })
    if (result) {
      toast(`${result.number} received — ${purchaseDraft.reduce((s, l) => s + l.qty, 0)} units added to stock.`, 'success')
      setPurchaseOpen(false)
    }
  }

  const submitSupplierPay = async () => {
    if (!payingSupplier) return
    const amount = Number(payAmount)
    if (!(amount > 0)) {
      toast('Enter a payment amount greater than zero.', 'error')
      return
    }
    const ok = await paySupplier(payingSupplier.id, amount, payMethod)
    if (ok) {
      setPayingSupplier(null)
      setPayAmount('')
    }
  }

  const selectedRow = rows.find((r) => r.id === refId)
  const draftTotal = purchaseDraft.reduce((s, l) => s + l.qty * l.cost, 0)
  const draftVat = draftTotal * state.settings.vatRate

  return (
    <div>
      <PageHeader
        eyebrow={`${vertical.name} · ${branchLabel}`}
        title={vertical.inventoryLabel}
        subtitle={t('inventory.sub')}
        actions={
          <Button size="md" onClick={() => openPurchase()}>
            <Plus className="size-4" /> New purchase (GRN)
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Stock value at cost" value={npr(inventoryValue(rows))} icon={<Boxes className="size-4" />} hint={`${rows.length} tracked items`} />
        <StatCard label="Low stock" value={low.length} icon={<AlertTriangle className="size-4" />} hint="At or below reorder level" tone={low.length > 0 ? 'brand' : 'default'} />
        {vertical.modules.expiry ? (
          <StatCard label="Expiring ≤ 60 days" value={expiring.length} icon={<Package className="size-4" />} hint={`${rows.filter((r) => r.expiryDate && expiryStatus(r.expiryDate).tone === 'expired').length} already expired`} />
        ) : (
          <StatCard label="Out of stock" value={outOfStock.length} icon={<Package className="size-4" />} hint="Items with zero stock" />
        )}
        <StatCard label="Suppliers" value={state.suppliers.length} icon={<Truck className="size-4" />} hint={`${npr(state.suppliers.reduce((s, x) => s + x.balance, 0))} payable`} />
      </div>

      <Card className="mt-4 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search item, SKU, category or batch…"
              className="h-9 w-full rounded-xl border border-line bg-surface pl-8 pr-3 text-xs text-ink outline-none placeholder:text-muted/65 focus:border-brand"
            />
          </div>
          <Segmented
            value={filter}
            onChange={setFilter}
            size="sm"
            options={[
              { value: 'all', label: `All (${rows.length})` },
              { value: 'low', label: `Low (${low.length})` },
              ...(vertical.modules.expiry ? [{ value: 'expiry' as Filter, label: `Expiring (${expiring.length})` }] : []),
            ]}
          />
        </div>

        {filtered.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={<Package className="size-4" />} title="No stock items match" description="Try a different search or filter." />
          </div>
        ) : (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-2/50 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                  <th className="px-4 py-2.5 font-semibold">Item</th>
                  <th className="px-3 py-2.5 font-semibold">Category</th>
                  <th className="px-3 py-2.5 text-right font-semibold">In stock</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Reorder at</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Unit cost</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Value</th>
                  {vertical.modules.expiry && <th className="px-3 py-2.5 font-semibold">Expiry</th>}
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((r) => {
                  const lowRow = r.stock <= r.reorderLevel
                  const out = r.stock <= 0
                  const exp = r.expiryDate ? expiryStatus(r.expiryDate) : null
                  return (
                    <tr key={r.id} className="transition hover:bg-surface-2/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                          {r.name}
                          {r.prescriptionRequired && <span className="rounded bg-brand-soft px-1 text-[9px] font-bold text-brand">Rx</span>}
                        </div>
                        <div className="num mt-0.5 text-[10px] text-muted">
                          {r.sku} · {r.kind === 'inventory' ? 'ingredient / supply' : 'catalogue item'}
                          {r.batch ? ` · batch ${r.batch}` : ''}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs text-muted">{r.category}</td>
                      <td className="num px-3 py-3 text-right text-xs font-semibold text-ink">
                        {r.stock} <span className="font-normal text-muted">{r.unit}</span>
                      </td>
                      <td className="num px-3 py-3 text-right text-xs text-muted">{r.reorderLevel}</td>
                      <td className="num px-3 py-3 text-right text-xs text-muted">{npr(r.cost)}</td>
                      <td className="num px-3 py-3 text-right text-xs text-ink-soft">{npr(r.stock * r.cost)}</td>
                      {vertical.modules.expiry && (
                        <td className="px-3 py-3">
                          {r.expiryDate ? (
                            <div>
                              <div className="text-xs text-ink-soft">{formatDate(r.expiryDate)}</div>
                              <Badge tone={exp?.tone === 'expired' ? 'danger' : exp?.tone === 'soon' ? 'warn' : 'success'} className="mt-0.5">
                                {exp?.label}
                              </Badge>
                            </div>
                          ) : (
                            <span className="text-xs text-muted">—</span>
                          )}
                        </td>
                      )}
                      <td className="px-3 py-3">
                        <Badge tone={out ? 'danger' : lowRow ? 'warn' : 'success'}>{out ? 'Out' : lowRow ? 'Low' : 'In stock'}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Button size="sm" variant="ghost" onClick={() => openAdjust(r)}>
                            Adjust
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => openPurchase(r)}>
                            <Truck className="size-3.5" /> Reorder
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card className="min-w-0 overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
            <div className="flex items-center gap-2">
              <History className="size-4 text-brand" />
              <h2 className="font-display text-sm font-semibold text-ink">Recent stock movements</h2>
            </div>
            <span className="text-[11px] text-muted">{state.movements.length} total</span>
          </div>
          <div className="divide-y divide-line">
            {state.movements.slice(0, 9).map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={cn(
                      'grid size-7 shrink-0 place-items-center rounded-lg',
                      m.qty >= 0 ? 'bg-ok/10 text-ok' : 'bg-warn/10 text-warn',
                    )}
                  >
                    {m.qty >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-medium text-ink">{m.name}</div>
                    <div className="truncate text-[10px] text-muted">
                      {formatDateTime(m.date)} · {{ sale: 'Sale', purchase: 'Purchase', adjustment: 'Adjustment', waste: 'Wastage', return: 'Return' }[m.type] ?? m.type}
                      {m.note ? ` · ${m.note}` : ''}
                    </div>
                  </div>
                </div>
                <span className={cn('num shrink-0 text-xs font-semibold', m.qty >= 0 ? 'text-ok' : 'text-danger')}>
                  {m.qty > 0 ? '+' : ''}
                  {m.qty}
                </span>
              </div>
            ))}
            {state.movements.length === 0 && <div className="px-4 py-8 text-center text-xs text-muted">No stock movements yet.</div>}
          </div>
        </Card>

        <div className="min-w-0 space-y-4">
          <Card className="overflow-hidden">
            <div className="border-b border-line px-4 py-3.5">
              <h2 className="font-display text-sm font-semibold text-ink">Suppliers &amp; payables</h2>
              <p className="mt-0.5 text-[11px] text-muted">{state.purchases.length} purchase orders recorded</p>
            </div>
            <div className="divide-y divide-line">
              {state.suppliers.map((sup) => (
                <div key={sup.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-ink">{sup.name}</div>
                    <div className="truncate text-[10px] text-muted">{sup.category} · {sup.phone}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <div className="text-right">
                      <div className="num text-xs font-semibold text-ink">{npr(sup.balance)}</div>
                      <div className="text-[10px] text-muted">payable</div>
                    </div>
                    {sup.balance > 0 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setPayingSupplier(sup)
                          setPayAmount(String(Math.round(sup.balance)))
                          setPayMethod('cash')
                        }}
                      >
                        Pay
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
          {state.purchases.length > 0 && (
            <Card className="overflow-hidden">
              <div className="border-b border-line px-4 py-3.5">
                <h2 className="font-display text-sm font-semibold text-ink">Recent purchases</h2>
              </div>
              <div className="divide-y divide-line">
                {[...state.purchases]
                  .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                  .slice(0, 4)
                  .map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                      <div className="min-w-0">
                        <div className="num font-semibold text-ink">{p.number}</div>
                        <div className="truncate text-[10px] text-muted">{p.supplierName} · {p.lines.map((l) => `${l.name} ×${l.qty}`).join(', ')}</div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="num font-semibold text-ink">{npr(p.total)}</div>
                        <Badge tone={p.paymentStatus === 'credit' ? 'warn' : 'success'}>{p.paymentStatus}</Badge>
                      </div>
                    </div>
                  ))}
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Adjust stock modal */}
      <Modal
        open={Boolean(adjusting)}
        onClose={() => setAdjusting(null)}
        title={`Adjust stock · ${adjusting?.name ?? ''}`}
        subtitle={adjusting ? `Current stock: ${adjusting.stock} ${adjusting.unit} · reorder at ${adjusting.reorderLevel}` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjusting(null)}>Cancel</Button>
            <Button onClick={() => void submitAdjust()}>Apply adjustment</Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div>
            <div className="mb-1.5 text-xs font-medium text-ink-soft">Movement type</div>
            <Segmented
              value={adjustMode}
              onChange={setAdjustMode}
              options={[
                { value: 'add', label: 'Add stock' },
                { value: 'remove', label: 'Remove' },
                { value: 'waste', label: 'Wastage' },
              ]}
            />
          </div>
          <Field label={`Quantity (${adjusting?.unit ?? 'units'})`}>
            <Input type="number" min={0} step="0.01" value={adjustQty} onChange={(e) => setAdjustQty(e.target.value)} />
          </Field>
          <Field label="Reason / note">
            <Input value={adjustNote} onChange={(e) => setAdjustNote(e.target.value)} placeholder="Stock count, damage, sample, etc." />
          </Field>
          {adjusting && Number(adjustQty) > 0 && (
            <div className="rounded-xl bg-surface-2 px-3 py-2.5 text-xs text-muted">
              New stock will be{' '}
              <span className="num font-semibold text-ink">
                {adjusting.stock + (adjustMode === 'add' ? 1 : -1) * Number(adjustQty)} {adjusting.unit}
              </span>
              {adjustMode !== 'add' && adjusting.stock - Number(adjustQty) < 0 && adjustMode === 'waste' && (
                <span className="block text-danger">Cannot waste more than the available stock.</span>
              )}
            </div>
          )}
        </div>
      </Modal>

      {/* Purchase modal */}
      <Modal
        open={purchaseOpen}
        onClose={() => setPurchaseOpen(false)}
        title="New purchase · GRN"
        subtitle="Receive stock from a supplier and update payables"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPurchaseOpen(false)}>Cancel</Button>
            <Button onClick={() => void submitPurchase()} disabled={purchaseDraft.length === 0 || !supplierId}>
              Receive {purchaseDraft.length > 0 ? `${npr(draftTotal + draftVat)}` : 'purchase'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Supplier">
              <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                {state.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} · payable {npr(s.balance)}</option>
                ))}
              </Select>
            </Field>
            <Field label="Payment">
              <Select value={purchaseStatus} onChange={(e) => setPurchaseStatus(e.target.value as 'paid' | 'credit')}>
                <option value="paid">Paid now</option>
                <option value="credit">On credit (adds to payable)</option>
              </Select>
            </Field>
          </div>

          <div className="rounded-2xl border border-line bg-surface-2/50 p-3.5">
            <div className="mb-2.5 text-xs font-semibold text-ink">Add stock line</div>
            <div className="grid gap-3 sm:grid-cols-[1.5fr_0.6fr_0.7fr_auto] sm:items-end">
              <Field label="Item">
                <Select
                  value={refId}
                  onChange={(e) => {
                    setRefId(e.target.value)
                    const row = rows.find((r) => r.id === e.target.value)
                    if (row) setUnitCost(String(row.cost))
                  }}
                >
                  {rows.map((r) => (
                    <option key={r.id} value={r.id}>{r.name} ({r.stock} {r.unit})</option>
                  ))}
                </Select>
              </Field>
              <Field label="Qty">
                <Input type="number" min={0} step="0.01" value={purchaseQty} onChange={(e) => setPurchaseQty(e.target.value)} />
              </Field>
              <Field label="Unit cost (NPR)">
                <Input type="number" min={0} value={unitCost} onChange={(e) => setUnitCost(e.target.value)} />
              </Field>
              <Button type="button" variant="secondary" onClick={addDraftLine} className="h-10">
                <Plus className="size-4" /> Add
              </Button>
            </div>
            {selectedRow && (
              <div className="mt-2 text-[11px] text-muted">
                Current stock {selectedRow.stock} {selectedRow.unit} · reorder at {selectedRow.reorderLevel}
              </div>
            )}
          </div>

          {purchaseDraft.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-line">
              <div className="divide-y divide-line">
                {purchaseDraft.map((l, i) => (
                  <div key={`${l.refId}-${l.cost}-${i}`} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-ink">{l.name}</div>
                      <div className="num text-[10px] text-muted">{l.qty} × {npr(l.cost)}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="num font-semibold text-ink">{npr(l.qty * l.cost)}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${l.name}`}
                        onClick={() => setPurchaseDraft((prev) => prev.filter((_, idx) => idx !== i))}
                        className="focus-ring rounded-md px-1.5 py-0.5 text-[11px] text-muted hover:bg-surface-2 hover:text-danger"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="space-y-1 border-t border-line bg-surface-2/50 px-3.5 py-2.5 text-xs">
                <div className="flex justify-between text-muted"><span>Subtotal</span><span className="num">{npr(draftTotal, true)}</span></div>
                <div className="flex justify-between text-muted"><span>VAT {Math.round(state.settings.vatRate * 100)}%</span><span className="num">{npr(draftVat, true)}</span></div>
                <div className="flex justify-between font-semibold text-ink"><span>Total</span><span className="num">{npr(draftTotal + draftVat, true)}</span></div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2.5 text-xs">
            <span className="text-muted">Low stock alert on receipts &amp; dashboard</span>
            <Toggle checked={state.settings.lowStockAlerts} onChange={(v) => void setSettings({ lowStockAlerts: v })} label="Low stock alerts" />
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(payingSupplier)}
        onClose={() => setPayingSupplier(null)}
        title={`Pay supplier · ${payingSupplier?.name ?? ''}`}
        subtitle={payingSupplier ? `Outstanding payable: ${npr(payingSupplier.balance)}` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPayingSupplier(null)}>Cancel</Button>
            <Button onClick={() => void submitSupplierPay()} disabled={!(Number(payAmount) > 0)}>Record payment</Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Field label="Amount (NPR)">
            <Input type="number" min={0} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
          </Field>
          <Field label="Paid from">
            <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value as 'cash' | 'bank' | 'fonepay')}>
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
