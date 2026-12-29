import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  BedDouble,
  CalendarDays,
  CheckCircle2,
  ChefHat,
  Plus,
  ReceiptText,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react'
import { BarChart, Donut, HBarList, Sparkline } from '../components/charts'
import { Badge, Button, Card, PageHeader, StatCard } from '../components/ui'
import {
  cn,
  formatDate,
  formatTime,
  npr,
  nprCompact,
  PAYMENT_SHORT,
  percentage,
  toISODate,
} from '../lib/format'
import { translate } from '../lib/i18n'
import {
  bookingsForToday,
  branchName,
  filterInvoices,
  kdsTickets,
  lowStockRows,
  membershipCounts,
  paymentMix,
  periodInvoices,
  salesByDay,
  stockRows,
  summarizeInvoices,
  topItems,
  expiringRows,
} from '../lib/selectors'
import { useWorkspace } from '../lib/store'
import type { PaymentMethod, WorkspaceState } from '../lib/types'
import type { VerticalConfig } from '../lib/verticals'

const PAYMENT_COLORS: Record<PaymentMethod, string> = {
  cash: '#145C36',
  fonepay: '#84cc16',
  esewa: '#16a34a',
  khalti: '#7c3aed',
  card: '#0ea5e9',
  credit: '#d97706',
}

function deltaText(now: number, prev: number) {
  if (prev <= 0 && now <= 0) return { text: 'No change', tone: 'flat' as const }
  if (prev <= 0) return { text: 'New today', tone: 'up' as const }
  const pct = ((now - prev) / prev) * 100
  const rounded = Math.round(pct * 10) / 10
  return {
    text: `${rounded >= 0 ? '+' : ''}${rounded}% vs yesterday`,
    tone: rounded > 0 ? ('up' as const) : rounded < 0 ? ('down' as const) : ('flat' as const),
  }
}

export default function Dashboard() {
  const { state, vertical } = useWorkspace()
  if (!state || !vertical) return null
  const lang = state.settings.lang
  const t = (key: string) => translate(lang, key)
  const branch = state.currentBranchId

  const todayInv = periodInvoices(state, 'today', branch)
  const yesterdayKey = toISODate(new Date(Date.now() - 86400000))
  const branchInvoices = filterInvoices(state.invoices, { branch })
  const yesterdayInv = branchInvoices.filter((i) => toISODate(new Date(i.date)) === yesterdayKey)
  const summary = summarizeInvoices(todayInv)
  const ySummary = summarizeInvoices(yesterdayInv)
  const last7 = periodInvoices(state, '7d', branch)
  const mix = paymentMix(last7)
  const todaysSales = salesByDay(branchInvoices, 14)
  const tops = topItems(last7, 5)
  const rows = stockRows(state)
  const low = lowStockRows(rows).slice(0, 4)

  const branchLabel = branch === 'all' ? t('app.branch.all') : branchName(state, branch)
  const bsDate = formatDate(new Date())
  const dateLine = `${branchLabel} · ${bsDate}`

  const recent = [...todayInv].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 6)

  return (
    <div>
      <PageHeader
        eyebrow={`${vertical.name} · ${vertical.eyebrow}`}
        title={t('dashboard.title')}
        subtitle={`${t('dashboard.sub')} · ${dateLine}`}
        actions={
          <>
            <Link to="/app/reports">
              <Button variant="secondary" size="md">
                <TrendingUp className="size-4" />
                {t('app.reports')}
              </Button>
            </Link>
            <Link to="/app/pos">
              <Button size="md">
                <Plus className="size-4" />
                {t('app.newSale')}
              </Button>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t('dashboard.sales')}
          value={npr(summary.gross)}
          icon={<TrendingUp className="size-4" />}
          delta={deltaText(summary.gross, ySummary.gross)}
          tone="brand"
        >
          <Sparkline values={todaysSales.map((d) => d.amount)} width={260} height={44} className="mt-3 h-10 w-full" />
        </StatCard>
        <StatCard
          label={t('dashboard.orders')}
          value={summary.count}
          icon={<ReceiptText className="size-4" />}
          delta={{ text: `${summary.count - ySummary.count >= 0 ? '+' : ''}${summary.count - ySummary.count} vs yesterday`, tone: summary.count >= ySummary.count ? 'up' : 'down' }}
          hint={summary.credit > 0 ? `${npr(summary.credit)} on credit` : 'All settled today'}
        />
        <StatCard
          label={t('dashboard.avg')}
          value={npr(summary.avgTicket)}
          icon={<Wallet className="size-4" />}
          delta={deltaText(summary.avgTicket, ySummary.avgTicket)}
          hint={`${summary.count} bills today`}
        />
        <StatCard
          label={t('dashboard.vat')}
          value={npr(summary.vat)}
          icon={<ReceiptText className="size-4" />}
          hint={`13% VAT · ${state.invoices.filter((i) => !i.cbmsSynced).length} invoices pending CBMS`}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="min-w-0 space-y-4 xl:col-span-2">
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-ink">Sales · last 14 days</h2>
                <p className="mt-0.5 text-xs text-muted">
                  {npr(todaysSales.reduce((s, d) => s + d.amount, 0))} over 14 days · {todaysSales.reduce((s, d) => s + d.count, 0)} bills
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-muted">
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-brand/75" /> Daily sales</span>
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-lime" /> Today</span>
              </div>
            </div>
            <div className="mt-5">
              <BarChart data={todaysSales.map((d) => ({ label: d.label.split(' ')[0], value: d.amount }))} height={176} formatValue={(v) => npr(v)} />
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4">
              <div>
                <h2 className="font-display text-base font-semibold text-ink">{t('dashboard.recent')}</h2>
                <p className="mt-0.5 text-xs text-muted">Bills raised today across {branch === 'all' ? 'all branches' : branchLabel}</p>
              </div>
              <Link to="/app/accounting" className="flex items-center gap-1 text-xs font-medium text-brand hover:underline">
                {t('common.viewAll')} <ArrowRight className="size-3.5" />
              </Link>
            </div>
            {recent.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-muted">No bills yet today — open the POS to create the first one.</div>
            ) : (
              <div className="thin-scroll overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                      <th className="px-5 py-2.5 font-semibold">Invoice</th>
                      <th className="px-3 py-2.5 font-semibold">Customer / order</th>
                      <th className="px-3 py-2.5 font-semibold">Payment</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Total</th>
                      <th className="px-5 py-2.5 text-right font-semibold">VAT sync</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {recent.map((inv) => (
                      <tr key={inv.id} className="transition hover:bg-surface-2/60">
                        <td className="px-5 py-3">
                          <div className="num text-xs font-semibold text-ink">{inv.number}</div>
                          <div className="num mt-0.5 text-[11px] text-muted">{formatTime(inv.date)}</div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="text-xs font-medium text-ink">{inv.customerName ?? 'Walk-in'}</div>
                          <div className="mt-0.5 text-[11px] text-muted">{inv.orderType ?? 'Counter'}{inv.tableId ? ` · ${inv.tableId.replace('t-', 'Table ')}` : ''}</div>
                        </td>
                        <td className="px-3 py-3">
                          <Badge tone={inv.paymentMethod === 'credit' ? 'warn' : inv.paymentMethod === 'cash' ? 'neutral' : 'info'}>
                            {PAYMENT_SHORT[inv.paymentMethod]}
                          </Badge>
                        </td>
                        <td className="num px-3 py-3 text-right text-xs font-semibold text-ink">{npr(inv.total)}</td>
                        <td className="px-5 py-3 text-right">
                          {inv.cbmsSynced ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ok"><CheckCircle2 className="size-3.5" /> Synced</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-warn"><AlertTriangle className="size-3.5" /> Pending</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          <VerticalToday state={state} vertical={vertical} />

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-ink">Payment mix</h2>
              <span className="text-[11px] text-muted">Last 7 days</span>
            </div>
            <div className="mt-4 flex items-center gap-5">
              <Donut
                size={132}
                thickness={16}
                segments={mix.map((m) => ({ label: m.method, value: m.amount, color: PAYMENT_COLORS[m.method] }))}
                centerTop={nprCompact(last7.reduce((s, i) => s + i.total, 0)).replace('NPR ', '')}
                centerBottom="7-day sales"
              />
              <div className="min-w-0 flex-1 space-y-2">
                {mix.slice(0, 5).map((m) => (
                  <div key={m.method} className="flex items-center gap-2 text-xs">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: PAYMENT_COLORS[m.method] }} />
                    <span className="min-w-0 flex-1 truncate text-ink-soft">{PAYMENT_SHORT[m.method]}</span>
                    <span className="num text-muted">{m.pct}%</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-ink">{t('dashboard.topItems')}</h2>
              <span className="text-[11px] text-muted">7 days</span>
            </div>
            <div className="mt-4">
              {tops.length > 0 ? (
                <HBarList
                  items={tops.map((x) => ({ label: `${x.name} · ×${x.qty}`, value: x.revenue, display: nprCompact(x.revenue) }))}
                />
              ) : (
                <p className="text-xs text-muted">No sales in the last 7 days.</p>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-ink">{t('dashboard.lowStock')}</h2>
              <Link to="/app/inventory" className="text-xs font-medium text-brand hover:underline">
                {t('common.viewAll')}
              </Link>
            </div>
            {low.length === 0 ? (
              <p className="mt-3 text-xs text-muted">All stock levels look healthy.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {low.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-2 rounded-xl bg-surface-2 px-3 py-2">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-ink">{r.name}</div>
                      <div className="num text-[10px] text-muted">
                        {r.stock} {r.unit} left · reorder at {r.reorderLevel}
                      </div>
                    </div>
                    <Badge tone={r.stock <= 0 ? 'danger' : 'warn'}>{r.stock <= 0 ? 'Out' : 'Low'}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}

function VerticalToday({ state, vertical }: { state: WorkspaceState; vertical: VerticalConfig }) {
  const navigate = useNavigate()
  const branch = state.currentBranchId

  if (vertical.id === 'restaurant') {
    const tickets = kdsTickets(state, branch)
    const tables = state.tables
    const occupied = tables.filter((t) => t.status === 'occupied').length
    const reserved = tables.filter((t) => t.status === 'reserved').length
    return (
      <Card className="p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-lime text-lime-ink"><ChefHat className="size-4" /></span>
            <div>
              <h2 className="font-display text-sm font-semibold text-ink">Kitchen & floor</h2>
              <p className="text-[11px] text-muted">{occupied} occupied · {reserved} reserved · {tables.length - occupied - reserved} free</p>
            </div>
          </div>
          <button type="button" onClick={() => navigate('/app/operations')} className="text-xs font-medium text-brand hover:underline">Open</button>
        </div>
        <div className="mt-3 space-y-1.5">
          {tickets.slice(0, 3).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => navigate('/app/operations')}
              className="flex w-full items-center justify-between gap-2 rounded-xl bg-surface-2 px-3 py-2 text-left transition hover:bg-brand-soft"
            >
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-ink">
                  {t.customerName ?? 'Walk-in'} · {t.tableId ? t.tableId.replace('t-', 'Table ') : t.orderType}
                </div>
                <div className="truncate text-[10px] text-muted">{t.lines.map((l) => `${l.name} ×${l.qty}`).join(' · ')}</div>
              </div>
              <Badge tone={t.kdsStatus === 'new' ? 'warn' : t.kdsStatus === 'preparing' ? 'info' : 'success'}>{t.kdsStatus}</Badge>
            </button>
          ))}
          {tickets.length === 0 && <p className="rounded-xl bg-surface-2 px-3 py-4 text-center text-xs text-muted">No active kitchen tickets. New dine-in orders appear here.</p>}
        </div>
      </Card>
    )
  }

  if (vertical.id === 'salon') {
    const today = bookingsForToday(state, 'appointment')
    const next = today.filter((b) => b.status !== 'completed').slice(0, 4)
    return (
      <Card className="p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-lime text-lime-ink"><CalendarDays className="size-4" /></span>
            <div>
              <h2 className="font-display text-sm font-semibold text-ink">Today’s appointments</h2>
              <p className="text-[11px] text-muted">{today.length} booked · {today.filter((b) => b.status === 'completed').length} done</p>
            </div>
          </div>
          <button type="button" onClick={() => navigate('/app/operations')} className="text-xs font-medium text-brand hover:underline">Open</button>
        </div>
        <div className="mt-3 space-y-1.5">
          {next.map((b) => (
            <div key={b.id} className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2">
              <span className="num w-9 shrink-0 text-[11px] font-semibold text-brand">{b.time}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-medium text-ink">{b.customerName}</div>
                <div className="truncate text-[10px] text-muted">{b.serviceName} · {b.staffName}</div>
              </div>
              <Badge tone={b.status === 'in-progress' ? 'lime' : 'neutral'}>{b.status}</Badge>
            </div>
          ))}
          {next.length === 0 && <p className="rounded-xl bg-surface-2 px-3 py-4 text-center text-xs text-muted">All appointments for today are done.</p>}
        </div>
      </Card>
    )
  }

  if (vertical.id === 'hotel') {
    const rooms = state.rooms
    const count = (s: string) => rooms.filter((r) => r.status === s).length
    const arrivals = bookingsForToday(state, 'stay').filter((b) => b.status === 'upcoming')
    return (
      <Card className="p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-lime text-lime-ink"><BedDouble className="size-4" /></span>
            <div>
              <h2 className="font-display text-sm font-semibold text-ink">Front desk</h2>
              <p className="text-[11px] text-muted">{count('occupied')} occupied · {count('available')} available · {arrivals.length} arrivals</p>
            </div>
          </div>
          <button type="button" onClick={() => navigate('/app/operations')} className="text-xs font-medium text-brand hover:underline">Open</button>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
          {[
            ['Available', count('available'), 'bg-ok/10 text-ok'],
            ['Occupied', count('occupied'), 'bg-danger/10 text-danger'],
            ['Cleaning', count('cleaning'), 'bg-warn/10 text-warn'],
            ['Reserved', count('reserved'), 'bg-brand-soft text-brand'],
          ].map(([label, val, tone]) => (
            <div key={label as string} className={cn('rounded-xl px-1.5 py-2.5', tone as string)}>
              <div className="num font-display text-base font-semibold">{val}</div>
              <div className="text-[9px] font-medium">{label}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 space-y-1.5">
          {arrivals.slice(0, 3).map((b) => (
            <div key={b.id} className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2 text-xs">
              <span className="min-w-0 truncate font-medium text-ink">{b.customerName} · Room {b.roomName}</span>
              <span className="num shrink-0 text-muted">{b.time}</span>
            </div>
          ))}
        </div>
      </Card>
    )
  }

  if (vertical.id === 'gym') {
    const counts = membershipCounts(state.customers)
    const classes = bookingsForToday(state, 'class')
    const renewals = state.customers.filter((c) => c.membership && c.membership.status !== 'active').slice(0, 3)
    return (
      <Card className="p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-lime text-lime-ink"><Users className="size-4" /></span>
            <div>
              <h2 className="font-display text-sm font-semibold text-ink">Memberships</h2>
              <p className="text-[11px] text-muted">{counts.active} active · {counts.expiring} expiring · {counts.expired} lapsed</p>
            </div>
          </div>
          <button type="button" onClick={() => navigate('/app/operations')} className="text-xs font-medium text-brand hover:underline">Open</button>
        </div>
        <div className="mt-3 space-y-1.5">
          {renewals.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-2 rounded-xl bg-surface-2 px-3 py-2">
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-ink">{c.name}</div>
                <div className="truncate text-[10px] text-muted">{c.membership?.plan} · until {c.membership?.expiresAt}</div>
              </div>
              <Badge tone={c.membership?.status === 'expired' ? 'danger' : 'warn'}>{c.membership?.status}</Badge>
            </div>
          ))}
        </div>
        <div className="mt-3 border-t border-line pt-2.5 text-[11px] text-muted">
          {classes.filter((c) => c.status !== 'completed').length} classes still to run today
        </div>
      </Card>
    )
  }

  if (vertical.id === 'pharmacy') {
    const soon = expiringRows(stockRows(state), 60).slice(0, 4)
    return (
      <Card className="p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-lime text-lime-ink"><AlertTriangle className="size-4" /></span>
            <div>
              <h2 className="font-display text-sm font-semibold text-ink">Expiry radar</h2>
              <p className="text-[11px] text-muted">{soon.length} batches due within 60 days</p>
            </div>
          </div>
          <button type="button" onClick={() => navigate('/app/inventory')} className="text-xs font-medium text-brand hover:underline">Open</button>
        </div>
        <div className="mt-3 space-y-1.5">
          {soon.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-2 rounded-xl bg-surface-2 px-3 py-2">
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-ink">{r.name}</div>
                <div className="truncate text-[10px] text-muted">Batch {r.batch} · {r.stock} {r.unit}</div>
              </div>
              <Badge tone="warn">{formatDate(r.expiryDate!)}</Badge>
            </div>
          ))}
          {soon.length === 0 && <p className="rounded-xl bg-surface-2 px-3 py-4 text-center text-xs text-muted">No batches expiring in the next 60 days.</p>}
        </div>
      </Card>
    )
  }

  // Retail
  const low = lowStockRows(stockRows(state)).slice(0, 4)
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-lg bg-lime text-lime-ink"><AlertTriangle className="size-4" /></span>
          <div>
            <h2 className="font-display text-sm font-semibold text-ink">Reorder list</h2>
            <p className="text-[11px] text-muted">{low.length} products at or below reorder level</p>
          </div>
        </div>
        <button type="button" onClick={() => navigate('/app/inventory')} className="text-xs font-medium text-brand hover:underline">Open</button>
      </div>
      <div className="mt-3 space-y-1.5">
        {low.map((r) => (
          <div key={r.id} className="flex items-center justify-between gap-2 rounded-xl bg-surface-2 px-3 py-2">
            <div className="min-w-0">
              <div className="truncate text-xs font-medium text-ink">{r.name}</div>
              <div className="num text-[10px] text-muted">{r.stock} {r.unit} left · reorder at {r.reorderLevel}</div>
            </div>
            <span className="num rounded-full bg-warn/10 px-2 py-0.5 text-[10px] font-semibold text-warn">{percentage(r.stock, r.reorderLevel)}%</span>
          </div>
        ))}
        {low.length === 0 && <p className="rounded-xl bg-surface-2 px-3 py-4 text-center text-xs text-muted">All products are above reorder level.</p>}
      </div>
    </Card>
  )
}
