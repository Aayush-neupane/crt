import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  Ban,
  Building2,
  CheckCircle2,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react'
import { Logo } from '../components/Logo'
import { Badge, Button, Input, PageHeader, SegmentedTabs, StatCard } from '../components/ui'
import { apiDelete, apiGet, apiPatch, apiPost, errorMessage } from '../lib/api'
import { cn, formatDate, formatDateTime, npr, nprCompact } from '../lib/format'
import { useWorkspace } from '../lib/store'
import type { AdminActivity, AdminOrganization, AdminSummary, AdminUser } from '../lib/store'
import { VERTICALS } from '../lib/verticals'
import type { VerticalId } from '../lib/types'

type Tab = 'workspaces' | 'people' | 'activity'
type OrgFilter = 'all' | 'live' | 'demo' | 'suspended'

export default function Admin() {
  const navigate = useNavigate()
  const { authStatus, user, isAdmin, isDemo, state, logout, toast } = useWorkspace()
  const [summary, setSummary] = useState<AdminSummary | null>(null)
  const [orgs, setOrgs] = useState<AdminOrganization[]>([])
  const [users, setUsers] = useState<AdminUser[]>([])
  const [activity, setActivity] = useState<AdminActivity[]>([])
  const [tab, setTab] = useState<Tab>('workspaces')
  const [filter, setFilter] = useState<OrgFilter>('all')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [cleanupBusy, setCleanupBusy] = useState(false)
  const [loadError, setLoadError] = useState('')

  const loadAll = useCallback(
    async (quiet = false) => {
      if (!quiet) setLoading(true)
      else setRefreshing(true)
      setLoadError('')
      try {
        const [overview, orgRes, userRes, actRes] = await Promise.all([
          apiGet<AdminSummary>('/admin/overview'),
          apiGet<{ organizations: AdminOrganization[] }>(`/admin/organizations?filter=${filter}&q=${encodeURIComponent(query.trim())}`),
          apiGet<{ users: AdminUser[] }>(`/admin/users?q=${encodeURIComponent(query.trim())}`),
          apiGet<{ activity: AdminActivity[] }>('/admin/activity'),
        ])
        setSummary(overview)
        setOrgs(orgRes.organizations)
        setUsers(userRes.users)
        setActivity(actRes.activity)
      } catch (err) {
        const message = errorMessage(err)
        setLoadError(message)
        toast(message, 'error')
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [filter, query, toast],
  )

  useEffect(() => {
    if (authStatus !== 'authenticated' || !isAdmin) return
    const timer = window.setTimeout(() => void loadAll(true), 120)
    return () => window.clearTimeout(timer)
  }, [authStatus, isAdmin, loadAll])

  const toggleSuspend = async (org: AdminOrganization) => {
    const next = !org.suspendedAt
    if (next && !window.confirm(`Suspend "${org.name}"? Every member will be signed out and locked out until reactivated.`)) return
    setBusyId(org.id)
    try {
      await apiPatch(`/admin/organizations/${org.id}`, { suspended: next })
      toast(next ? `${org.name} suspended.` : `${org.name} reactivated.`, 'success')
      await loadAll(true)
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setBusyId(null)
    }
  }

  const removeDemo = async (org: AdminOrganization) => {
    if (!window.confirm(`Delete demo workspace "${org.name}"? This removes its data and demo login.`)) return
    setBusyId(org.id)
    try {
      await apiDelete(`/admin/organizations/${org.id}`)
      toast('Demo workspace deleted.', 'success')
      await loadAll(true)
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setBusyId(null)
    }
  }

  const runCleanup = async () => {
    setCleanupBusy(true)
    try {
      const res = await apiPost<{ removed: number }>('/admin/demo/cleanup')
      toast(res.removed > 0 ? `Removed ${res.removed} expired demo workspace${res.removed === 1 ? '' : 's'}.` : 'No expired demo workspaces to remove.', res.removed > 0 ? 'success' : 'info')
      await loadAll(true)
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setCleanupBusy(false)
    }
  }

  const signOut = async () => {
    await logout()
    navigate('/', { replace: true })
  }

  const switchToAdmin = async () => {
    await logout()
    navigate('/login?next=/admin', { replace: true })
  }

  const verticalMax = useMemo(() => Math.max(1, ...(summary?.byVertical.map((v) => v.count) ?? [1])), [summary])
  const signupMax = useMemo(() => Math.max(1, ...(summary?.signupsByDay.map((d) => d.count) ?? [1])), [summary])

  if (authStatus === 'loading') {
    return (
      <div className="grid min-h-screen place-items-center bg-paper">
        <Loader2 className="size-5 animate-spin text-muted" />
      </div>
    )
  }
  if (authStatus === 'anonymous') return <Navigate to="/login?next=/admin" replace />
  if (!isAdmin) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper px-5 py-10">
        <div className="w-full max-w-lg">
          <div className="mb-6 flex items-center justify-between">
            <Link to="/" className="focus-ring rounded-lg" aria-label="Khatalaya home">
              <Logo />
            </Link>
            <Link to="/" className="focus-ring text-xs font-medium text-muted transition hover:text-ink">
              Back to website
            </Link>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-7 shadow-[0_24px_60px_-40px_rgba(23,24,28,0.5)] sm:p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-paper px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-soft">
              <ShieldCheck className="size-3 text-brand" /> Platform admin
            </span>
            <h1 className="mt-4 font-display text-[2rem] font-medium leading-tight tracking-[-0.02em] text-ink">
              Switch to an admin account.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              You are signed in as <span className="font-medium text-ink-soft">{user?.email}</span>
              {isDemo ? ' in a demo workspace' : ''}. That account is not a platform admin, so the console is locked.
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Sign out and continue with an email listed in <span className="font-mono text-[11px]">ADMIN_EMAILS</span> on the server.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <Button size="md" onClick={() => void switchToAdmin()}>
                <LogOut className="size-4" /> Sign out &amp; use admin account
              </Button>
              {state && (
                <Link to="/app/dashboard" className="focus-ring inline-flex">
                  <Button variant="secondary" size="md">
                    <ArrowLeft className="size-4" /> Back to workspace
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[64px] max-w-[1280px] items-center justify-between gap-3 px-5">
          <div className="flex items-center gap-4">
            <Link to="/" className="focus-ring rounded-lg" aria-label="Khatalaya home">
              <Logo />
            </Link>
            <span className="hidden items-center gap-1.5 rounded-full border border-ink/15 bg-surface px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-soft sm:inline-flex">
              <ShieldCheck className="size-3 text-brand" /> Platform admin
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to={state ? '/app/dashboard' : '/start'}
              className="focus-ring hidden h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink-soft transition hover:border-line-strong hover:text-ink sm:inline-flex"
            >
              {state ? 'Open workspace' : 'Create workspace'} <ArrowUpRight className="size-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-muted transition hover:bg-surface-2 hover:text-ink"
            >
              <LogOut className="size-3.5" /> Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-5 pb-16 pt-8">
        <PageHeader
          eyebrow="Khatalaya operations"
          title="Platform overview"
          subtitle="Tenants, people and activity across every workspace on this server."
          actions={
            <>
              <Button variant="secondary" size="md" onClick={() => void loadAll(true)} disabled={refreshing}>
                <RefreshCw className={cn('size-4', refreshing && 'animate-spin')} /> Refresh
              </Button>
              <Button size="md" onClick={() => void runCleanup()} disabled={cleanupBusy}>
                {cleanupBusy ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />} Clean expired demos
              </Button>
            </>
          }
        />

        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-[112px] animate-pulse rounded-2xl border border-line bg-surface" />
            ))}
          </div>
        ) : !summary ? (
          <div className="rounded-2xl border border-danger/25 bg-danger/[0.05] p-6">
            <div className="font-display text-[1.4rem] font-medium text-ink">Could not load the console</div>
            <p className="mt-1.5 text-sm text-muted">{loadError || 'The admin API did not respond.'}</p>
            <Button className="mt-4" onClick={() => void loadAll()}>
              <RefreshCw className="size-4" /> Try again
            </Button>
          </div>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Workspaces"
                value={summary.stats.organizations}
                hint={`${summary.stats.live} live · ${summary.stats.demo} demo${summary.stats.suspended ? ` · ${summary.stats.suspended} suspended` : ''}`}
                icon={<Building2 className="size-4" />}
              />
              <StatCard label="People" value={summary.stats.users} hint={`${summary.stats.signups7d} new workspaces this week`} icon={<Users className="size-4" />} tone="brand" />
              <StatCard label="Invoices issued" value={summary.stats.invoices.toLocaleString('en-IN')} hint="Across every tenant" icon={<CheckCircle2 className="size-4" />} />
              <StatCard label="Billed volume" value={nprCompact(summary.stats.gmv)} hint="Sum of invoice totals" icon={<Wallet className="size-4" />} />
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
              <div className="rounded-2xl border border-line bg-surface p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-[1.35rem] font-medium tracking-[-0.015em] text-ink">Workspaces opened, last 14 days</h2>
                    <p className="mt-0.5 text-[11px] text-muted">Every new tenant, live or demo, by UTC date.</p>
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{summary.stats.signups7d} in 7d</span>
                </div>
                <div className="mt-5 flex h-32 items-end gap-1.5 sm:gap-2">
                  {summary.signupsByDay.map((d) => (
                    <div key={d.day} className="group flex h-full flex-1 flex-col justify-end" title={`${d.day}: ${d.count}`}>
                      <div className="num pb-1 text-center font-mono text-[9px] text-muted opacity-0 transition group-hover:opacity-100">{d.count}</div>
                      <div
                        className={cn('w-full rounded-t-md transition-all', d.count > 0 ? 'bg-brand' : 'bg-surface-2')}
                        style={{ height: `${Math.max(4, (d.count / signupMax) * 100)}%` }}
                      />
                      <div className="mt-1.5 text-center font-mono text-[8px] text-muted">{d.day.slice(8)}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-5">
                <h2 className="font-display text-[1.35rem] font-medium tracking-[-0.015em] text-ink">Mix by trade</h2>
                <div className="mt-4 space-y-3">
                  {Object.keys(VERTICALS).map((id) => {
                    const count = summary.byVertical.find((v) => v.verticalId === id)?.count ?? 0
                    const v = VERTICALS[id as VerticalId]
                    return (
                      <div key={id}>
                        <div className="flex justify-between text-[11.5px]">
                          <span className="text-ink-soft">{v.shortName}</span>
                          <span className="num text-muted">{count}</span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
                          <div className="h-full rounded-full bg-brand" style={{ width: `${(count / verticalMax) * 100}%` }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="mt-8">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <SegmentedTabs
                  tabs={[
                    { value: 'workspaces' as Tab, label: `Workspaces (${summary.stats.organizations})` },
                    { value: 'people' as Tab, label: `People (${summary.stats.users})` },
                    { value: 'activity' as Tab, label: 'Activity' },
                  ]}
                  value={tab}
                  onChange={setTab}
                />
                {tab !== 'activity' && (
                  <div className="relative w-full sm:max-w-[260px]">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
                    <Input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={tab === 'workspaces' ? 'Search workspace, PAN or id…' : 'Search name or email…'}
                      className="h-9 pl-8 text-xs"
                    />
                  </div>
                )}
              </div>

              {tab === 'workspaces' && (
                <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-surface">
                  <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-4 py-3">
                    {(['all', 'live', 'demo', 'suspended'] as OrgFilter[]).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setFilter(f)}
                        className={cn(
                          'focus-ring rounded-full border px-2.5 py-1 text-[11px] font-medium capitalize transition',
                          filter === f ? 'border-ink bg-ink text-paper' : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink',
                        )}
                      >
                        {f}
                      </button>
                    ))}
                    <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{orgs.length} shown</span>
                  </div>
                  {orgs.length === 0 ? (
                    <div className="px-5 py-12 text-center text-sm text-muted">No workspaces match this view.</div>
                  ) : (
                    <div className="thin-scroll overflow-x-auto">
                      <table className="w-full min-w-[860px] text-left text-xs">
                        <thead>
                          <tr className="border-b border-line font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted">
                            <th className="px-4 py-2.5 font-medium">Workspace</th>
                            <th className="px-3 py-2.5 font-medium">Trade</th>
                            <th className="px-3 py-2.5 font-medium">Members</th>
                            <th className="px-3 py-2.5 font-medium">Bills</th>
                            <th className="px-3 py-2.5 font-medium">Billed</th>
                            <th className="px-3 py-2.5 font-medium">Opened</th>
                            <th className="px-3 py-2.5 font-medium">Status</th>
                            <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {orgs.map((org) => (
                            <tr key={org.id} className="border-b border-line/70 last:border-0 hover:bg-surface-2/50">
                              <td className="px-4 py-3">
                                <div className="font-medium text-ink">{org.name}</div>
                                <div className="mt-0.5 font-mono text-[9.5px] text-muted">{org.panVat || org.id}</div>
                              </td>
                              <td className="px-3 py-3 text-ink-soft">{VERTICALS[org.verticalId as VerticalId]?.shortName ?? org.verticalId}</td>
                              <td className="num px-3 py-3 text-ink-soft">{org.members}</td>
                              <td className="num px-3 py-3 text-ink-soft">{org.invoices.toLocaleString('en-IN')}</td>
                              <td className="num px-3 py-3 text-ink-soft">{org.gmv > 0 ? npr(org.gmv) : '0'}</td>
                              <td className="px-3 py-3 text-muted">{formatDate(org.createdAt)}</td>
                              <td className="px-3 py-3">
                                <div className="flex flex-wrap gap-1">
                                  {org.isDemo && <Badge tone="info">Demo</Badge>}
                                  {org.suspendedAt ? <Badge tone="danger">Suspended</Badge> : <Badge tone="success">Active</Badge>}
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center justify-end gap-1.5">
                                  {org.isDemo && (
                                    <button
                                      type="button"
                                      disabled={busyId === org.id}
                                      onClick={() => void removeDemo(org)}
                                      title="Delete demo workspace"
                                      className="focus-ring grid size-8 place-items-center rounded-lg border border-line text-muted transition hover:border-danger/40 hover:text-danger disabled:opacity-40"
                                    >
                                      <Trash2 className="size-3.5" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={busyId === org.id}
                                    onClick={() => void toggleSuspend(org)}
                                    className={cn(
                                      'focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium transition disabled:opacity-40',
                                      org.suspendedAt
                                        ? 'border-ok/30 text-ok hover:bg-ok/10'
                                        : 'border-line text-muted hover:border-danger/40 hover:text-danger',
                                    )}
                                  >
                                    {busyId === org.id ? <Loader2 className="size-3 animate-spin" /> : org.suspendedAt ? <CheckCircle2 className="size-3" /> : <Ban className="size-3" />}
                                    {org.suspendedAt ? 'Reactivate' : 'Suspend'}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {tab === 'people' && (
                <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-surface">
                  <div className="thin-scroll overflow-x-auto">
                    <table className="w-full min-w-[720px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-line font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted">
                          <th className="px-4 py-2.5 font-medium">Person</th>
                          <th className="px-3 py-2.5 font-medium">Workspaces & roles</th>
                          <th className="px-3 py-2.5 font-medium">Joined</th>
                          <th className="px-4 py-2.5 text-right font-medium">Access</th>
                        </tr>
                      </thead>
                      <tbody>
                        {users.map((u) => (
                          <tr key={u.id} className="border-b border-line/70 last:border-0 hover:bg-surface-2/50">
                            <td className="px-4 py-3">
                              <div className="font-medium text-ink">{u.name}</div>
                              <div className="mt-0.5 text-[11px] text-muted">{u.email}</div>
                            </td>
                            <td className="px-3 py-3 text-ink-soft">{u.orgs || <span className="text-muted">No workspace yet</span>}</td>
                            <td className="px-3 py-3 text-muted">{formatDate(u.createdAt)}</td>
                            <td className="px-4 py-3 text-right">
                              {u.isPlatformAdmin ? <Badge tone="lime">Platform admin</Badge> : <span className="text-muted">Member</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {users.length === 0 && <div className="px-5 py-12 text-center text-sm text-muted">No people match this search.</div>}
                </div>
              )}

              {tab === 'activity' && (
                <div className="mt-4 rounded-2xl border border-line bg-surface">
                  {activity.length === 0 ? (
                    <div className="flex items-center justify-center gap-2 px-5 py-12 text-sm text-muted">
                      <Activity className="size-4" /> No activity recorded yet.
                    </div>
                  ) : (
                    <ul className="divide-y divide-line/70">
                      {activity.map((a) => (
                        <li key={`${a.orgId}:${a.id}`} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <div className="text-[12.5px] text-ink">{a.action}</div>
                            <div className="mt-0.5 text-[11px] text-muted">
                              {a.org} · {a.user} · {a.entity}
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-[10px] text-muted">{formatDateTime(a.at)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  )
}
