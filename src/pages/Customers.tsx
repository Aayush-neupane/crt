import { useMemo, useState } from 'react'
import {
  ArrowRight,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Send,
  Star,
  Users,
  Wallet,
} from 'lucide-react'
import {
  Avatar,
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
} from '../components/ui'
import { cn, formatDate, formatDateTime, npr, PAYMENT_SHORT } from '../lib/format'
import { translate } from '../lib/i18n'
import { creditLedger, customerStats, membershipCounts } from '../lib/selectors'
import { useWorkspace } from '../lib/store'
import type { Customer } from '../lib/types'

type Filter = 'all' | 'udhaaro' | 'loyal' | 'members'

export default function Customers() {
  const { state, vertical, addCustomer, recordCreditPayment, sendReminder, renewMembership, toast } = useWorkspace()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [address, setAddress] = useState('')
  const [creditLimit, setCreditLimit] = useState('5000')
  const [tags, setTags] = useState('')
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState<'cash' | 'fonepay' | 'bank'>('cash')

  const stats = useMemo(() => (state ? customerStats(state) : new Map()), [state])
  if (!state || !vertical) return null
  const lang = state.settings.lang
  const t = (key: string) => translate(lang, key)

  const customers = state.customers
  const selected = selectedId ? customers.find((c) => c.id === selectedId) ?? null : null
  const totalOutstanding = customers.reduce((s, c) => s + c.creditBalance, 0)
  const totalPoints = customers.reduce((s, c) => s + c.points, 0)
  const withUdhaaro = customers.filter((c) => c.creditBalance > 0).length
  const members = membershipCounts(customers)

  const q = query.trim().toLowerCase()
  const filtered = customers.filter((c) => {
    if (filter === 'udhaaro' && c.creditBalance <= 0) return false
    if (filter === 'loyal' && c.points < 250) return false
    if (filter === 'members' && !c.membership) return false
    if (!q) return true
    return c.name.toLowerCase().includes(q) || c.phone.includes(q) || (c.tags ?? []).some((tg) => tg.toLowerCase().includes(q))
  })

  const openAdd = () => {
    setName('')
    setPhone('')
    setEmail('')
    setAddress('')
    setCreditLimit('5000')
    setTags('')
    setAddOpen(true)
  }

  const saveCustomer = async () => {
    if (!name.trim() || !phone.trim()) {
      toast('Name and phone are required.', 'error')
      return
    }
    const ok = await addCustomer({
      name,
      phone,
      email: email.trim() || undefined,
      address: address.trim() || undefined,
      creditLimit: Number(creditLimit) || 0,
      tags: tags
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
    })
    if (ok) setAddOpen(false)
  }

  const submitPayment = async () => {
    if (!selected) return
    const amount = Number(payAmount)
    if (!(amount > 0)) {
      toast('Enter a payment amount greater than zero.', 'error')
      return
    }
    const ok = await recordCreditPayment(selected.id, amount, payMethod)
    if (ok) setPayAmount('')
  }

  const reminder = async (c: Customer) => {
    await sendReminder(c.id)
  }

  const renew = async (c: Customer) => {
    await renewMembership(c.id, 30)
  }

  const ledger = selected ? creditLedger(state, selected.id) : []
  const selectedInvoices = selected
    ? state.invoices
        .filter((i) => i.customerId === selected.id)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 6)
    : []
  const selStats = selected ? stats.get(selected.id) : undefined

  return (
    <div>
      <PageHeader
        eyebrow={`${vertical.name} · ${vertical.customerLabel}`}
        title={vertical.customerLabel}
        subtitle={t('customers.sub')}
        actions={
          <Button size="md" onClick={openAdd}>
            <Plus className="size-4" /> Add {vertical.customerLabel.toLowerCase().replace(/s$/, '')}
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={vertical.customerLabel} value={customers.length} icon={<Users className="size-4" />} hint={`${withUdhaaro} with udhaaro`} />
        <StatCard label="Outstanding udhaaro" value={npr(totalOutstanding)} icon={<Wallet className="size-4" />} hint="Across all khata" tone={totalOutstanding > 0 ? 'brand' : 'default'} />
        <StatCard label="Loyalty points" value={totalPoints.toLocaleString('en-IN')} icon={<Star className="size-4" />} hint="1 point per NPR 100" />
        {vertical.modules.memberships ? (
          <StatCard label="Memberships" value={members.active + members.expiring} icon={<Users className="size-4" />} hint={`${members.expiring} expiring · ${members.expired} lapsed`} />
        ) : (
          <StatCard label="Repeat customers" value={[...stats.values()].filter((s) => s.visits > 1).length} icon={<Star className="size-4" />} hint="Two or more visits" />
        )}
      </div>

      <Card className="mt-4 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, phone or tag…"
              className="h-9 w-full rounded-xl border border-line bg-surface pl-8 pr-3 text-xs text-ink outline-none placeholder:text-muted/65 focus:border-brand"
            />
          </div>
          <Segmented
            value={filter}
            onChange={setFilter}
            size="sm"
            options={[
              { value: 'all', label: `All (${customers.length})` },
              { value: 'udhaaro', label: `Udhaaro (${withUdhaaro})` },
              { value: 'loyal', label: 'Loyal' },
              ...(vertical.modules.memberships ? [{ value: 'members' as Filter, label: `Members (${members.total})` }] : []),
            ]}
          />
        </div>

        {filtered.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={<Users className="size-4" />} title="No customers match" description="Try a different search or add a new customer." action={<Button size="sm" onClick={openAdd}>Add customer</Button>} />
          </div>
        ) : (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[840px] text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-2/50 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                  <th className="px-4 py-2.5 font-semibold">{vertical.customerLabel.replace(/s$/, '')}</th>
                  <th className="px-3 py-2.5 font-semibold">Tags</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Visits</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Total spent</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Udhaaro</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Points</th>
                  <th className="px-3 py-2.5 font-semibold">Last visit</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((c) => {
                  const st = stats.get(c.id)
                  const critical = c.creditBalance > 0 && c.creditBalance >= c.creditLimit * 0.8
                  return (
                    <tr key={c.id} className="cursor-pointer transition hover:bg-surface-2/50" onClick={() => setSelectedId(c.id)}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={c.name} />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-ink">{c.name}</div>
                            <div className="num truncate text-[10px] text-muted">{c.phone}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1">
                          {(c.tags ?? []).slice(0, 2).map((tag) => (
                            <Badge key={tag} tone={tag === 'VIP' || tag === 'Bridal' ? 'lime' : 'neutral'}>{tag}</Badge>
                          ))}
                          {c.membership && <Badge tone={c.membership.status === 'expired' ? 'danger' : c.membership.status === 'expiring' ? 'warn' : 'info'}>{c.membership.status}</Badge>}
                        </div>
                      </td>
                      <td className="num px-3 py-3 text-right text-xs text-ink-soft">{st?.visits ?? 0}</td>
                      <td className="num px-3 py-3 text-right text-xs font-medium text-ink">{npr(st?.totalSpent ?? 0)}</td>
                      <td className={cn('num px-3 py-3 text-right text-xs font-semibold', c.creditBalance > 0 ? (critical ? 'text-danger' : 'text-warn') : 'text-muted')}>
                        {npr(c.creditBalance)}
                      </td>
                      <td className="num px-3 py-3 text-right text-xs text-ink-soft">{c.points}</td>
                      <td className="px-3 py-3 text-xs text-muted">{st?.lastVisit ? formatDate(st.lastVisit, { day: 'numeric', month: 'short' }) : '—'}</td>
                      <td className="px-4 py-3 text-right">
                        <ArrowRight className="ml-auto size-3.5 text-muted" />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add customer modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={`Add ${vertical.customerLabel.toLowerCase().replace(/s$/, '')}`}
        subtitle="Available instantly at POS and for udhaaro sales"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={() => void saveCustomer()} disabled={!name.trim() || !phone.trim()}>Save customer</Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Full name">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sita Gurung" maxLength={60} />
            </Field>
            <Field label="Phone">
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+977 98XXXXXXXX" maxLength={20} />
            </Field>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Email (optional)">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
            </Field>
            <Field label="Credit limit (NPR)">
              <Input type="number" min={0} step={500} value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} />
            </Field>
          </div>
          <Field label="Address (optional)">
            <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Ward, municipality, district" />
          </Field>
          <Field label="Tags (comma separated)" hint="e.g. Regular, VIP, Office lunch">
            <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Regular, VIP" />
          </Field>
        </div>
      </Modal>

      {/* Customer detail modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => {
          setSelectedId(null)
          setPayAmount('')
        }}
        title={
          selected ? (
            <span className="flex items-center gap-2.5">
              <Avatar name={selected.name} />
              {selected.name}
            </span>
          ) : (
            ''
          )
        }
        subtitle={selected ? `${selected.phone}${selected.email ? ` · ${selected.email}` : ''}` : undefined}
        size="lg"
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(selected.tags ?? []).map((tag) => (
                <Badge key={tag} tone="neutral">{tag}</Badge>
              ))}
              {selected.address && (
                <span className="text-[11px] text-muted">{selected.address}</span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-line bg-surface-2/50 p-3">
                <div className="text-[10px] font-medium text-muted">Total spent</div>
                <div className="num mt-1 font-display text-base font-semibold text-ink">{npr(selStats?.totalSpent ?? 0)}</div>
              </div>
              <div className="rounded-xl border border-line bg-surface-2/50 p-3">
                <div className="text-[10px] font-medium text-muted">Visits</div>
                <div className="num mt-1 font-display text-base font-semibold text-ink">{selStats?.visits ?? 0}</div>
              </div>
              <div className="rounded-xl border border-line bg-surface-2/50 p-3">
                <div className="text-[10px] font-medium text-muted">Loyalty points</div>
                <div className="num mt-1 font-display text-base font-semibold text-ink">{selected.points}</div>
              </div>
            </div>

            {selected.membership && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand/20 bg-brand-soft/60 px-3.5 py-3">
                <div>
                  <div className="text-xs font-semibold text-ink">{selected.membership.plan}</div>
                  <div className="mt-0.5 text-[11px] text-muted">Expires {formatDate(selected.membership.expiresAt)}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={selected.membership.status === 'active' ? 'success' : selected.membership.status === 'expiring' ? 'warn' : 'danger'}>
                    {selected.membership.status}
                  </Badge>
                  <Button size="sm" variant="secondary" onClick={() => void renew(selected)}>Renew +30d</Button>
                </div>
              </div>
            )}

            {/* Udhaaro khata */}
            <div className="rounded-2xl border border-line p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-ink">Udhaaro khata</div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className={cn('num font-display text-2xl font-semibold tracking-tight', selected.creditBalance > 0 ? 'text-warn' : 'text-ink')}>
                      {npr(selected.creditBalance)}
                    </span>
                    <span className="text-[11px] text-muted">outstanding of {npr(selected.creditLimit)} limit</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="secondary" disabled={selected.creditBalance <= 0} onClick={() => void reminder(selected)}>
                    <MessageCircle className="size-3.5" /> Remind
                  </Button>
                </div>
              </div>
              {selected.lastReminderAt && (
                <div className="mt-1.5 text-[10px] text-muted">Last reminder {formatDateTime(selected.lastReminderAt)}</div>
              )}

              {selected.creditBalance > 0 && (
                <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_130px_auto] sm:items-end">
                  <Field label="Payment amount (NPR)">
                    <Input type="number" min={0} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} placeholder={String(Math.round(selected.creditBalance))} />
                  </Field>
                  <Field label="Method">
                    <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value as 'cash' | 'fonepay' | 'bank')}>
                      <option value="cash">Cash</option>
                      <option value="fonepay">FonePay</option>
                      <option value="bank">Bank</option>
                    </Select>
                  </Field>
                  <Button onClick={() => void submitPayment()} disabled={!(Number(payAmount) > 0)} className="h-10">
                    <Send className="size-3.5" /> Receive
                  </Button>
                </div>
              )}

              {ledger.length > 0 && (
                <div className="mt-3 divide-y divide-line rounded-xl border border-line">
                  {ledger.slice(0, 5).map((entry) => (
                    <div key={entry.id} className="flex items-center justify-between gap-3 px-3 py-2 text-[11px]">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-ink">{entry.description}</div>
                        <div className="text-[10px] text-muted">{formatDateTime(entry.date)}</div>
                      </div>
                      <span className={cn('num shrink-0 font-semibold', entry.debit > 0 ? 'text-warn' : 'text-ok')}>
                        {entry.debit > 0 ? `+ ${npr(entry.debit)}` : `− ${npr(entry.credit)}`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <div className="text-xs font-semibold text-ink">Recent purchases</div>
                <span className="text-[11px] text-muted">{selectedInvoices.length} shown</span>
              </div>
              {selectedInvoices.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line-strong px-3 py-5 text-center text-xs text-muted">No purchases yet.</div>
              ) : (
                <div className="divide-y divide-line rounded-xl border border-line">
                  {selectedInvoices.map((inv) => (
                    <div key={inv.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs">
                      <div className="min-w-0">
                        <div className="num font-semibold text-ink">{inv.number}</div>
                        <div className="truncate text-[10px] text-muted">
                          {formatDateTime(inv.date)} · {inv.lines.map((l) => `${l.name} ×${l.qty}`).join(', ')}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="num font-semibold text-ink">{npr(inv.total)}</div>
                        <div className="text-[10px] text-muted">{PAYMENT_SHORT[inv.paymentMethod]}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted">
              <span className="flex items-center gap-1.5"><Phone className="size-3.5" /> {selected.phone}</span>
              {selected.email && <span className="flex items-center gap-1.5"><Mail className="size-3.5" /> {selected.email}</span>}
              <span>Joined {formatDate(selected.joinedAt)}</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
