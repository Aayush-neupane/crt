import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  ClipboardList,
  ExternalLink,
  Landmark,
  LayoutDashboard,
  Menu,
  Moon,
  Search,
  Settings,
  ShoppingCart,
  Sun,
  UserCog,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import { Logo } from './Logo'
import { Avatar, Badge, IconButton } from './ui'
import { cn, formatBS, toISODate } from '../lib/format'
import { translate } from '../lib/i18n'
import { useWorkspace } from '../lib/store'
import type { Lang, WorkspaceState } from '../lib/types'
import type { VerticalConfig } from '../lib/verticals'

function AppLayout() {
  const { state, vertical } = useWorkspace()
  if (!state || !vertical) return <Navigate to="/start" replace />
  return <Shell state={state} vertical={vertical} />
}

function Shell({ state, vertical }: { state: WorkspaceState; vertical: VerticalConfig }) {
  const { setBranch, setOffline, toggleTheme, setLang, clearWorkspace } = useWorkspace()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)

  const lang = state.settings.lang
  const t = (key: string) => translate(lang, key)
  const pending = state.invoices.filter((i) => i.pendingSync).length
  const owner = state.staff[0]

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const groups = useMemo(
    () => [
      {
        label: t('app.overview'),
        items: [{ to: '/app/dashboard', label: t('app.dashboard'), icon: LayoutDashboard }],
      },
      {
        label: t('app.operations'),
        items: [
          { to: '/app/pos', label: t('app.pos'), icon: ShoppingCart },
          { to: '/app/operations', label: vertical.operationsLabel, icon: ClipboardList },
          { to: '/app/inventory', label: vertical.inventoryLabel, icon: Boxes },
          { to: '/app/customers', label: vertical.customerLabel, icon: Users },
        ],
      },
      {
        label: t('app.manage'),
        items: [
          { to: '/app/accounting', label: t('app.accounting'), icon: Landmark },
          { to: '/app/staff', label: vertical.staffLabel, icon: UserCog },
          { to: '/app/reports', label: t('app.reports'), icon: BarChart3 },
        ],
      },
      {
        label: t('app.setup'),
        items: [{ to: '/app/settings', label: t('app.settings'), icon: Settings }],
      },
    ],
    [lang, vertical],
  )

  const sidebarBody = (
    <div className="app-sidebar-scroll flex h-full flex-col overflow-y-auto px-3 pb-3 pt-4">
      <div className="flex items-center justify-between px-2">
        <Link to="/" className="focus-ring rounded-lg" aria-label="NepalBiz OS">
          <Logo tone="sidebar" />
        </Link>
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="grid size-8 place-items-center rounded-lg text-sidebar-muted hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="size-4" />
        </button>
      </div>

      <button
        type="button"
        onClick={() => navigate('/start')}
        className="focus-ring group mt-5 flex w-full items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.045] p-2.5 text-left transition hover:border-white/20 hover:bg-white/[0.08]"
        title={t('app.switch')}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-lg text-white" style={{ background: vertical.tint }}>
          <vertical.icon className="size-4.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold leading-tight text-sidebar-ink">{state.org.name}</span>
          <span className="mt-0.5 block truncate text-[10px] text-sidebar-muted">
            {vertical.name} · {state.branches.length} branches
          </span>
        </span>
        <ArrowLeftRight className="size-3.5 shrink-0 text-sidebar-muted transition group-hover:text-lime" />
      </button>

      <nav className="mt-5 flex flex-1 flex-col gap-4" aria-label="Workspace">
        {groups.map((group) => (
          <div key={group.label}>
            <div className="mb-1.5 px-2.5 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-sidebar-muted/70">{group.label}</div>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'focus-ring flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[13px] font-medium transition',
                      isActive
                        ? 'bg-lime text-lime-ink shadow-sm'
                        : 'text-sidebar-muted hover:bg-white/[0.06] hover:text-sidebar-ink',
                    )
                  }
                >
                  <item.icon className="size-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="mt-4 space-y-2 border-t border-white/10 pt-3">
        <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-2.5 py-2 text-[11px]">
          <span className="flex items-center gap-1.5 text-sidebar-muted">
            {state.offline ? <WifiOff className="size-3.5 text-warn" /> : <Wifi className="size-3.5 text-lime" />}
            {state.offline ? t('app.offline') : t('app.online')}
          </span>
          <span className={cn('num rounded-full px-1.5 py-0.5 text-[10px] font-medium', pending > 0 ? 'bg-warn/20 text-warn' : 'bg-white/8 text-sidebar-muted')}>
            {pending > 0 ? `${pending} queued` : 'synced'}
          </span>
        </div>
        <Link
          to="/"
          className="focus-ring flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] text-sidebar-muted transition hover:text-sidebar-ink"
        >
          <ExternalLink className="size-3.5" /> {t('app.back')}
        </Link>
        <div className="flex items-center gap-2.5 px-1 pt-1">
          <Avatar name={owner?.name ?? 'Owner'} className="bg-white/10 text-lime ring-white/10" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium text-sidebar-ink">{owner?.name ?? 'Owner'}</div>
            <div className="truncate text-[10px] text-sidebar-muted">{owner?.role ?? t('app.owner')}</div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Clear this demo workspace and return to the website?')) {
                clearWorkspace()
                navigate('/')
              }
            }}
            className="focus-ring rounded-lg px-1.5 py-1 text-[10px] font-medium text-sidebar-muted transition hover:bg-white/10 hover:text-sidebar-ink"
            title="Clear workspace"
          >
            Clear
          </button>
        </div>
      </div>
    </div>
  )

  const today = new Date()
  const bsToday = formatBS(today, lang)

  return (
    <div className={cn('min-h-screen bg-paper text-ink', lang === 'ne' && 'font-np')}>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] bg-sidebar lg:block">{sidebarBody}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div className="absolute inset-0 bg-[#07120c]/55 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[270px] max-w-[86vw] bg-sidebar shadow-2xl">{sidebarBody}</aside>
        </div>
      )}

      <div className="flex min-h-screen flex-col lg:pl-[248px]">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-line bg-paper/88 backdrop-blur-xl">
          <div className="flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-5 lg:px-7">
            <IconButton label="Open navigation" className="lg:hidden" onClick={() => setMobileOpen(true)}>
              <Menu className="size-5" />
            </IconButton>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="focus-ring hidden h-9 min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-left text-xs text-muted transition hover:border-line-strong sm:flex sm:max-w-[290px]"
            >
              <Search className="size-3.5 shrink-0" />
              <span className="truncate">{t('app.search')}</span>
              <kbd className="ml-auto hidden shrink-0 rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] font-medium text-muted md:inline">⌘K</kbd>
            </button>
            <IconButton label="Search" className="sm:hidden" onClick={() => setPaletteOpen(true)}>
              <Search className="size-5" />
            </IconButton>

            <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
              <label className="relative hidden sm:block">
                <span className="sr-only">Branch</span>
                <select
                  value={state.currentBranchId}
                  onChange={(e) => setBranch(e.target.value)}
                  className="focus-ring h-9 max-w-[168px] appearance-none rounded-xl border border-line bg-surface pl-3 pr-7 text-xs font-medium text-ink-soft outline-none transition hover:border-line-strong"
                >
                  <option value="all">{t('app.branch.all')}</option>
                  {state.branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] text-muted">▾</span>
              </label>

              <div className="hidden items-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 py-1.5 text-[11px] text-muted xl:flex" title={`${bsToday} · ${today.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`}>
                <span className="num font-medium text-ink-soft">{bsToday}</span>
                <span className="text-muted/50">·</span>
                <span className="num">{toISODate(today)}</span>
              </div>

              <button
                type="button"
                onClick={() => setOffline(!state.offline)}
                className={cn(
                  'focus-ring flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition',
                  state.offline
                    ? 'border-warn/30 bg-warn/10 text-warn'
                    : 'border-line bg-surface text-ink-soft hover:border-line-strong',
                )}
                title={state.offline ? 'Go online and sync queued sales' : 'Simulate offline mode'}
              >
                {state.offline ? <WifiOff className="size-3.5" /> : <Wifi className="size-3.5 text-ok" />}
                <span className="hidden md:inline">{state.offline ? t('app.offline') : t('app.online')}</span>
                {pending > 0 && (
                  <span className="num rounded-full bg-warn/20 px-1.5 py-0.5 text-[10px] font-semibold text-warn">{pending}</span>
                )}
              </button>

              <IconButton label="Toggle theme" onClick={toggleTheme} className="border border-line bg-surface">
                {state.settings.theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </IconButton>

              <button
                type="button"
                onClick={() => setLang(lang === 'en' ? 'ne' : 'en')}
                className="focus-ring h-9 rounded-xl border border-line bg-surface px-2.5 text-[11px] font-semibold text-ink-soft transition hover:border-line-strong"
                title="Switch language"
              >
                {lang === 'en' ? 'ने' : 'EN'}
              </button>
            </div>
          </div>
          {state.offline && (
            <div className="border-t border-warn/20 bg-warn/10 px-4 py-2 text-xs text-warn sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <WifiOff className="size-3.5 shrink-0" />
                  {pending > 0
                    ? `Offline mode — ${pending} sale${pending > 1 ? 's' : ''} saved on this device and queued to sync.`
                    : 'Offline mode — sales will be saved on this device and queued to sync.'}
                </span>
                <button type="button" onClick={() => setOffline(false)} className="font-semibold underline underline-offset-2 hover:no-underline">
                  Go online & sync
                </button>
              </div>
            </div>
          )}
        </header>

        <main className="min-w-0 flex-1">
          <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-5 lg:px-7 lg:py-7">
            <Outlet />
          </div>
        </main>
      </div>

      {paletteOpen && (
        <CommandPalette
          state={state}
          vertical={vertical}
          onClose={() => setPaletteOpen(false)}
          onNavigate={(path) => {
            setPaletteOpen(false)
            navigate(path)
          }}
        />
      )}
    </div>
  )
}

function CommandPalette({
  state,
  vertical,
  onClose,
  onNavigate,
}: {
  state: WorkspaceState
  vertical: VerticalConfig
  onClose: () => void
  onNavigate: (path: string) => void
}) {
  const [query, setQuery] = useState('')
  const lang = state.settings.lang
  const t = (key: string) => translate(lang, key)
  const q = query.trim().toLowerCase()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const pages = [
    { label: t('app.dashboard'), path: '/app/dashboard', group: t('app.overview') },
    { label: t('app.pos'), path: '/app/pos', group: t('app.operations') },
    { label: vertical.operationsLabel, path: '/app/operations', group: t('app.operations') },
    { label: vertical.inventoryLabel, path: '/app/inventory', group: t('app.operations') },
    { label: vertical.customerLabel, path: '/app/customers', group: t('app.operations') },
    { label: t('app.accounting'), path: '/app/accounting', group: t('app.manage') },
    { label: vertical.staffLabel, path: '/app/staff', group: t('app.manage') },
    { label: t('app.reports'), path: '/app/reports', group: t('app.manage') },
    { label: t('app.settings'), path: '/app/settings', group: t('app.setup') },
  ].filter((p) => !q || p.label.toLowerCase().includes(q) || p.group.toLowerCase().includes(q))

  const items = q
    ? state.items.filter((i) => i.name.toLowerCase().includes(q) || i.category.toLowerCase().includes(q)).slice(0, 5)
    : []
  const customers = q
    ? state.customers.filter((c) => c.name.toLowerCase().includes(q) || c.phone.includes(q)).slice(0, 4)
    : []
  const invoices = q
    ? state.invoices
        .filter((i) => i.number.toLowerCase().includes(q) || (i.customerName ?? '').toLowerCase().includes(q))
        .slice(-4)
        .reverse()
    : []

  const nothing = pages.length === 0 && items.length === 0 && customers.length === 0 && invoices.length === 0

  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center bg-[#07120c]/55 px-4 pt-[12vh] backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div role="dialog" aria-modal="true" aria-label="Search workspace" className="modal-in w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-line px-4">
          <Search className="size-4 shrink-0 text-muted" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && pages[0] && !q) onNavigate(pages[0].path)
            }}
            placeholder={t('app.search')}
            className="h-12 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted/70"
          />
          <kbd className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] text-muted">esc</kbd>
        </div>
        <div className="thin-scroll max-h-[55vh] overflow-y-auto p-2">
          {nothing && <div className="px-3 py-8 text-center text-sm text-muted">No results for “{query}”.</div>}
          {pages.length > 0 && (
            <div className="mb-1">
              <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Pages</div>
              {pages.map((p) => (
                <button
                  key={p.path}
                  type="button"
                  onClick={() => onNavigate(p.path)}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
                >
                  {p.label}
                  <span className="text-[10px] text-muted">{p.group}</span>
                </button>
              ))}
            </div>
          )}
          {items.length > 0 && (
            <div className="mb-1">
              <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Catalogue</div>
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate('/app/pos')}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
                >
                  <span>{item.name}</span>
                  <Badge tone="neutral">{item.category}</Badge>
                </button>
              ))}
            </div>
          )}
          {customers.length > 0 && (
            <div className="mb-1">
              <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{vertical.customerLabel}</div>
              {customers.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onNavigate('/app/customers')}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
                >
                  <span>{c.name}</span>
                  <span className="num text-[11px] text-muted">{c.phone}</span>
                </button>
              ))}
            </div>
          )}
          {invoices.length > 0 && (
            <div>
              <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Invoices</div>
              {invoices.map((inv) => (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => onNavigate('/app/accounting')}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
                >
                  <span className="num">{inv.number}</span>
                  <span className="text-[11px] text-muted">{inv.customerName ?? 'Walk-in'}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default AppLayout
