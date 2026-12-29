import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BedDouble,
  CalendarDays,
  Check,
  ChefHat,
  Eye,
  Plus,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react'
import { ReceiptModal } from './Receipt'
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Select } from './ui'
import { addDays, cn, formatDate, formatDateTime, formatTime, npr, PAYMENT_SHORT, toISODate } from '../lib/format'
import { addBooking, adjustStock, setBookingStatus, updateRoomStatus, updateTable } from '../lib/operations'
import {
  bookingsForToday,
  branchName,
  expiryStatus,
  kdsTickets,
  lowStockRows,
  membershipCounts,
  stockRows,
} from '../lib/selectors'
import { useWorkspace } from '../lib/store'
import type { Booking, Invoice, PaymentMethod } from '../lib/types'

type Tone = 'neutral' | 'success' | 'warn' | 'danger' | 'info' | 'lime'

/* ------------------------------- Orders panel ------------------------------- */

export function OrdersPanel({ title, subtitle }: { title: string; subtitle?: string }) {
  const { state, vertical } = useWorkspace()
  const [query, setQuery] = useState('')
  const [method, setMethod] = useState<'all' | PaymentMethod>('all')
  const [limit, setLimit] = useState(12)
  const [receipt, setReceipt] = useState<Invoice | null>(null)

  if (!state || !vertical) return null

  const q = query.trim().toLowerCase()
  const filtered = state.invoices
    .filter((inv) => {
      if (state.currentBranchId !== 'all' && inv.branchId !== state.currentBranchId) return false
      if (method !== 'all' && inv.paymentMethod !== method) return false
      if (!q) return true
      return inv.number.toLowerCase().includes(q) || (inv.customerName ?? '').toLowerCase().includes(q)
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

  const shown = filtered.slice(0, limit)

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-ink">{title}</h2>
          <p className="mt-0.5 text-xs text-muted">
            {subtitle ?? `${filtered.length} bills`} · {state.currentBranchId === 'all' ? 'all branches' : branchName(state, state.currentBranchId)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search invoice or customer…"
              className="h-9 w-full rounded-xl border border-line bg-surface pl-8 pr-3 text-xs text-ink outline-none placeholder:text-muted/65 focus:border-brand"
            />
          </div>
          <Select value={method} onChange={(e) => setMethod(e.target.value as 'all' | PaymentMethod)} className="h-9 w-[150px] text-xs" aria-label="Payment method">
            <option value="all">All payments</option>
            {(['cash', 'fonepay', 'esewa', 'khalti', 'card', 'credit'] as PaymentMethod[]).map((m) => (
              <option key={m} value={m}>
                {PAYMENT_SHORT[m]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState icon={<Search className="size-4" />} title="No matching bills" description="Try clearing the search or choosing another payment method." />
      ) : (
        <Card className="overflow-hidden">
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-2/50 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                  <th className="px-4 py-2.5 font-semibold">Invoice</th>
                  <th className="px-3 py-2.5 font-semibold">Customer</th>
                  <th className="px-3 py-2.5 font-semibold">Order</th>
                  <th className="px-3 py-2.5 font-semibold">Items</th>
                  <th className="px-3 py-2.5 font-semibold">Payment</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Total</th>
                  <th className="px-3 py-2.5 font-semibold">CBMS</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((inv) => (
                  <tr key={inv.id} className="transition hover:bg-surface-2/50">
                    <td className="px-4 py-3">
                      <div className="num text-xs font-semibold text-ink">{inv.number}</div>
                      <div className="num mt-0.5 text-[10px] text-muted">{formatDateTime(inv.date)}</div>
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-soft">{inv.customerName ?? 'Walk-in'}</td>
                    <td className="px-3 py-3 text-xs text-muted">
                      {inv.orderType ?? 'Counter'}
                      {inv.tableId ? ` · ${inv.tableId.replace('t-', 'Table ')}` : ''}
                      {vertical.modules.kds && inv.kdsStatus ? ` · KDS ${inv.kdsStatus}` : ''}
                    </td>
                    <td className="num px-3 py-3 text-xs text-muted">{inv.lines.reduce((s, l) => s + l.qty, 0)}</td>
                    <td className="px-3 py-3">
                      <Badge tone={inv.paymentMethod === 'credit' ? 'warn' : inv.paymentMethod === 'cash' ? 'neutral' : 'info'}>
                        {PAYMENT_SHORT[inv.paymentMethod]}
                      </Badge>
                    </td>
                    <td className="num px-3 py-3 text-right text-xs font-semibold text-ink">{npr(inv.total)}</td>
                    <td className="px-3 py-3">
                      {inv.cbmsSynced ? (
                        <span className="text-[11px] font-medium text-ok">Synced</span>
                      ) : (
                        <span className="text-[11px] font-medium text-warn">Pending</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setReceipt(inv)}
                        aria-label={`View receipt ${inv.number}`}
                        className="focus-ring inline-flex size-8 items-center justify-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-brand"
                      >
                        <Eye className="size-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length > limit && (
            <div className="border-t border-line px-4 py-3 text-center">
              <Button variant="ghost" size="sm" onClick={() => setLimit((n) => n + 12)}>
                Show more bills ({filtered.length - limit} left)
              </Button>
            </div>
          )}
        </Card>
      )}
      <ReceiptModal invoice={receipt} onClose={() => setReceipt(null)} />
    </div>
  )
}

/* ------------------------------- KDS board ------------------------------- */

const KDS_LANES: { key: 'new' | 'preparing' | 'ready'; label: string; next: 'preparing' | 'ready' | 'served'; action: string }[] = [
  { key: 'new', label: 'New tickets', next: 'preparing', action: 'Start preparing' },
  { key: 'preparing', label: 'Preparing', next: 'ready', action: 'Mark ready' },
  { key: 'ready', label: 'Ready to serve', next: 'served', action: 'Mark served' },
]

export function KdsBoard() {
  const { state, mutate } = useWorkspace()
  if (!state) return null
  const tickets = kdsTickets(state, state.currentBranchId)
  const servedToday = state.invoices.filter((i) => i.kdsStatus === 'served' && toISODate(new Date(i.date)) === toISODate(new Date())).length

  const advance = (inv: Invoice, next: 'preparing' | 'ready' | 'served', label: string) => {
    mutate(
      (s) => ({ ...s, invoices: s.invoices.map((i) => (i.id === inv.id ? { ...i, kdsStatus: next } : i)) }),
      label,
    )
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-ink">Kitchen display</h2>
          <p className="mt-0.5 text-xs text-muted">
            {tickets.length} active ticket{tickets.length === 1 ? '' : 's'} · {servedToday} served today · tickets appear the moment a sale is charged
          </p>
        </div>
        <Badge tone="lime">
          <span className="pulse-dot size-1.5 rounded-full bg-lime-ink" /> Live
        </Badge>
      </div>

      {tickets.length === 0 ? (
        <EmptyState
          icon={<ChefHat className="size-4" />}
          title="All caught up"
          description="No active kitchen tickets. Charge a dine-in, takeaway or delivery order in POS and it will show up here."
        />
      ) : (
        <div className="grid gap-3 lg:grid-cols-3">
          {KDS_LANES.map((lane) => {
            const laneTickets = tickets.filter((t) => t.kdsStatus === lane.key)
            return (
              <div key={lane.key} className="rounded-2xl border border-line bg-surface-2/40 p-3">
                <div className="mb-2.5 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-ink">{lane.label}</span>
                  <span className="num rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-muted">{laneTickets.length}</span>
                </div>
                <div className="space-y-2.5">
                  {laneTickets.length === 0 && (
                    <div className="rounded-xl border border-dashed border-line-strong px-3 py-6 text-center text-[11px] text-muted">Nothing here</div>
                  )}
                  {laneTickets.map((t) => {
                    const ageMin = Math.max(0, Math.floor((Date.now() - new Date(t.date).getTime()) / 60000))
                    const ageTone: Tone = ageMin > 15 ? 'danger' : ageMin > 8 ? 'warn' : 'neutral'
                    return (
                      <div key={t.id} className="rounded-xl border border-line bg-surface p-3 shadow-sm">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-semibold text-ink">
                              {t.tableId ? `Table ${t.tableId.replace('t-', '')}` : t.orderType ?? 'Counter'}
                            </div>
                            <div className="num mt-0.5 text-[10px] text-muted">
                              {t.number} · {formatTime(t.date)} · {t.customerName ?? 'Walk-in'}
                            </div>
                          </div>
                          <Badge tone={ageTone}>{ageMin} min</Badge>
                        </div>
                        <div className="mt-2.5 space-y-1 border-t border-line pt-2.5">
                          {t.lines.map((l) => (
                            <div key={l.itemId} className="flex items-start justify-between gap-2 text-xs">
                              <span className="text-ink-soft">
                                <span className="num font-semibold text-ink">{l.qty}×</span> {l.name}
                              </span>
                              <span className="shrink-0 text-[10px] text-muted">{l.station ?? ''}</span>
                            </div>
                          ))}
                        </div>
                        {t.note && <div className="mt-2 rounded-lg bg-warn/10 px-2 py-1.5 text-[11px] text-warn">Note: {t.note}</div>}
                        <Button
                          size="sm"
                          className="mt-3 w-full"
                          variant={lane.key === 'ready' ? 'primary' : 'secondary'}
                          onClick={() => advance(t, lane.next, `${t.number} → ${lane.next}`)}
                        >
                          {lane.action}
                        </Button>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* ------------------------------- Tables board ------------------------------- */

export function TablesBoard() {
  const { state, mutate, toast } = useWorkspace()
  const navigate = useNavigate()
  if (!state) return null
  const zones = Array.from(new Set(state.tables.map((t) => t.zone)))
  const count = (s: string) => state.tables.filter((t) => t.status === s).length

  const setStatus = (id: string, status: 'free' | 'occupied' | 'reserved', label: string) => {
    const next = mutate((s) => updateTable(s, id, status))
    if (next) toast(label, 'success')
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-ink">Floor map</h2>
          <p className="mt-0.5 text-xs text-muted">
            {count('free')} free · {count('occupied')} occupied · {count('reserved')} reserved · click a table to open it in POS
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-[11px] text-muted">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-ok" /> Free</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-warn" /> Occupied</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-brand" /> Reserved</span>
        </div>
      </div>

      <div className="space-y-5">
        {zones.map((zone) => (
          <div key={zone}>
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{zone}</div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {state.tables
                .filter((t) => t.zone === zone)
                .map((t) => (
                  <div
                    key={t.id}
                    className={cn(
                      'flex flex-col rounded-2xl border p-3.5',
                      t.status === 'free' && 'border-ok/25 bg-ok/[0.04]',
                      t.status === 'occupied' && 'border-warn/30 bg-warn/[0.05]',
                      t.status === 'reserved' && 'border-brand/25 bg-brand-soft/50',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-display text-xl font-semibold tracking-tight text-ink">{t.name}</div>
                        <div className="text-[11px] text-muted">{t.seats} seats</div>
                      </div>
                      <Badge tone={t.status === 'free' ? 'success' : t.status === 'occupied' ? 'warn' : 'info'}>{t.status}</Badge>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {t.status !== 'free' && (
                        <Button size="sm" variant="secondary" onClick={() => navigate(`/app/pos?table=${t.id}`)}>
                          {t.status === 'occupied' ? 'Open bill' : 'Seat & order'}
                        </Button>
                      )}
                      {t.status === 'free' && (
                        <Button size="sm" variant="secondary" onClick={() => navigate(`/app/pos?table=${t.id}`)}>
                          Seat & order
                        </Button>
                      )}
                      {t.status === 'free' && (
                        <Button size="sm" variant="ghost" onClick={() => setStatus(t.id, 'reserved', `${t.name} reserved.`)}>
                          Reserve
                        </Button>
                      )}
                      {t.status === 'reserved' && (
                        <Button size="sm" variant="ghost" onClick={() => setStatus(t.id, 'free', `${t.name} released.`)}>
                          Release
                        </Button>
                      )}
                      {t.status === 'occupied' && (
                        <Button size="sm" variant="ghost" onClick={() => setStatus(t.id, 'free', `${t.name} cleared.`)}>
                          Clear
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ----------------------------- Appointments (salon) ----------------------------- */

function statusTone(status: Booking['status']): Tone {
  if (status === 'completed') return 'success'
  if (status === 'in-progress') return 'lime'
  if (status === 'checked-in') return 'info'
  if (status === 'cancelled') return 'neutral'
  return 'info'
}

export function AppointmentsBoard() {
  const { state, mutate } = useWorkspace()
  const [open, setOpen] = useState(false)
  const [customerId, setCustomerId] = useState('')
  const [walkIn, setWalkIn] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [staffId, setStaffId] = useState('')
  const [time, setTime] = useState('17:00')
  const [notes, setNotes] = useState('')
  if (!state) return null

  const services = state.items.filter((i) => i.kind === 'service' && i.active)
  const today = bookingsForToday(state, 'appointment')
  const completed = today.filter((b) => b.status === 'completed').length

  const openModal = () => {
    setCustomerId('')
    setWalkIn('')
    setServiceId(services[0]?.id ?? '')
    setStaffId(state.staff[0]?.id ?? '')
    setTime('17:00')
    setNotes('')
    setOpen(true)
  }

  const save = () => {
    const service = services.find((s) => s.id === serviceId)
    if (!service) return
    const staffMember = state.staff.find((s) => s.id === staffId)
    const customer = state.customers.find((c) => c.id === customerId)
    const name = customer?.name || walkIn.trim() || 'Walk-in guest'
    const booking: Omit<Booking, 'id' | 'status'> = {
      kind: 'appointment',
      customerId: customer?.id,
      customerName: name,
      serviceName: service.name,
      staffId: staffMember?.id,
      staffName: staffMember?.name ?? 'Unassigned',
      date: toISODate(new Date()),
      time,
      amount: service.price,
      notes: notes.trim() || undefined,
    }
    const next = mutate((s) => addBooking(s, booking).state, `Appointment booked for ${name}.`)
    if (next) setOpen(false)
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-ink">Today’s appointment book</h2>
          <p className="mt-0.5 text-xs text-muted">
            {today.length} booked · {completed} completed · {today.filter((b) => b.status === 'in-progress').length} in chair
          </p>
        </div>
        <Button size="sm" onClick={openModal}>
          <Plus className="size-3.5" /> New appointment
        </Button>
      </div>

      {today.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="size-4" />}
          title="No appointments today"
          description="Book a client into a stylist’s chair and it will appear here with its status."
          action={<Button size="sm" onClick={openModal}>New appointment</Button>}
        />
      ) : (
        <div className="space-y-2">
          {today.map((b) => (
            <Card key={b.id} className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center">
              <div className="flex w-full items-center gap-3 sm:w-[150px] sm:shrink-0">
                <span className="num font-display text-lg font-semibold text-brand">{b.time}</span>
                <div className="text-[10px] text-muted">
                  {state.items.find((i) => i.name === b.serviceName)?.durationMin
                    ? `${state.items.find((i) => i.name === b.serviceName)?.durationMin} min`
                    : ''}
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-ink">{b.customerName}</span>
                  <Badge tone={statusTone(b.status)}>{b.status}</Badge>
                </div>
                <div className="mt-0.5 text-xs text-muted">
                  {b.serviceName} · {b.staffName} · {npr(b.amount)}
                  {b.notes ? ` · ${b.notes}` : ''}
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-1.5">
                {b.status === 'upcoming' && (
                  <>
                    <Button size="sm" onClick={() => mutate((s) => setBookingStatus(s, b.id, 'in-progress'), `${b.customerName} is in the chair.`)}>
                      Start
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => mutate((s) => setBookingStatus(s, b.id, 'cancelled'), 'Appointment cancelled.')}>
                      Cancel
                    </Button>
                  </>
                )}
                {b.status === 'in-progress' && (
                  <Button size="sm" onClick={() => mutate((s) => setBookingStatus(s, b.id, 'completed'), `${b.serviceName} completed.`)}>
                    <Check className="size-3.5" /> Complete
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New appointment"
        subtitle="Book a service with a stylist for today"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={!serviceId || (!customerId && !walkIn.trim())}>Book appointment</Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Client">
              <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">Walk-in guest</option>
                {state.customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </Field>
            {!customerId && (
              <Field label="Guest name">
                <Input value={walkIn} onChange={(e) => setWalkIn(e.target.value)} placeholder="e.g. Sita Gurung" />
              </Field>
            )}
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Service">
              <Select value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · {npr(s.price)}{s.durationMin ? ` · ${s.durationMin}m` : ''}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Stylist">
              <Select value={staffId} onChange={(e) => setStaffId(e.target.value)}>
                {state.staff.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} · {s.role}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Time">
              <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </Field>
            <Field label="Note (optional)">
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Preferences, reference, etc." />
            </Field>
          </div>
        </div>
      </Modal>
    </div>
  )
}

/* ------------------------------- Rooms (hotel) ------------------------------- */

export function RoomsBoard() {
  const { state, mutate } = useWorkspace()
  const navigate = useNavigate()
  if (!state) return null
  const floors = Array.from(new Set(state.rooms.map((r) => r.floor))).sort((a, b) => a - b)
  const count = (s: string) => state.rooms.filter((r) => r.status === s).length

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-ink">Room board</h2>
          <p className="mt-0.5 text-xs text-muted">
            {count('available')} available · {count('occupied')} occupied · {count('cleaning')} cleaning · {count('reserved')} reserved
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => navigate('/app/operations?tab=bookings')}>
          Arrivals & stays <ArrowRight className="size-3.5" />
        </Button>
      </div>

      <div className="space-y-5">
        {floors.map((floor) => (
          <div key={floor}>
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Floor {floor}</div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
              {state.rooms
                .filter((r) => r.floor === floor)
                .map((r) => (
                  <div
                    key={r.id}
                    className={cn(
                      'rounded-2xl border p-3.5',
                      r.status === 'available' && 'border-ok/25 bg-ok/[0.04]',
                      r.status === 'occupied' && 'border-danger/20 bg-danger/[0.04]',
                      r.status === 'cleaning' && 'border-warn/30 bg-warn/[0.05]',
                      r.status === 'reserved' && 'border-brand/25 bg-brand-soft/50',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-display text-xl font-semibold tracking-tight text-ink">{r.number}</div>
                        <div className="text-[11px] text-muted">{r.name}</div>
                      </div>
                      <Badge tone={r.status === 'available' ? 'success' : r.status === 'occupied' ? 'danger' : r.status === 'cleaning' ? 'warn' : 'info'}>
                        {r.status}
                      </Badge>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-muted">
                      <span>{r.beds} bed{r.beds > 1 ? 's' : ''} · {r.type}</span>
                      <span className="num font-medium text-ink-soft">{npr(r.rate)}/night</span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {r.status === 'available' && (
                        <Button size="sm" variant="ghost" onClick={() => mutate((s) => updateRoomStatus(s, r.id, 'cleaning'), `Room ${r.number} marked for cleaning.`)}>
                          Block cleaning
                        </Button>
                      )}
                      {r.status === 'cleaning' && (
                        <Button size="sm" variant="secondary" onClick={() => mutate((s) => updateRoomStatus(s, r.id, 'available'), `Room ${r.number} is clean and available.`)}>
                          <RotateCcw className="size-3.5" /> Mark clean
                        </Button>
                      )}
                      {r.status === 'reserved' && (
                        <Button size="sm" variant="ghost" onClick={() => mutate((s) => updateRoomStatus(s, r.id, 'available'), `Room ${r.number} released.`)}>
                          Release hold
                        </Button>
                      )}
                      {r.status === 'occupied' && (
                        <span className="text-[10px] text-muted">Manage check-out in Stays</span>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ------------------------------ Stays (hotel) ------------------------------ */

export function StaysBoard() {
  const { state, mutate } = useWorkspace()
  const [open, setOpen] = useState(false)
  const [roomId, setRoomId] = useState('')
  const [customerId, setCustomerId] = useState('')
  const [walkIn, setWalkIn] = useState('')
  const [nights, setNights] = useState(2)
  const [time, setTime] = useState('14:00')
  const [notes, setNotes] = useState('')
  if (!state) return null

  const stays = bookingsForToday(state, 'stay')
  const availableRooms = state.rooms.filter((r) => r.status === 'available' || r.status === 'reserved')

  const openModal = () => {
    setRoomId(availableRooms[0]?.id ?? '')
    setCustomerId('')
    setWalkIn('')
    setNights(2)
    setTime('14:00')
    setNotes('')
    setOpen(true)
  }

  const selectedRoom = state.rooms.find((r) => r.id === roomId)

  const save = () => {
    if (!selectedRoom) return
    const customer = state.customers.find((c) => c.id === customerId)
    const name = customer?.name || walkIn.trim() || 'Walk-in guest'
    const booking: Omit<Booking, 'id' | 'status'> = {
      kind: 'stay',
      customerId: customer?.id,
      customerName: name,
      serviceName: `Room ${selectedRoom.number}`,
      roomId: selectedRoom.id,
      roomName: selectedRoom.number,
      date: toISODate(new Date()),
      time,
      nights: Math.max(1, nights),
      amount: selectedRoom.rate * Math.max(1, nights),
      notes: notes.trim() || undefined,
    }
    const next = mutate((s) => {
      const created = addBooking(s, booking).state
      return updateRoomStatus(created, selectedRoom.id, 'reserved')
    }, `Booking created for ${name}.`)
    if (next) setOpen(false)
  }

  const checkIn = (b: Booking) => mutate((s) => setBookingStatus(s, b.id, 'checked-in'), `${b.customerName} checked in to Room ${b.roomName}.`)
  const checkOut = (b: Booking) => mutate((s) => setBookingStatus(s, b.id, 'completed'), `${b.customerName} checked out — Room ${b.roomName} needs cleaning.`)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-ink">Stays & arrivals</h2>
          <p className="mt-0.5 text-xs text-muted">
            {stays.filter((b) => b.status === 'upcoming').length} arrivals · {stays.filter((b) => b.status === 'checked-in').length} in-house · {stays.filter((b) => b.status === 'completed').length} departed
          </p>
        </div>
        <Button size="sm" onClick={openModal} disabled={availableRooms.length === 0}>
          <Plus className="size-3.5" /> New booking
        </Button>
      </div>

      {stays.length === 0 ? (
        <EmptyState
          icon={<BedDouble className="size-4" />}
          title="No stays today"
          description="Create a booking against an available room and check the guest in when they arrive."
          action={<Button size="sm" onClick={openModal} disabled={availableRooms.length === 0}>New booking</Button>}
        />
      ) : (
        <div className="space-y-2">
          {stays.map((b) => (
            <Card key={b.id} className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center">
              <div className="flex w-full items-center gap-3 sm:w-[170px] sm:shrink-0">
                <span className="grid size-10 place-items-center rounded-xl bg-brand-soft font-display text-sm font-semibold text-brand">{b.roomName}</span>
                <div>
                  <div className="num text-sm font-semibold text-ink">{b.time}</div>
                  <div className="text-[10px] text-muted">{b.nights} night{b.nights === 1 ? '' : 's'}</div>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-ink">{b.customerName}</span>
                  <Badge tone={statusTone(b.status)}>{b.status}</Badge>
                </div>
                <div className="mt-0.5 text-xs text-muted">
                  {b.serviceName} · {npr(b.amount)}
                  {b.notes ? ` · ${b.notes}` : ''}
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-1.5">
                {b.status === 'upcoming' && (
                  <>
                    <Button size="sm" onClick={() => checkIn(b)}>Check in</Button>
                    <Button size="sm" variant="ghost" onClick={() => mutate((s) => setBookingStatus(s, b.id, 'cancelled'), 'Booking cancelled.')}>
                      Cancel
                    </Button>
                  </>
                )}
                {b.status === 'checked-in' && (
                  <Button size="sm" variant="secondary" onClick={() => checkOut(b)}>Check out</Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New room booking"
        subtitle="Reserve an available room for today"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={!roomId || (!customerId && !walkIn.trim())}>Create booking</Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Room">
              <Select value={roomId} onChange={(e) => setRoomId(e.target.value)}>
                {availableRooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.number} · {r.name} · {npr(r.rate)}/night
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Guest">
              <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">Walk-in guest</option>
                {state.customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </Field>
          </div>
          {!customerId && (
            <Field label="Guest name">
              <Input value={walkIn} onChange={(e) => setWalkIn(e.target.value)} placeholder="e.g. Sita Gurung" />
            </Field>
          )}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Nights">
              <Input type="number" min={1} max={30} value={nights} onChange={(e) => setNights(Number(e.target.value) || 1)} />
            </Field>
            <Field label="Check-in time">
              <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </Field>
          </div>
          <Field label="Note (optional)">
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Late arrival, extra bed, etc." />
          </Field>
          {selectedRoom && (
            <div className="rounded-xl bg-surface-2 px-3 py-2.5 text-xs text-muted">
              Total stay: <span className="num font-semibold text-ink">{npr(selectedRoom.rate * Math.max(1, nights))}</span> · room will be held as reserved
            </div>
          )}
        </div>
      </Modal>
    </div>
  )
}

/* --------------------------- Memberships (gym) --------------------------- */

export function MembershipsBoard() {
  const { state, mutate } = useWorkspace()
  const [filter, setFilter] = useState<'all' | 'active' | 'expiring' | 'expired'>('all')
  if (!state) return null

  const members = state.customers.filter((c) => c.membership)
  const counts = membershipCounts(state.customers)
  const filtered = members.filter((c) => filter === 'all' || c.membership?.status === filter)

  const renew = (customerId: string, name: string) => {
    const today = new Date()
    mutate((s) => ({
      ...s,
      customers: s.customers.map((c) => {
        if (c.id !== customerId || !c.membership) return c
        const currentExpiry = new Date(c.membership.expiresAt)
        const base = currentExpiry.getTime() > today.getTime() ? currentExpiry : today
        return {
          ...c,
          membership: { ...c.membership, expiresAt: toISODate(addDays(base, 30)), status: 'active' },
        }
      }),
    }), `Renewed ${name} for 30 days.`)
  }

  const filters: { id: typeof filter; label: string; count: number }[] = [
    { id: 'all', label: 'All members', count: counts.total },
    { id: 'active', label: 'Active', count: counts.active },
    { id: 'expiring', label: 'Expiring', count: counts.expiring },
    { id: 'expired', label: 'Lapsed', count: counts.expired },
  ]

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-ink">Membership renewals</h2>
          <p className="mt-0.5 text-xs text-muted">
            {counts.active} active · {counts.expiring} expiring soon · {counts.expired} lapsed — renew a member to extend by 30 days
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={cn(
                'focus-ring rounded-full border px-3 py-1.5 text-xs font-medium transition',
                filter === f.id ? 'border-brand bg-brand text-white dark:text-[#06160d]' : 'border-line bg-surface text-ink-soft hover:border-line-strong',
              )}
            >
              {f.label} <span className="num opacity-70">{f.count}</span>
            </button>
          ))}
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-surface-2/50 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                <th className="px-4 py-2.5 font-semibold">Member</th>
                <th className="px-3 py-2.5 font-semibold">Plan</th>
                <th className="px-3 py-2.5 font-semibold">Expires</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((c) => {
                const m = c.membership!
                const daysLeft = Math.ceil((new Date(m.expiresAt).getTime() - Date.now()) / 86400000)
                return (
                  <tr key={c.id} className="transition hover:bg-surface-2/50">
                    <td className="px-4 py-3">
                      <div className="text-xs font-semibold text-ink">{c.name}</div>
                      <div className="num mt-0.5 text-[10px] text-muted">{c.phone}</div>
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-soft">{m.plan}</td>
                    <td className="px-3 py-3">
                      <div className="text-xs text-ink-soft">{formatDate(m.expiresAt)}</div>
                      <div className="num mt-0.5 text-[10px] text-muted">{daysLeft >= 0 ? `${daysLeft}d left` : `${Math.abs(daysLeft)}d ago`}</div>
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={m.status === 'active' ? 'success' : m.status === 'expiring' ? 'warn' : 'danger'}>{m.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="secondary" onClick={() => renew(c.id, c.name)}>
                        Renew +30d
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && <div className="px-4 py-8 text-center text-xs text-muted">No members in this filter.</div>}
      </Card>
    </div>
  )
}

/* ----------------------------- Classes (gym) ----------------------------- */

export function ClassesBoard() {
  const { state, mutate } = useWorkspace()
  if (!state) return null
  const classes = bookingsForToday(state, 'class')
  return (
    <div>
      <div className="mb-4">
        <h2 className="font-display text-base font-semibold text-ink">Today’s class board</h2>
        <p className="mt-0.5 text-xs text-muted">
          {classes.length} classes scheduled · {classes.filter((c) => c.status === 'completed').length} done
        </p>
      </div>
      {classes.length === 0 ? (
        <EmptyState icon={<Users className="size-4" />} title="No classes today" description="Group classes appear here when scheduled." />
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {classes.map((c) => (
            <Card key={c.id} className="flex flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="num grid h-10 w-14 place-items-center rounded-xl bg-brand-soft font-display text-sm font-semibold text-brand">{c.time}</span>
                  <div>
                    <div className="text-sm font-semibold text-ink">{c.customerName}</div>
                    <div className="text-[11px] text-muted">{c.serviceName} · {c.staffName}</div>
                  </div>
                </div>
                <Badge tone={statusTone(c.status)}>{c.status === 'completed' ? 'done' : c.status}</Badge>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-muted">{c.notes}</span>
                {c.status !== 'completed' && (
                  <Button size="sm" variant="secondary" onClick={() => mutate((s) => setBookingStatus(s, c.id, 'completed'), `${c.customerName} class marked done.`)}>
                    <Check className="size-3.5" /> Mark done
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

/* ----------------------------- Expiry (pharmacy) ----------------------------- */

export function ExpiryBoard() {
  const { state, mutate } = useWorkspace()
  const [query, setQuery] = useState('')
  if (!state) return null
  const rows = stockRows(state)
    .filter((r) => r.expiryDate)
    .sort((a, b) => new Date(a.expiryDate!).getTime() - new Date(b.expiryDate!).getTime())
  const soon = rows.filter((r) => expiryStatus(r.expiryDate).tone !== 'ok')
  const expired = rows.filter((r) => expiryStatus(r.expiryDate).tone === 'expired')
  const q = query.trim().toLowerCase()
  const filtered = rows.filter((r) => !q || r.name.toLowerCase().includes(q) || (r.batch ?? '').toLowerCase().includes(q))

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-ink">Expiry &amp; batches</h2>
          <p className="mt-0.5 text-xs text-muted">
            {rows.length} batches tracked · {soon.length} expiring within 60 days · {expired.length} expired
          </p>
        </div>
        <div className="relative w-full sm:w-56">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search medicine or batch…"
            className="h-9 w-full rounded-xl border border-line bg-surface pl-8 pr-3 text-xs text-ink outline-none placeholder:text-muted/65 focus:border-brand"
          />
        </div>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <div className="text-[11px] font-medium text-muted">Batches tracked</div>
          <div className="num mt-1 font-display text-2xl font-semibold text-ink">{rows.length}</div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] font-medium text-muted">Expiring ≤ 60 days</div>
          <div className="num mt-1 font-display text-2xl font-semibold text-warn">{soon.length}</div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] font-medium text-muted">Expired stock</div>
          <div className="num mt-1 font-display text-2xl font-semibold text-danger">{expired.length}</div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-surface-2/50 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                <th className="px-4 py-2.5 font-semibold">Medicine</th>
                <th className="px-3 py-2.5 font-semibold">Batch</th>
                <th className="px-3 py-2.5 font-semibold">Expiry</th>
                <th className="px-3 py-2.5 text-right font-semibold">Stock</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((r) => {
                const info = expiryStatus(r.expiryDate)
                return (
                  <tr key={r.id} className="transition hover:bg-surface-2/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                        {r.name}
                        {r.prescriptionRequired && <span className="rounded bg-brand-soft px-1 text-[9px] font-bold text-brand">Rx</span>}
                      </div>
                      <div className="text-[10px] text-muted">{r.category}</div>
                    </td>
                    <td className="num px-3 py-3 text-xs text-ink-soft">{r.batch ?? '—'}</td>
                    <td className="px-3 py-3 text-xs text-ink-soft">{formatDate(r.expiryDate!)}</td>
                    <td className="num px-3 py-3 text-right text-xs font-semibold text-ink">{r.stock} {r.unit}</td>
                    <td className="px-3 py-3">
                      <Badge tone={info.tone === 'expired' ? 'danger' : info.tone === 'soon' ? 'warn' : 'success'}>{info.label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.stock > 0 && info.tone !== 'ok' ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            if (window.confirm(`Write off ${r.stock} ${r.unit} of ${r.name} (${info.label})?`)) {
                              mutate((s) => adjustStock(s, r.id, -r.stock, 'waste', 'Expired batch write-off'), `${r.name} written off.`)
                            }
                          }}
                        >
                          Write off
                        </Button>
                      ) : (
                        <span className="text-[10px] text-muted">—</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && <div className="px-4 py-8 text-center text-xs text-muted">No batches match your search.</div>}
      </Card>
    </div>
  )
}

/* ------------------------------ Reorders (retail) ------------------------------ */

export function ReordersBoard() {
  const { state } = useWorkspace()
  const navigate = useNavigate()
  if (!state) return null
  const low = lowStockRows(stockRows(state))
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-ink">Reorder list</h2>
          <p className="mt-0.5 text-xs text-muted">{low.length} products at or below reorder level</p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => navigate('/app/inventory')}>
          Open inventory <ArrowRight className="size-3.5" />
        </Button>
      </div>
      {low.length === 0 ? (
        <EmptyState title="Everything is stocked" description="No products are below their reorder level right now." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {low.map((r) => (
            <Card key={r.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-ink">{r.name}</div>
                  <div className="num text-[11px] text-muted">{r.sku} · {r.category}</div>
                </div>
                <Badge tone={r.stock <= 0 ? 'danger' : 'warn'}>{r.stock <= 0 ? 'Out' : 'Low'}</Badge>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="num text-muted">In stock: <span className="font-semibold text-ink">{r.stock} {r.unit}</span></span>
                <span className="num text-muted">Reorder at {r.reorderLevel}</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
                <div className="h-full rounded-full bg-warn" style={{ width: `${Math.min(100, Math.max(4, (r.stock / Math.max(1, r.reorderLevel)) * 60))}%` }} />
              </div>
              <Button size="sm" variant="secondary" className="mt-3 w-full" onClick={() => navigate('/app/inventory')}>
                Restock via purchase
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}


