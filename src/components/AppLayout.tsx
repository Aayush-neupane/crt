import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Boxes,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Sun,
  UserCog,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import { Logo } from './Logo'
import { Avatar, IconButton } from './ui'
import { cn, formatBS, toISODate } from '../lib/format'
import { translate } from '../lib/i18n'
import { can, ROLE_LABELS, type Area } from '../lib/permissions'
import { useWorkspace } from '../lib/store'
import type { Lang, Role, WorkspaceState } from '../lib/types'
import type { VerticalConfig } from '../lib/verticals'

function AppLayout() {
  const { state, vertical } = useWorkspace()
  if (!state || !vertical) return <Navigate to="/start" replace />
  return <Shell state={state} vertical={vertical} />
}

interface NavItem {
  to: string
  label: string
  icon: typeof LayoutDashboard
  area?: Area | Area[]
  always?: boolean
  adminOnly?: boolean
}

function canSee(role: Role | null, item: NavItem, isAdmin: boolean) {
  if (item.adminOnly && !isAdmin) return false
  if (item.always) return true
  if (!item.area) return true
  const areas = Array.isArray(item.area) ? item.area : [item.area]
  return areas.some((a) => can(role, a))
}

function Shell({ state, vertical }: { state: WorkspaceState; vertical: VerticalConfig }) {
  const {
    user,
    role,
    isDemo,
    isAdmin,
    pendingCount,
    setBranch,
    setOffline,
    toggleTheme,
    setLang,
    logout,
  } = useWorkspace()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('khatalaya-sidebar-collapsed')
      return saved === null ? true : saved === '1'
    } catch {
      return true
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem('khatalaya-sidebar-collapsed', collapsed ? '1' : '0')
    } catch {
      // preference is best-effort
    }
  }, [collapsed])

  const lang = state.settings.lang
  const t = (key: string) => translate(lang, key)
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

  const groups = useMemo(() => {
    const raw: { label: string; items: NavItem[] }[] = [
      {
        label: t('app.overview'),
        items: [{ to: '/app/dashboard', label: t('app.dashboard'), icon: LayoutDashboard, always: true }],
      },
      {
        label: t('app.operations'),
        items: [
          { to: '/app/pos', label: t('app.pos'), icon: ShoppingCart, area: 'sales' },
          { to: '/app/operations', label: vertical.operationsLabel, icon: ClipboardList, area: 'operations' },
          { to: '/app/catalogue', label: vertical.catalogLabel, icon: BookOpen, area: 'catalogue' },
          { to: '/app/inventory', label: vertical.inventoryLabel, icon: Boxes, area: ['inventory', 'purchases'] },
          { to: '/app/customers', label: vertical.customerLabel, icon: Users, area: 'customers' },
        ],
      },
      {
        label: t('app.manage'),
        items: [
          { to: '/app/accounting', label: t('app.accounting'), icon: Landmark, area: 'accounting' },
          { to: '/app/staff', label: vertical.staffLabel, icon: UserCog, area: 'hr' },
          { to: '/app/reports', label: t('app.reports'), icon: BarChart3, always: true },
        ],
      },
      {
        label: t('app.setup'),
        items: [
          { to: '/app/settings', label: t('app.settings'), icon: Settings, area: 'settings' },
          { to: '/admin', label: 'Admin console', icon: ShieldCheck, adminOnly: true },
        ],
      },
    ]
    return raw
      .map((g) => ({ ...g, items: g.items.filter((item) => canSee(role, item, isAdmin)) }))
      .filter((g) => g.items.length > 0)
  }, [lang, vertical, role, isAdmin])

  const signOut = async () => {
    if (pendingCount > 0 && !window.confirm(`You have ${pendingCount} unsynced offline sale${pendingCount === 1 ? '' : 's'}. Signing out will discard the queue. Continue?`)) {
      return
    }
    await logout()
    navigate('/', { replace: true })
  }

  const sidebarBody = (collapsedView: boolean) => (
    <div className={cn('app-sidebar-scroll flex h-full flex-col overflow-y-auto pb-3 pt-5', collapsedView ? 'px-2' : 'px-3')}>
      <div className={cn('flex items-center', collapsedView ? 'justify-center' : 'justify-between px-2')}>
        <Link to="/" className="focus-ring rounded-lg" aria-label="Khatalaya">
          <Logo tone="sidebar" markOnly={collapsedView} />
        </Link>
        {!collapsedView && (
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="grid size-8 place-items-center rounded-lg text-sidebar-muted hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => navigate(isDemo ? '/start' : '/app/settings')}
        className={cn(
          'focus-ring group mt-6 flex w-full items-center rounded-[10px] border border-white/[0.08] bg-white/[0.035] transition hover:border-white/15 hover:bg-white/[0.06]',
          collapsedView ? 'justify-center p-2' : 'gap-2.5 p-2.5 text-left',
        )}
        title={`${state.org.name} · ${vertical.shortName}${isDemo ? ' · demo' : ''} — ${isDemo ? 'Switch template' : 'Workspace settings'}`}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-[9px] text-white" style={{ background: vertical.tint }}>
          <vertical.icon className="size-4" />
        </span>
        {!collapsedView && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium leading-tight text-sidebar-ink">{state.org.name}</span>
              <span className="mt-0.5 block truncate font-mono text-[9px] uppercase tracking-[0.05em] text-sidebar-muted">
                {vertical.shortName}
                {isDemo ? ' · demo' : ''}
              </span>
            </span>
            {isDemo ? (
              <ArrowLeftRight className="size-3.5 shrink-0 text-sidebar-muted transition group-hover:text-lime" />
            ) : (
              <ChevronRight className="size-4 shrink-0 text-sidebar-muted transition group-hover:text-lime" />
            )}
          </>
        )}
      </button>

      <nav className={cn('mt-6 flex flex-1 flex-col', collapsedView ? 'gap-3' : 'gap-5')} aria-label="Workspace">
        {groups.map((group, gi) => (
          <div key={group.label}>
            {collapsedView ? (
              gi > 0 ? <div className="mx-auto mb-1.5 h-px w-6 bg-white/10" aria-hidden="true" /> : null
            ) : (
              <div className="mb-1.5 px-3 font-mono text-[9px] font-medium uppercase tracking-[0.16em] text-sidebar-muted/70">{group.label}</div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={collapsedView ? item.label : undefined}
                  aria-label={item.label}
                  className={({ isActive }) =>
                    cn(
                      'focus-ring relative flex items-center rounded-[9px] text-[13px] font-medium transition',
                      collapsedView ? 'justify-center px-0 py-2.5' : 'gap-2.5 px-3 py-2',
                      isActive
                        ? 'bg-white/[0.075] text-sidebar-ink before:absolute before:left-0 before:top-1/2 before:h-4 before:w-[2px] before:-translate-y-1/2 before:rounded-full before:bg-lime [&_svg]:text-lime'
                        : 'text-sidebar-muted hover:bg-white/[0.04] hover:text-sidebar-ink',
                    )
                  }
                >
                  <item.icon className={cn('shrink-0', collapsedView ? 'size-[18px]' : 'size-4')} />
                  {!collapsedView && <span className="truncate">{item.label}</span>}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className={cn('mt-4 border-t border-white/[0.08] pt-3.5', collapsedView ? 'flex flex-col items-center gap-2' : 'space-y-2.5')}>
        {collapsedView ? (
          <div
            title={`${state.offline ? t('app.offline') : t('app.online')} · ${pendingCount > 0 ? `${pendingCount} queued` : 'synced'}`}
            className="relative grid size-9 place-items-center rounded-[10px] bg-white/[0.035] text-sidebar-muted"
          >
            {state.offline ? <WifiOff className="size-3.5 text-warn" /> : <Wifi className="size-3.5 text-lime" />}
            {pendingCount > 0 && (
              <span className="num absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-warn px-1 font-mono text-[8.5px] font-semibold leading-4 text-black">{pendingCount}</span>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-[10px] bg-white/[0.035] px-3 py-2 text-[11px]">
            <span className="flex items-center gap-2 text-sidebar-muted">
              {state.offline ? <WifiOff className="size-3.5 text-warn" /> : <Wifi className="size-3.5 text-lime" />}
              {state.offline ? t('app.offline') : t('app.online')}
            </span>
            <span
              className={cn(
                'num rounded-full px-1.5 py-0.5 font-mono text-[9.5px] font-medium',
                pendingCount > 0 ? 'bg-warn/20 text-warn' : 'bg-white/[0.06] text-sidebar-muted',
              )}
            >
              {pendingCount > 0 ? `${pendingCount} queued` : 'synced'}
            </span>
          </div>
        )}
        <Link
          to="/"
          title={collapsedView ? t('app.back') : undefined}
          aria-label={collapsedView ? t('app.back') : undefined}
          className={cn(
            'focus-ring flex items-center rounded-lg text-[11px] text-sidebar-muted transition hover:text-sidebar-ink',
            collapsedView ? 'justify-center px-0 py-2' : 'gap-2 px-3 py-1.5',
          )}
        >
          <ExternalLink className="size-3.5 shrink-0" />
          {!collapsedView && t('app.back')}
        </Link>
        {collapsedView ? (
          <div className="flex flex-col items-center gap-2 pt-1">
            <span title={`${user?.name ?? owner?.name ?? 'Owner'} · ${role ? ROLE_LABELS[role] : owner?.role ?? t('app.owner')}`}>
              <Avatar name={user?.name ?? owner?.name ?? 'Owner'} className="bg-white/10 text-lime ring-white/10" />
            </span>
            <button
              type="button"
              onClick={signOut}
              aria-label="Sign out"
              title="Sign out"
              className="focus-ring grid size-8 place-items-center rounded-lg text-sidebar-muted transition hover:bg-white/10 hover:text-sidebar-ink"
            >
              <LogOut className="size-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 px-1 pt-1">
            <Avatar name={user?.name ?? owner?.name ?? 'Owner'} className="bg-white/10 text-lime ring-white/10" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-medium text-sidebar-ink">{user?.name ?? owner?.name ?? 'Owner'}</div>
              <div className="truncate font-mono text-[9.5px] uppercase tracking-[0.06em] text-sidebar-muted">
                {role ? ROLE_LABELS[role] : owner?.role ?? t('app.owner')}
              </div>
            </div>
            <button
              type="button"
              onClick={signOut}
              aria-label="Sign out"
              title="Sign out"
              className="focus-ring grid size-8 place-items-center rounded-lg text-sidebar-muted transition hover:bg-white/10 hover:text-sidebar-ink"
            >
              <LogOut className="size-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  )

  const today = new Date()
  const bsToday = formatBS(today, lang)

  return (
    <div className={cn('min-h-screen bg-paper text-ink', lang === 'ne' && 'font-np')}>
      <aside
        className={cn(
          'app-sidebar fixed inset-y-0 left-0 z-40 hidden transition-[width] duration-300 ease-out lg:block',
          collapsed ? 'w-[76px]' : 'w-[244px]',
        )}
      >
        {sidebarBody(collapsed)}
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="focus-ring absolute -right-3 top-6 z-50 hidden size-6 place-items-center rounded-full border border-line bg-surface text-ink-soft shadow-[0_4px_14px_-4px_rgba(0,0,0,0.35)] transition hover:border-line-strong hover:text-ink lg:grid"
        >
          {collapsed ? <ChevronRight className="size-3.5" /> : <ChevronLeft className="size-3.5" />}
        </button>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div className="absolute inset-0 bg-[#0b0d12]/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="app-sidebar absolute inset-y-0 left-0 w-[268px] max-w-[86vw] shadow-2xl">{sidebarBody(false)}</aside>
        </div>
      )}

      <div className={cn('flex min-h-screen flex-col transition-[padding] duration-300 ease-out', collapsed ? 'lg:pl-[76px]' : 'lg:pl-[244px]')}>
        <header className="sticky top-0 z-30 border-b border-line bg-paper/85 backdrop-blur-xl">
          <div className="flex h-[60px] items-center gap-2 px-3 sm:gap-3 sm:px-5 lg:px-7">
            <IconButton label="Open navigation" className="lg:hidden" onClick={() => setMobileOpen(true)}>
              <Menu className="size-5" />
            </IconButton>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="focus-ring hidden h-9 min-w-0 flex-1 items-center gap-2 rounded-[10px] border border-line bg-surface px-3 text-left text-xs text-muted transition hover:border-line-strong sm:flex sm:max-w-[280px]"
            >
              <Search className="size-3.5 shrink-0" />
              <span className="truncate">{t('app.search')}</span>
              <kbd className="ml-auto hidden shrink-0 rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-muted md:inline">⌘K</kbd>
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
                  className="focus-ring h-9 max-w-[160px] appearance-none rounded-[10px] border border-line bg-surface pl-3 pr-7 text-xs font-medium text-ink-soft outline-none transition hover:border-line-strong"
                >
                  <option value="all">{t('app.branch.all')}</option>
                  {state.branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] text-muted">▾</span>
              </label>

              <div
                className="hidden items-center gap-1.5 rounded-[10px] border border-line bg-surface px-2.5 py-1.5 font-mono text-[10px] text-muted xl:flex"
                title={`${bsToday} · ${today.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`}
              >
                <span className="font-medium text-ink-soft">{bsToday}</span>
                <span className="text-muted/40">·</span>
                <span>{toISODate(today)}</span>
              </div>

              <button
                type="button"
                onClick={() => setOffline(!state.offline)}
                className={cn(
                  'focus-ring flex h-9 items-center gap-1.5 rounded-[10px] border px-2.5 text-xs font-medium transition',
                  state.offline
                    ? 'border-warn/30 bg-warn/10 text-warn'
                    : 'border-line bg-surface text-ink-soft hover:border-line-strong',
                )}
                title={state.offline ? 'Go online and sync queued sales' : 'Work offline'}
              >
                {state.offline ? <WifiOff className="size-3.5" /> : <Wifi className="size-3.5 text-ok" />}
                <span className="hidden md:inline">{state.offline ? t('app.offline') : t('app.online')}</span>
                {pendingCount > 0 && (
                  <span className="num rounded-full bg-warn/20 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-warn">{pendingCount}</span>
                )}
              </button>

              <IconButton label="Toggle theme" onClick={() => void toggleTheme()} className="border border-line bg-surface">
                {state.settings.theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </IconButton>

              <button
                type="button"
                onClick={() => void setLang(lang === 'en' ? 'ne' : 'en')}
                className="focus-ring h-9 rounded-[10px] border border-line bg-surface px-2.5 text-[11px] font-semibold text-ink-soft transition hover:border-line-strong"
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
                  {pendingCount > 0
                    ? `Offline mode — ${pendingCount} sale${pendingCount > 1 ? 's' : ''} saved on this device and queued to sync.`
                    : 'Offline mode — cash and credit sales are saved locally and queue automatically.'}
                </span>
                <button type="button" onClick={() => setOffline(false)} className="font-semibold underline underline-offset-2 hover:no-underline">
                  Go online &amp; sync
                </button>
              </div>
            </div>
          )}
        </header>

        <main className="min-w-0 flex-1">
          <div key={location.pathname} className="page-enter mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-5 lg:px-8 lg:py-8">
            <Outlet />
          </div>
        </main>
      </div>

      {paletteOpen && (
        <CommandPalette
          state={state}
          vertical={vertical}
          role={role}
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
  role,
  onClose,
  onNavigate,
}: {
  state: WorkspaceState
  vertical: VerticalConfig
  role: Role | null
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
    { label: vertical.catalogLabel, path: '/app/catalogue', group: t('app.operations') },
    { label: vertical.inventoryLabel, path: '/app/inventory', group: t('app.operations') },
    { label: vertical.customerLabel, path: '/app/customers', group: t('app.operations') },
    { label: t('app.accounting'), path: '/app/accounting', group: t('app.manage') },
    { label: vertical.staffLabel, path: '/app/staff', group: t('app.manage') },
    { label: t('app.reports'), path: '/app/reports', group: t('app.manage') },
    { label: t('app.settings'), path: '/app/settings', group: t('app.setup') },
  ].filter((p) => {
    const areaMap: Record<string, Area | undefined> = {
      '/app/pos': 'sales',
      '/app/operations': 'operations',
      '/app/catalogue': 'catalogue',
      '/app/inventory': 'inventory',
      '/app/customers': 'customers',
      '/app/accounting': 'accounting',
      '/app/staff': 'hr',
      '/app/settings': 'settings',
    }
    const area = areaMap[p.path]
    const allowed = !area || can(role, area) || (p.path === '/app/inventory' && can(role, 'purchases'))
    if (!allowed) return false
    return !q || p.label.toLowerCase().includes(q) || p.group.toLowerCase().includes(q)
  })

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
      className="fixed inset-0 z-[80] flex items-start justify-center bg-[#0b0d12]/60 px-4 pt-[12vh] backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div role="dialog" aria-modal="true" aria-label="Search workspace" className="modal-in w-full max-w-xl overflow-hidden rounded-[16px] border border-line bg-surface shadow-[0_30px_80px_-24px_rgba(13,15,20,0.55)]">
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
            className="h-12 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted/60"
          />
          <kbd className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[9.5px] text-muted">esc</kbd>
        </div>
        <div className="thin-scroll max-h-[55vh] overflow-y-auto p-2">
          {nothing && <div className="px-3 py-8 text-center text-sm text-muted">No results for “{query}”.</div>}
          {pages.length > 0 && (
            <div className="mb-1">
              <div className="px-2.5 py-1.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-muted">Pages</div>
              {pages.map((p) => (
                <button
                  key={p.path}
                  type="button"
                  onClick={() => onNavigate(p.path)}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
                >
                  {p.label}
                  <span className="font-mono text-[9.5px] text-muted">{p.group}</span>
                </button>
              ))}
            </div>
          )}
          {items.length > 0 && (
            <div className="mb-1">
              <div className="px-2.5 py-1.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-muted">Catalogue</div>
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate('/app/pos')}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm text-ink-soft transition hover:bg-surface-2 hover:text-ink"
                >
                  <span>{item.name}</span>
                  <span className="text-[10px] text-muted">{item.category}</span>
                </button>
              ))}
            </div>
          )}
          {customers.length > 0 && (
            <div className="mb-1">
              <div className="px-2.5 py-1.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-muted">{vertical.customerLabel}</div>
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
              <div className="px-2.5 py-1.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-muted">Invoices</div>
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
