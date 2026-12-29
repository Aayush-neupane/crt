import { useMemo, useState } from 'react'
import { Archive, BookOpen, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  StatCard,
  Textarea,
  Toggle,
} from '../components/ui'
import { cn, npr, percentage } from '../lib/format'
import { translate } from '../lib/i18n'
import { useWorkspace } from '../lib/store'
import type { Item, ItemKind } from '../lib/types'

const KIND_LABELS: Record<ItemKind, string> = {
  product: 'Product',
  dish: 'Dish',
  service: 'Service',
  medicine: 'Medicine',
  membership: 'Plan',
}

const KIND_OPTIONS: ItemKind[] = ['product', 'dish', 'service', 'medicine', 'membership']

interface RecipeRow {
  inventoryId: string
  qty: string
}

export default function Catalogue() {
  const { state, vertical, addItem, updateItem, deleteItem, toast } = useWorkspace()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [kindFilter, setKindFilter] = useState<'all' | ItemKind>('all')
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>('active')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Item | null>(null)
  const [saving, setSaving] = useState(false)

  const [name, setName] = useState('')
  const [itemCategory, setItemCategory] = useState('')
  const [kind, setKind] = useState<ItemKind>('product')
  const [price, setPrice] = useState('')
  const [cost, setCost] = useState('')
  const [unit, setUnit] = useState('pcs')
  const [sku, setSku] = useState('')
  const [barcode, setBarcode] = useState('')
  const [trackStock, setTrackStock] = useState(false)
  const [stock, setStock] = useState('0')
  const [reorderLevel, setReorderLevel] = useState('0')
  const [expiryDate, setExpiryDate] = useState('')
  const [batch, setBatch] = useState('')
  const [supplierId, setSupplierId] = useState('')
  const [prescriptionRequired, setPrescriptionRequired] = useState(false)
  const [durationMin, setDurationMin] = useState('')
  const [station, setStation] = useState('')
  const [description, setDescription] = useState('')
  const [active, setActive] = useState(true)
  const [recipeRows, setRecipeRows] = useState<RecipeRow[]>([])

  const categories = useMemo(
    () => ['All', ...Array.from(new Set((state?.items ?? []).map((i) => i.category).filter(Boolean)))],
    [state?.items],
  )

  if (!state || !vertical) return null
  const lang = state.settings.lang
  const t = (key: string) => translate(lang, key)

  const q = query.trim().toLowerCase()
  const filtered = state.items.filter((i) => {
    if (statusFilter === 'active' && !i.active) return false
    if (statusFilter === 'archived' && i.active) return false
    if (category !== 'All' && i.category !== category) return false
    if (kindFilter !== 'all' && i.kind !== kindFilter) return false
    if (!q) return true
    return (
      i.name.toLowerCase().includes(q) ||
      (i.sku ?? '').toLowerCase().includes(q) ||
      (i.category ?? '').toLowerCase().includes(q)
    )
  })

  const activeItems = state.items.filter((i) => i.active)
  const avgMargin =
    activeItems.length > 0
      ? Math.round(activeItems.reduce((s, i) => s + (i.price > 0 ? ((i.price - i.cost) / i.price) * 100 : 0), 0) / activeItems.length)
      : 0
  const trackedCount = activeItems.filter((i) => i.trackStock).length
  const archivedCount = state.items.filter((i) => !i.active).length

  const resetForm = () => {
    setEditing(null)
    setName('')
    setItemCategory(categories.find((c) => c !== 'All') ?? 'General')
    setKind(vertical.id === 'restaurant' ? 'dish' : vertical.id === 'salon' ? 'service' : vertical.id === 'pharmacy' ? 'medicine' : 'product')
    setPrice('')
    setCost('')
    setUnit('pcs')
    setSku('')
    setBarcode('')
    setTrackStock(false)
    setStock('0')
    setReorderLevel('0')
    setExpiryDate('')
    setBatch('')
    setSupplierId('')
    setPrescriptionRequired(false)
    setDurationMin('')
    setStation('')
    setDescription('')
    setActive(true)
    setRecipeRows([])
  }

  const openCreate = () => {
    resetForm()
    setOpen(true)
  }

  const openEdit = (item: Item) => {
    setEditing(item)
    setName(item.name)
    setItemCategory(item.category)
    setKind(item.kind)
    setPrice(String(item.price))
    setCost(String(item.cost))
    setUnit(item.unit ?? 'pcs')
    setSku(item.sku ?? '')
    setBarcode(item.barcode ?? '')
    setTrackStock(Boolean(item.trackStock))
    setStock(String(item.stock ?? 0))
    setReorderLevel(String(item.reorderLevel ?? 0))
    setExpiryDate(item.expiryDate ?? '')
    setBatch(item.batch ?? '')
    setSupplierId(item.supplierId ?? '')
    setPrescriptionRequired(Boolean(item.prescriptionRequired))
    setDurationMin(item.durationMin ? String(item.durationMin) : '')
    setStation(item.station ?? '')
    setDescription(item.description ?? '')
    setActive(item.active)
    setRecipeRows((item.recipe ?? []).map((r) => ({ inventoryId: r.inventoryId, qty: String(r.qty) })))
    setOpen(true)
  }

  const save = async () => {
    if (!name.trim()) {
      toast('Item name is required.', 'error')
      return
    }
    if (!(Number(price) >= 0) || !(Number(cost) >= 0)) {
      toast('Enter a valid price and cost.', 'error')
      return
    }
    const recipe = recipeRows
      .filter((r) => r.inventoryId && Number(r.qty) > 0)
      .map((r) => ({ inventoryId: r.inventoryId, qty: Number(r.qty) }))

    const payload: Partial<Item> & { name: string; category: string; kind: ItemKind; price: number; cost: number } = {
      name: name.trim(),
      category: itemCategory.trim() || 'General',
      kind,
      price: Number(price),
      cost: Number(cost),
      unit: unit.trim() || undefined,
      sku: sku.trim() || undefined,
      barcode: barcode.trim() || undefined,
      trackStock,
      stock: trackStock ? Math.max(0, Number(stock) || 0) : undefined,
      reorderLevel: trackStock ? Math.max(0, Number(reorderLevel) || 0) : undefined,
      expiryDate: expiryDate || undefined,
      batch: batch.trim() || undefined,
      supplierId: supplierId || undefined,
      prescriptionRequired,
      durationMin: durationMin && Number(durationMin) > 0 ? Number(durationMin) : undefined,
      station: station.trim() || undefined,
      description: description.trim() || undefined,
      active,
    }
    if (vertical.modules.recipes) {
      payload.recipe = recipe.length > 0 ? recipe : editing ? [] : undefined
    }
    setSaving(true)
    const ok = editing ? await updateItem(editing.id, payload) : await addItem(payload)
    setSaving(false)
    if (ok) setOpen(false)
  }

  const archive = async (item: Item) => {
    if (!window.confirm(`Archive ${item.name}? It will stop appearing on the POS and catalogue.`)) return
    await deleteItem(item.id)
  }

  const restore = async (item: Item) => {
    const ok = await updateItem(item.id, { active: true })
    if (ok) toast(`${item.name} restored to the catalogue.`, 'success')
  }

  return (
    <div>
      <PageHeader
        eyebrow={`${vertical.name} · ${t('app.catalogue')}`}
        title={vertical.catalogLabel}
        subtitle={`Prices, costs, categories${vertical.modules.recipes ? ', recipes' : ''} and stock rules for ${state.org.name}.`}
        actions={
          <Button size="md" onClick={openCreate}>
            <Plus className="size-4" /> Add item
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active items" value={activeItems.length} icon={<BookOpen className="size-4" />} hint={`${categories.length - 1} categories · ${archivedCount} archived`} />
        <StatCard label="Average gross margin" value={`${avgMargin}%`} icon={<Pencil className="size-4" />} hint="(price − cost) ÷ price" tone="brand" />
        <StatCard label="Stock-tracked items" value={trackedCount} icon={<Archive className="size-4" />} hint={`${state.inventory.length} ingredients / supplies`} />
        <StatCard label="Recipe-linked" value={activeItems.filter((i) => (i.recipe?.length ?? 0) > 0).length} icon={<BookOpen className="size-4" />} hint={vertical.modules.recipes ? 'Auto-deducts on every sale' : 'Not used in this template'} />
      </div>

      <Card className="mt-4 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${vertical.catalogLabel.toLowerCase()}, SKU or category…`}
              className="h-9 w-full rounded-[10px] border border-line bg-surface pl-8 pr-3 text-xs text-ink outline-none placeholder:text-muted/60 focus:border-brand"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-[150px]">
              <Select value={category} onChange={(e) => setCategory(e.target.value)} className="h-9 text-xs" aria-label="Category">
                {categories.map((c) => (
                  <option key={c} value={c}>{c === 'All' ? 'All categories' : c}</option>
                ))}
              </Select>
            </div>
            <div className="w-[120px]">
              <Select value={kindFilter} onChange={(e) => setKindFilter(e.target.value as 'all' | ItemKind)} className="h-9 text-xs" aria-label="Kind">
                <option value="all">All kinds</option>
                {KIND_OPTIONS.map((k) => (
                  <option key={k} value={k}>{KIND_LABELS[k]}</option>
                ))}
              </Select>
            </div>
            <div className="w-[120px]">
              <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'active' | 'archived' | 'all')} className="h-9 text-xs" aria-label="Status">
                <option value="active">Active</option>
                <option value="archived">Archived</option>
                <option value="all">All status</option>
              </Select>
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<BookOpen className="size-4" />}
              title="No items match"
              description="Try another search or add a new item to your catalogue."
              action={<Button size="sm" onClick={openCreate}>Add item</Button>}
            />
          </div>
        ) : (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-2/50 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
                  <th className="px-4 py-2.5 font-medium">Item</th>
                  <th className="px-3 py-2.5 font-medium">Category</th>
                  <th className="px-3 py-2.5 text-right font-medium">Price</th>
                  <th className="px-3 py-2.5 text-right font-medium">Cost</th>
                  <th className="px-3 py-2.5 text-right font-medium">Margin</th>
                  <th className="px-3 py-2.5 font-medium">Stock rule</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((item) => {
                  const margin = item.price > 0 ? ((item.price - item.cost) / item.price) * 100 : 0
                  const out = item.trackStock && (item.stock ?? 0) <= 0
                  const low = item.trackStock && !out && (item.stock ?? 0) <= (item.reorderLevel ?? 0)
                  return (
                    <tr key={item.id} className="transition hover:bg-surface-2/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                          {item.name}
                          {item.prescriptionRequired && <span className="rounded bg-brand-soft px-1 text-[9px] font-bold text-brand">Rx</span>}
                          {item.kind === 'dish' && item.recipe && item.recipe.length > 0 && (
                            <Badge tone="neutral">Recipe · {item.recipe.length}</Badge>
                          )}
                        </div>
                        <div className="num mt-0.5 font-mono text-[10px] text-muted">
                          {KIND_LABELS[item.kind]}
                          {item.sku ? ` · ${item.sku}` : ''}
                          {item.station ? ` · ${item.station}` : ''}
                          {item.durationMin ? ` · ${item.durationMin} min` : ''}
                          {item.batch ? ` · batch ${item.batch}` : ''}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs text-muted">{item.category}</td>
                      <td className="num px-3 py-3 text-right text-xs font-semibold text-ink">{npr(item.price)}</td>
                      <td className="num px-3 py-3 text-right text-xs text-muted">{npr(item.cost)}</td>
                      <td className="px-3 py-3 text-right">
                        <span className={cn('num text-xs font-medium', margin >= 40 ? 'text-ok' : margin >= 20 ? 'text-ink-soft' : 'text-warn')}>
                          {margin.toFixed(0)}%
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        {item.trackStock ? (
                          <div>
                            <span className={cn('num font-medium', out ? 'text-danger' : low ? 'text-warn' : 'text-ink')}>
                              {item.stock} {item.unit ?? ''}
                            </span>
                            <div className="text-[10px] text-muted">reorder at {item.reorderLevel ?? 0}</div>
                          </div>
                        ) : (
                          <span className="text-muted">Not tracked</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <Badge tone={!item.active ? 'neutral' : out ? 'danger' : low ? 'warn' : 'success'}>
                          {!item.active ? 'Archived' : out ? 'Out' : low ? 'Low' : 'Active'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" onClick={() => openEdit(item)}>
                            <Pencil className="size-3.5" /> Edit
                          </Button>
                          {item.active ? (
                            <Button size="sm" variant="ghost" onClick={() => void archive(item)} aria-label={`Archive ${item.name}`}>
                              <Trash2 className="size-3.5" />
                            </Button>
                          ) : (
                            <Button size="sm" variant="secondary" onClick={() => void restore(item)}>Restore</Button>
                          )}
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

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? `Edit · ${editing.name}` : 'Add catalogue item'}
        subtitle="Prices and cost are stored in NPR, exclusive of VAT"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => void save()} disabled={saving || !name.trim()}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Add to catalogue'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[1.5fr_1fr_1fr]">
            <Field label="Name">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Chicken Momo" maxLength={120} />
            </Field>
            <Field label="Category">
              <Input value={itemCategory} onChange={(e) => setItemCategory(e.target.value)} placeholder="e.g. Momo" maxLength={60} list="catalogue-categories" />
              <datalist id="catalogue-categories">
                {categories.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>
            <Field label="Kind">
              <Select value={kind} onChange={(e) => setKind(e.target.value as ItemKind)}>
                {KIND_OPTIONS.map((k) => (
                  <option key={k} value={k}>{KIND_LABELS[k]}</option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Selling price (NPR)">
              <Input type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0" />
            </Field>
            <Field label="Cost price (NPR)">
              <Input type="number" min={0} value={cost} onChange={(e) => setCost(e.target.value)} placeholder="0" />
            </Field>
            <Field label="Unit">
              <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="pcs / plate / kg" maxLength={20} />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="SKU (optional)">
              <Input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="e.g. MOM-001" maxLength={40} />
            </Field>
            <Field label="Barcode (optional)">
              <Input value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="EAN / internal code" maxLength={60} />
            </Field>
          </div>

          {vertical.modules.recipes && (
            <div className="rounded-[12px] border border-line bg-surface-2/40 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-ink">Recipe ingredients</div>
                  <div className="mt-0.5 text-[11px] text-muted">Deducted from ingredient stock on every sale</div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  type="button"
                  onClick={() => setRecipeRows((rows) => [...rows, { inventoryId: state.inventory[0]?.id ?? '', qty: '0.1' }])}
                  disabled={state.inventory.length === 0}
                >
                  <Plus className="size-3.5" /> Add ingredient
                </Button>
              </div>
              {recipeRows.length > 0 && (
                <div className="mt-3 space-y-2">
                  {recipeRows.map((row, idx) => (
                    <div key={idx} className="grid grid-cols-[1fr_110px_auto] items-center gap-2">
                      <Select
                        value={row.inventoryId}
                        onChange={(e) =>
                          setRecipeRows((rows) => rows.map((r, i) => (i === idx ? { ...r, inventoryId: e.target.value } : r)))
                        }
                        className="h-9 text-xs"
                        aria-label="Ingredient"
                      >
                        {state.inventory.map((ing) => (
                          <option key={ing.id} value={ing.id}>
                            {ing.name} ({ing.stock} {ing.unit})
                          </option>
                        ))}
                      </Select>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        value={row.qty}
                        onChange={(e) => setRecipeRows((rows) => rows.map((r, i) => (i === idx ? { ...r, qty: e.target.value } : r)))}
                        className="h-9 text-xs"
                        aria-label="Quantity"
                      />
                      <button
                        type="button"
                        aria-label="Remove ingredient"
                        onClick={() => setRecipeRows((rows) => rows.filter((_, i) => i !== idx))}
                        className="focus-ring grid size-9 place-items-center rounded-lg text-muted hover:bg-surface hover:text-danger"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {state.inventory.length === 0 && (
                <p className="mt-2 text-[11px] text-muted">Add ingredients in Inventory first to link a recipe.</p>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-[12px] border border-line bg-surface-2/40 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-ink">Track stock</div>
                  <div className="mt-0.5 text-[11px] text-muted">Count this item in inventory and deduct on sale</div>
                </div>
                <Toggle checked={trackStock} onChange={setTrackStock} label="Track stock" />
              </div>
              {trackStock && (
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <Field label="Stock on hand">
                    <Input type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} />
                  </Field>
                  <Field label="Reorder level">
                    <Input type="number" min={0} value={reorderLevel} onChange={(e) => setReorderLevel(e.target.value)} />
                  </Field>
                </div>
              )}
            </div>

            <div className="rounded-[12px] border border-line bg-surface-2/40 p-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Batch (optional)">
                  <Input value={batch} onChange={(e) => setBatch(e.target.value)} placeholder="e.g. PCM-2401" maxLength={40} />
                </Field>
                <Field label="Expiry (optional)">
                  <Input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
                </Field>
                <Field label="Supplier (optional)" className="col-span-2">
                  <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                    <option value="">No default supplier</option>
                    {state.suppliers.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </Select>
                </Field>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {(kind === 'dish' || kind === 'service') && (
              <>
                <Field label="Station / department">
                  <Input value={station} onChange={(e) => setStation(e.target.value)} placeholder="e.g. Grill, Main kitchen" maxLength={60} />
                </Field>
                <Field label="Duration (minutes)">
                  <Input type="number" min={0} value={durationMin} onChange={(e) => setDurationMin(e.target.value)} placeholder="e.g. 45" />
                </Field>
              </>
            )}
            {vertical.modules.expiry && (
              <div className="flex items-center justify-between gap-3 rounded-[12px] border border-line bg-surface-2/40 px-3.5 py-3">
                <div>
                  <div className="text-xs font-semibold text-ink">Prescription only</div>
                  <div className="mt-0.5 text-[10px] text-muted">Mark as Rx on POS</div>
                </div>
                <Toggle checked={prescriptionRequired} onChange={setPrescriptionRequired} label="Prescription required" />
              </div>
            )}
            <div className="flex items-center justify-between gap-3 rounded-[12px] border border-line bg-surface-2/40 px-3.5 py-3">
              <div>
                <div className="text-xs font-semibold text-ink">Active on POS</div>
                <div className="mt-0.5 text-[10px] text-muted">Visible for new bills</div>
              </div>
              <Toggle checked={active} onChange={setActive} label="Active item" />
            </div>
          </div>

          <Field label="Description (optional)">
            <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={240} />
          </Field>
        </div>
      </Modal>
    </div>
  )
}
