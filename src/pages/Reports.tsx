import { useState } from 'react'
import { Download, ReceiptText, TrendingUp, Users, Wallet } from 'lucide-react'
import { BarChart, Donut, HBarList } from '../components/charts'
import { Button, Card, PageHeader, Segmented, StatCard } from '../components/ui'
import { formatDate, formatTime, npr, nprCompact, PAYMENT_SHORT, percentage } from '../lib/format'
import { translate } from '../lib/i18n'
import {
  branchName,
  categoryMix,
  filterInvoices,
  hourlySales,
  paymentMix,
  periodCreditNotes,
  periodInvoices,
  salesByDay,
  summarizeInvoices,
  topCustomers,
  topItems,
  type Period,
} from '../lib/selectors'
import { useWorkspace } from '../lib/store'
import type { PaymentMethod } from '../lib/types'

const PAYMENT_COLORS: Record<PaymentMethod, string> = {
  cash: '#213E75',
  fonepay: '#F1B53F',
  esewa: '#C3512E',
  khalti: '#6B7DB3',
  card: '#2E7D5B',
  credit: '#9C6416',
}

const PERIOD_LABELS: Record<Period, string> = { today: 'Today', '7d': 'Last 7 days', '30d': 'Last 30 days' }

function csvCell(value: string | number) {
  return `"${String(value).replace(/"/g, '""')}"`
}

export default function Reports() {
  const { state, vertical, toast } = useWorkspace()
  const [period, setPeriod] = useState<Period>('30d')
  if (!state || !vertical) return null
  const lang = state.settings.lang
  const t = (key: string) => translate(lang, key)
  const branch = state.currentBranchId
  const now = new Date()

  const invoices = periodInvoices(state, period, branch, now)
  const returns = periodCreditNotes(state, period, branch, now)
  const base = summarizeInvoices(invoices)
  const returnSubtotal = returns.reduce((x, r) => x + r.subtotal, 0)
  const returnVat = returns.reduce((x, r) => x + r.vat, 0)
  const returnTotal = returns.reduce((x, r) => x + r.total, 0)
  const returnCogs = returns.reduce((x, r) => x + (r.restock ? r.lines.reduce((y, l) => y + l.qty * l.cost, 0) : 0), 0)
  const netSalesAdj = base.netSales - returnSubtotal
  const grossProfitAdj = netSalesAdj - (base.cogs - returnCogs)
  const grossAdj = base.gross - returnTotal
  const summary = {
    ...base,
    gross: grossAdj,
    vat: base.vat - returnVat,
    netSales: netSalesAdj,
    grossProfit: grossProfitAdj,
    avgTicket: base.count ? grossAdj / base.count : 0,
  }
  const branchInvoices = filterInvoices(state.invoices, { branch })
  const mix = paymentMix(invoices)
  const tops = topItems(invoices, 6)
  const customers = topCustomers(invoices, 5)
  const categories = categoryMix(state, invoices)

  const trendData =
    period === 'today'
      ? hourlySales(branchInvoices, now).map((h) => ({ label: h.label, value: h.amount }))
      : salesByDay(branchInvoices, period === '7d' ? 7 : 30, now).map((d, i, arr) => ({
          label: period === '30d' && i % 4 !== 0 && i !== arr.length - 1 ? '' : d.label.split(' ')[0],
          value: d.amount,
        }))

  const branchRows = state.branches.map((b) => {
    const inv = periodInvoices(state, period, b.id, now)
    const sum = summarizeInvoices(inv)
    const ret = periodCreditNotes(state, period, b.id, now).reduce((x, r) => x + r.total, 0)
    return { id: b.id, name: b.name, count: sum.count, gross: sum.gross - ret }
  })
  const maxBranch = Math.max(...branchRows.map((b) => b.gross), 1)

  const exportCsv = () => {
    const header = ['Invoice', 'Date', 'Branch', 'Customer', 'Order type', 'Payment', 'Subtotal', 'Discount', 'VAT', 'Total', 'CBMS synced']
    const rows = invoices
      .slice()
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .map((inv) => [
        inv.number,
        inv.date,
        branchName(state, inv.branchId),
        inv.customerName ?? 'Walk-in',
        inv.orderType ?? 'Counter',
        PAYMENT_SHORT[inv.paymentMethod],
        inv.subtotal,
        inv.discount,
        inv.vat,
        inv.total,
        inv.cbmsSynced ? 'yes' : 'pending',
      ])
    for (const cn of returns) {
      rows.push([
        cn.number,
        cn.date,
        branchName(state, cn.branchId),
        cn.customerName ?? 'Walk-in',
        'Credit note',
        'Return',
        -cn.subtotal,
        0,
        -cn.vat,
        -cn.total,
        'n/a',
      ])
    }
    const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `khatalaya-${state.verticalId}-sales-${period}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast(`Exported ${invoices.length} invoices to CSV.`, 'success')
  }

  const branchLabel = branch === 'all' ? t('app.branch.all') : branchName(state, branch)

  return (
    <div>
      <PageHeader
        eyebrow={`${vertical.name} · ${branchLabel}`}
        title={t('reports.title')}
        subtitle={`${t('reports.sub')} · ${PERIOD_LABELS[period]}`}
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
            <Button size="md" variant="secondary" onClick={exportCsv}>
              <Download className="size-4" /> {t('common.export')}
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Gross sales" value={npr(summary.gross)} icon={<TrendingUp className="size-4" />} hint={`${summary.count} bills${returns.length ? ` · net of ${returns.length} return${returns.length === 1 ? '' : 's'}` : ''}`} tone="brand" />
        <StatCard label="Net sales (excl. VAT)" value={npr(summary.netSales)} icon={<Wallet className="size-4" />} hint={`VAT collected ${npr(summary.vat)}`} />
        <StatCard label="Gross profit" value={npr(summary.grossProfit)} icon={<ReceiptText className="size-4" />} hint={`${percentage(summary.grossProfit, summary.netSales)}% margin`} />
        <StatCard label="Average ticket" value={npr(summary.avgTicket)} icon={<Users className="size-4" />} hint={`Discounts ${npr(summary.discounts)}`} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-ink">Sales trend</h2>
              <p className="mt-0.5 text-xs text-muted">
                {period === 'today' ? 'Hourly sales today' : `Daily sales · ${PERIOD_LABELS[period].toLowerCase()}`} · {npr(summary.gross)}
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-muted">
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-brand/75" /> Sales</span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-lime" /> Latest</span>
            </div>
          </div>
          <div className="mt-5">
            <BarChart data={trendData} height={190} formatValue={(v) => npr(v)} />
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-ink">Payment mix</h2>
            <span className="text-[11px] text-muted">{PERIOD_LABELS[period]}</span>
          </div>
          <div className="mt-4 flex items-center gap-5">
            <Donut
              size={140}
              thickness={17}
              segments={mix.map((m) => ({ label: m.method, value: m.amount, color: PAYMENT_COLORS[m.method] }))}
              centerTop={nprCompact(summary.gross).replace('NPR ', '')}
              centerBottom="gross sales"
            />
            <div className="min-w-0 flex-1 space-y-2">
              {mix.map((m) => (
                <div key={m.method} className="flex items-center gap-2 text-xs">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: PAYMENT_COLORS[m.method] }} />
                  <span className="min-w-0 flex-1 truncate text-ink-soft">{PAYMENT_SHORT[m.method]}</span>
                  <span className="num text-muted">{m.pct}%</span>
                </div>
              ))}
              {mix.length === 0 && <span className="text-xs text-muted">No payments in this period.</span>}
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-ink">{t('dashboard.topItems')}</h2>
            <span className="text-[11px] text-muted">{PERIOD_LABELS[period]}</span>
          </div>
          <div className="mt-4">
            {tops.length > 0 ? (
              <HBarList items={tops.map((x) => ({ label: `${x.name} · ×${x.qty}`, value: x.revenue, display: nprCompact(x.revenue) }))} />
            ) : (
              <p className="text-xs text-muted">No sales in this period.</p>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-ink">Top {vertical.customerLabel.toLowerCase()}</h2>
            <span className="text-[11px] text-muted">By spend</span>
          </div>
          <div className="mt-4 space-y-2">
            {customers.map((c, i) => (
              <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl bg-surface-2/60 px-3 py-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="num grid size-6 shrink-0 place-items-center rounded-full bg-surface text-[10px] font-semibold text-muted">{i + 1}</span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-ink">{c.name}</div>
                    <div className="num text-[10px] text-muted">{c.visits} visits · avg {npr(c.total / c.visits)}</div>
                  </div>
                </div>
                <span className="num shrink-0 text-xs font-semibold text-ink">{npr(c.total)}</span>
              </div>
            ))}
            {customers.length === 0 && <p className="text-xs text-muted">No customer sales in this period.</p>}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-ink">Category mix</h2>
            <span className="text-[11px] text-muted">Share of sales</span>
          </div>
          <div className="mt-4">
            {categories.length > 0 ? (
              <HBarList
                items={categories.slice(0, 6).map((c) => ({
                  label: c.category,
                  value: c.amount,
                  display: `${nprCompact(c.amount)} · ${c.pct}%`,
                  color: 'var(--brand)',
                }))}
              />
            ) : (
              <p className="text-xs text-muted">No category sales in this period.</p>
            )}
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-ink">Peak hours today</h2>
              <p className="mt-0.5 text-xs text-muted">Sales by hour across {branchLabel.toLowerCase()}</p>
            </div>
          </div>
          <div className="mt-5">
            <BarChart
              data={hourlySales(
                period === 'today' ? invoices : filterInvoices(state.invoices, { branch }),
                now,
              ).map((h) => ({ label: h.label, value: h.amount }))}
              height={150}
              formatValue={(v) => npr(v)}
            />
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-ink">Branch comparison</h2>
            <span className="text-[11px] text-muted">{PERIOD_LABELS[period]}</span>
          </div>
          <div className="mt-4 space-y-3">
            {branchRows.map((b) => (
              <div key={b.id}>
                <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-ink">{b.name}</span>
                  <span className="num shrink-0 text-muted">{npr(b.gross)} · {b.count} bills</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                  <div
                    className={b.id === branch ? 'h-full rounded-full bg-brand' : 'h-full rounded-full bg-brand/45'}
                    style={{ width: `${Math.max(2, (b.gross / maxBranch) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 border-t border-line pt-3 text-[10px] leading-relaxed text-muted">
            Comparing {formatDate(now)} · branch filters apply to reports above; this panel always shows all branches.
          </p>
        </Card>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-line-strong bg-surface/50 px-4 py-3 text-[11px] text-muted">
        <span>Showing {invoices.length} bills from {formatDate(period === 'today' ? now : invoices.length > 0 ? new Date(Math.min(...invoices.map((i) => new Date(i.date).getTime()))) : now)} to {formatDate(now)}</span>
        <span className="flex items-center gap-1.5">Latest bill {invoices.length > 0 ? formatTime([...invoices].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0].date) : '—'}</span>
      </div>
    </div>
  )
}
