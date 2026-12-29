import { useEffect, useState, type CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Boxes,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  CloudOff,
  CreditCard,
  Landmark,
  Languages,
  MapPin,
  Menu,
  Printer,
  QrCode,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react'
import { Logo } from '../components/Logo'
import { Badge, Button } from '../components/ui'
import { cn } from '../lib/format'
import { translate } from '../lib/i18n'
import { useWorkspace } from '../lib/store'
import type { Lang, VerticalId } from '../lib/types'
import { EXTRA_INDUSTRIES, VERTICALS, VERTICAL_LIST } from '../lib/verticals'

const t = (lang: Lang, key: string) => translate(lang, key)

/* ---------------------------------- Nav ---------------------------------- */

function Navbar({
  lang,
  setLang,
  scrolled,
  onStart,
}: {
  lang: Lang
  setLang: (l: Lang) => void
  scrolled: boolean
  onStart: () => void
}) {
  const [open, setOpen] = useState(false)
  const links = [
    { href: '#industries', label: t(lang, 'nav.industries') },
    { href: '#features', label: t(lang, 'nav.features') },
    { href: '#pricing', label: t(lang, 'nav.pricing') },
    { href: '#faq', label: t(lang, 'nav.faq') },
  ]
  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-all duration-300',
        scrolled ? 'border-b border-line bg-paper/88 backdrop-blur-xl' : 'border-b border-transparent',
      )}
    >
      <div className="marketing-wrap flex h-[72px] items-center justify-between gap-4">
        <Link to="/" className="focus-ring rounded-lg" aria-label="NepalBiz OS home">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="focus-ring rounded-lg px-3.5 py-2 text-sm font-medium text-muted transition hover:bg-surface/70 hover:text-ink"
            >
              {l.label}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          <LangSwitch lang={lang} setLang={setLang} />
          <Link to="/app/dashboard">
            <Button variant="ghost" size="md">
              {t(lang, 'nav.demo')}
            </Button>
          </Link>
          <Button size="md" onClick={onStart}>
            {t(lang, 'nav.start')}
            <ArrowRight className="size-4" />
          </Button>
        </div>
        <div className="flex items-center gap-1.5 lg:hidden">
          <LangSwitch lang={lang} setLang={setLang} compact />
          <button
            type="button"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="focus-ring grid size-10 place-items-center rounded-xl border border-line bg-surface text-ink"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {open && (
        <div className="border-t border-line bg-paper/96 px-5 pb-5 pt-3 backdrop-blur-xl lg:hidden">
          <nav className="flex flex-col" aria-label="Mobile">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="border-b border-line/70 py-3 text-base font-medium text-ink-soft"
              >
                {l.label}
              </a>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-2">
            <Link to="/app/dashboard" onClick={() => setOpen(false)}>
              <Button variant="secondary" className="w-full">
                {t(lang, 'nav.demo')}
              </Button>
            </Link>
            <Button
              onClick={() => {
                setOpen(false)
                onStart()
              }}
            >
              {t(lang, 'nav.start')}
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </header>
  )
}

function LangSwitch({ lang, setLang, compact }: { lang: Lang; setLang: (l: Lang) => void; compact?: boolean }) {
  return (
    <div className="inline-flex items-center rounded-full border border-line bg-surface/80 p-0.5 text-[11px] font-semibold">
      <button
        type="button"
        onClick={() => setLang('en')}
        className={cn('focus-ring rounded-full px-2 py-1 transition', lang === 'en' ? 'bg-sidebar text-white' : 'text-muted hover:text-ink')}
        aria-pressed={lang === 'en'}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang('ne')}
        className={cn(
          'focus-ring rounded-full px-2 py-1 font-np transition',
          lang === 'ne' ? 'bg-sidebar text-white' : 'text-muted hover:text-ink',
          compact && 'px-1.5',
        )}
        aria-pressed={lang === 'ne'}
      >
        नेपाली
      </button>
    </div>
  )
}

/* ---------------------------------- Hero ---------------------------------- */

function Hero({ lang, onStart }: { lang: Lang; onStart: () => void }) {
  return (
    <section className="relative overflow-hidden pb-10 pt-28 sm:pt-32 lg:pb-16 lg:pt-40">
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        <div className="grid-paper absolute inset-x-0 top-0 h-[680px] opacity-55 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="absolute -right-40 top-8 size-[560px] rounded-full bg-lime/25 blur-[110px]" />
        <div className="absolute -left-40 top-52 size-[460px] rounded-full bg-brand/10 blur-[110px]" />
      </div>
      <div className="marketing-wrap grid items-center gap-12 lg:grid-cols-[1.02fr_1.1fr] lg:gap-10">
        <div className="max-w-xl">
          <div className="rise inline-flex items-center gap-2 rounded-full border border-brand/15 bg-surface/80 py-1.5 pl-2 pr-3.5 text-xs font-medium text-brand shadow-sm backdrop-blur" style={{ '--i': 0 } as CSSProperties}>
            <span className="grid size-5 place-items-center rounded-full bg-lime text-lime-ink">
              <span className="size-1.5 rounded-full bg-lime-ink" />
            </span>
            {t(lang, 'hero.badge')}
          </div>
          <h1
            className="rise mt-6 font-display text-[clamp(2.55rem,5.2vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.04em] text-ink"
            style={{ '--i': 1 } as CSSProperties}
          >
            {t(lang, 'hero.title1')}
            <br />
            <span className="text-gradient-brand">{t(lang, 'hero.title2')}</span>
          </h1>
          <p
            className="rise mt-6 max-w-lg text-[1.02rem] leading-relaxed text-muted sm:text-[1.08rem]"
            style={{ '--i': 2 } as CSSProperties}
          >
            {t(lang, 'hero.sub')}
          </p>
          <div className="rise mt-8 flex flex-col gap-3 sm:flex-row sm:items-center" style={{ '--i': 3 } as CSSProperties}>
            <Button size="lg" onClick={onStart} className="group h-12 px-5 text-[0.95rem]">
              {t(lang, 'hero.cta1')}
              <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
            </Button>
            <Link to="/app/dashboard">
              <Button variant="secondary" size="lg" className="h-12 w-full px-5 text-[0.95rem] sm:w-auto">
                <span className="grid size-6 place-items-center rounded-full bg-brand-soft text-brand">
                  <ArrowUpRight className="size-3.5" />
                </span>
                {t(lang, 'hero.cta2')}
              </Button>
            </Link>
          </div>
          <ul className="rise mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted" style={{ '--i': 4 } as CSSProperties}>
            {[t(lang, 'hero.note1'), t(lang, 'hero.note2'), t(lang, 'hero.note3')].map((item) => (
              <li key={item} className="flex items-center gap-1.5">
                <Check className="size-3.5 text-brand" />
                {item}
              </li>
            ))}
          </ul>
          <div className="rise mt-8 flex items-center gap-3" style={{ '--i': 5 } as CSSProperties}>
            <div className="flex -space-x-2">
              {['AS', 'SG', 'PM', 'RK'].map((init, i) => (
                <span
                  key={init}
                  className="grid size-8 place-items-center rounded-full border-2 border-paper text-[10px] font-semibold text-white"
                  style={{ background: ['#145C36', '#3b7a57', '#5c6ac4', '#b45309'][i] }}
                >
                  {init}
                </span>
              ))}
            </div>
            <p className="text-xs leading-snug text-muted">
              <span className="font-semibold text-ink">6 ready workspaces</span> with 300+ seeded bills across Nepal
            </p>
          </div>
        </div>
        <HeroVisual />
      </div>
    </section>
  )
}

function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[620px] lg:max-w-none">
      <div className="dotted-paper absolute -right-5 -top-6 size-40 rounded-full opacity-60" aria-hidden="true" />
      <div className="relative rounded-[26px] border border-line bg-surface shadow-[0_40px_80px_-40px_rgba(15,42,28,0.45)]">
        {/* Browser chrome */}
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <span className="size-2.5 rounded-full bg-danger/70" />
          <span className="size-2.5 rounded-full bg-warn/70" />
          <span className="size-2.5 rounded-full bg-ok/70" />
          <div className="mx-auto flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 py-1 text-[10px] text-muted">
            <span className="size-1.5 rounded-full bg-ok" />
            app.nepalbiz.os / dashboard
          </div>
        </div>
        <div className="flex overflow-hidden rounded-b-[26px]">
          {/* Mini sidebar */}
          <div className="hidden w-[86px] shrink-0 flex-col gap-1.5 bg-sidebar p-2.5 sm:flex">
            <div className="mb-2 flex items-center gap-1.5 px-1">
              <span className="grid size-5 place-items-center rounded-md bg-lime text-[9px] font-bold text-lime-ink">N</span>
              <span className="text-[9px] font-semibold text-sidebar-ink">NepalBiz</span>
            </div>
            {['Dashboard', 'POS', 'Orders', 'Stock', 'Books', 'Reports'].map((label, i) => (
              <div
                key={label}
                className={cn(
                  'flex items-center gap-1.5 rounded-md px-1.5 py-1.5 text-[8.5px] font-medium',
                  i === 0 ? 'bg-lime text-lime-ink' : 'text-sidebar-muted',
                )}
              >
                <span className={cn('size-1.5 rounded-full', i === 0 ? 'bg-lime-ink' : 'bg-sidebar-muted/60')} />
                {label}
              </div>
            ))}
            <div className="mt-auto rounded-md border border-white/10 bg-white/5 p-1.5 text-[8px] text-sidebar-muted">
              <div className="flex items-center gap-1 text-lime">
                <WifiOff className="size-2.5" /> Offline ready
              </div>
            </div>
          </div>
          {/* Main */}
          <div className="min-w-0 flex-1 bg-paper p-3.5 sm:p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[9px] text-muted">Momo Ghar Cafe · Lazimpat</div>
                <div className="font-display text-[15px] font-semibold tracking-tight text-ink">Namaste, Aayush</div>
              </div>
              <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[8.5px] font-medium text-muted">
                Poush 14, 2083 BS
              </span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[
                { label: "Today's sales", value: 'NPR 48,350', delta: '+18.4%' },
                { label: 'Bills', value: '37', delta: '+6' },
                { label: 'Avg ticket', value: 'NPR 1,306', delta: '+4.2%' },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded-xl border border-line bg-surface p-2.5">
                  <div className="text-[8.5px] text-muted">{kpi.label}</div>
                  <div className="num mt-0.5 font-display text-[13px] font-semibold tracking-tight text-ink">{kpi.value}</div>
                  <div className="mt-0.5 text-[8px] font-medium text-ok">{kpi.delta}</div>
                </div>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-[1.35fr_1fr] gap-2">
              <div className="rounded-xl border border-line bg-surface p-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-medium text-ink">Sales by hour</span>
                  <span className="flex items-center gap-1 text-[8px] text-muted">
                    <span className="size-1.5 rounded-full bg-brand" /> Today
                  </span>
                </div>
                <div className="mt-2 flex h-[74px] items-end gap-1">
                  {[28, 42, 36, 62, 78, 54, 88, 70, 46, 58, 34].map((h, i) => (
                    <div
                      key={i}
                      className={cn('flex-1 rounded-t-[3px]', i === 6 ? 'bg-lime' : 'bg-brand/75')}
                      style={{ height: `${h}%` }}
                    />
                  ))}
                </div>
                <div className="mt-1 flex justify-between text-[7px] text-muted">
                  <span>9a</span>
                  <span>12p</span>
                  <span>3p</span>
                  <span>6p</span>
                  <span>9p</span>
                </div>
              </div>
              <div className="rounded-xl border border-line bg-surface p-2.5">
                <div className="text-[9px] font-medium text-ink">Top sellers</div>
                <div className="mt-2 space-y-1.5">
                  {[
                    ['Chicken Momo', '24'],
                    ['Chicken Sekuwa', '14'],
                    ['Dal Bhat Thali', '11'],
                    ['Cold Coffee', '9'],
                  ].map(([name, qty]) => (
                    <div key={name} className="flex items-center justify-between text-[8.5px]">
                      <span className="truncate text-ink-soft">{name}</span>
                      <span className="num ml-2 shrink-0 font-medium text-muted">×{qty}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-2 rounded-xl border border-line bg-surface p-2.5">
              <div className="flex items-center justify-between text-[9px]">
                <span className="font-medium text-ink">Recent bills</span>
                <span className="text-muted">View all</span>
              </div>
              <div className="mt-1.5 space-y-1">
                {[
                  ['INV-2083-0142', 'Table 4 · Cash', 'NPR 1,695'],
                  ['INV-2083-0141', 'Delivery · FonePay', 'NPR 845'],
                  ['INV-2083-0140', 'Takeaway · eSewa', 'NPR 508'],
                ].map(([id, meta, amt]) => (
                  <div key={id} className="flex items-center justify-between rounded-lg bg-surface-2/70 px-2 py-1.5 text-[8.5px]">
                    <div>
                      <div className="font-medium text-ink">{id}</div>
                      <div className="text-[7.5px] text-muted">{meta}</div>
                    </div>
                    <div className="num font-semibold text-ink">{amt}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Floating cards */}
      <div className="absolute -right-3 -top-5 hidden w-[178px] rounded-2xl border border-line bg-surface p-3 shadow-xl sm:block lg:-right-7">
        <div className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-brand-soft text-brand">
            <QrCode className="size-4" />
          </span>
          <div className="min-w-0">
            <div className="text-[10px] font-semibold text-ink">FonePay QR paid</div>
            <div className="num text-[10px] text-muted">+ NPR 1,240</div>
          </div>
          <CheckCircle2 className="ml-auto size-4 shrink-0 text-ok" />
        </div>
      </div>
      <div className="absolute -bottom-6 -left-3 hidden w-[196px] rounded-2xl border border-line bg-surface p-3 shadow-xl sm:block lg:-left-7">
        <div className="flex items-start gap-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-warn/10 text-warn">
            <AlertTriangle className="size-4" />
          </span>
          <div>
            <div className="text-[10px] font-semibold text-ink">Low stock · Paneer</div>
            <div className="text-[9px] text-muted">2.4 kg left · reorder at 3 kg</div>
            <div className="mt-1.5 inline-flex rounded-full bg-brand px-2 py-0.5 text-[8px] font-medium text-white dark:text-[#06160d]">
              Create purchase order
            </div>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-3 right-2 hidden w-[170px] rounded-2xl border border-line bg-surface p-3 shadow-xl md:block lg:right-4">
        <div className="text-[9px] font-medium text-brand">Kitchen display · live</div>
        <div className="mt-1 flex items-center justify-between text-[10px]">
          <span className="font-semibold text-ink">Table 4 · 2 items</span>
          <span className="num rounded-full bg-lime px-1.5 py-0.5 text-[8px] font-semibold text-lime-ink">00:48</span>
        </div>
        <div className="mt-1 text-[8.5px] text-muted">Chicken Momo × 1 · Sweet Lassi × 2</div>
      </div>
    </div>
  )
}

/* ------------------------------ Ticker + stats ------------------------------ */

function IndustryTicker() {
  const items = VERTICAL_LIST.map((v) => v.name)
  const all = [...items, ...EXTRA_INDUSTRIES.slice(0, 4)]
  return (
    <div className="border-y border-line bg-surface/60 py-3.5 backdrop-blur">
      <div className="marquee overflow-hidden">
        <div className="marquee-track flex w-max items-center">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex shrink-0 items-center" aria-hidden={dup === 1}>
              {all.map((name) => (
                <span key={name} className="flex items-center gap-4 px-4 text-xs font-medium uppercase tracking-[0.13em] text-muted sm:px-6">
                  <span className="size-1 rounded-full bg-brand/50" />
                  {name}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function StatsBand() {
  const stats = [
    { value: '6', label: 'industry templates ready to run', accent: 'Restaurant to hotel' },
    { value: '13%', label: 'VAT invoices & CBMS sync built in', accent: 'Nepal compliant' },
    { value: '100%', label: 'offline billing with auto-sync', accent: 'Never lose a sale' },
    { value: '1', label: 'shared ledger across modules', accent: 'No double entry' },
  ]
  return (
    <section className="marketing-wrap grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="bg-surface px-5 py-6 sm:px-6">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-3xl font-semibold tracking-tight text-brand">{s.value}</span>
            <span className="text-[11px] font-medium text-ink-soft">{s.accent}</span>
          </div>
          <p className="mt-1.5 text-sm leading-snug text-muted">{s.label}</p>
        </div>
      ))}
    </section>
  )
}

/* ------------------------------ Industry explorer ------------------------------ */

function IndustryPreview({ id }: { id: VerticalId }) {
  if (id === 'restaurant') {
    return (
      <div className="grid gap-3 sm:grid-cols-[1.15fr_1fr]">
        <div className="rounded-2xl border border-line bg-paper p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-ink">Floor · Ground floor</span>
            <span className="flex items-center gap-1.5 text-[10px] text-muted">
              <span className="size-1.5 rounded-full bg-ok" /> 4 free
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[
              ['T1', 'free', '2 seats'],
              ['T2', 'occupied', '4 seats'],
              ['T3', 'free', '4 seats'],
              ['T4', 'occupied', '6 seats'],
              ['T5', 'free', '2 seats'],
              ['T6', 'reserved', '4 seats'],
              ['T7', 'free', '4 seats'],
              ['T8', 'reserved', '8 seats'],
            ].map(([name, status, seats]) => (
              <div
                key={name}
                className={cn(
                  'rounded-xl border p-2 text-center',
                  status === 'free' && 'border-ok/25 bg-ok/5',
                  status === 'occupied' && 'border-warn/25 bg-warn/5',
                  status === 'reserved' && 'border-brand/25 bg-brand-soft/70',
                )}
              >
                <div className="font-display text-sm font-semibold text-ink">{name}</div>
                <div className="text-[9px] capitalize text-muted">{status}</div>
                <div className="text-[8px] text-muted/80">{seats}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-paper p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-ink">Kitchen display</span>
            <span className="rounded-full bg-lime px-2 py-0.5 text-[9px] font-semibold text-lime-ink">3 active</span>
          </div>
          <div className="space-y-2">
            {[
              ['Table 4', 'Chicken Momo · Sweet Lassi', '00:48', 'Momo station'],
              ['Table 2', 'Dal Bhat Thali · Sekuwa', '03:12', 'Grill'],
              ['Delivery', 'Buff Momo × 2', '05:20', 'Momo station'],
            ].map(([table, items, age, station]) => (
              <div key={table} className="rounded-xl border border-line bg-surface p-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-ink">{table}</span>
                  <span className="num rounded-full bg-surface-2 px-1.5 py-0.5 text-[9px] font-medium text-muted">{age}</span>
                </div>
                <div className="mt-1 text-[10px] text-ink-soft">{items}</div>
                <div className="mt-1 text-[9px] text-muted">{station}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }
  if (id === 'retail') {
    return (
      <div className="rounded-2xl border border-line bg-paper p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold text-ink">Reorder suggestions</span>
          <span className="rounded-full bg-warn/10 px-2 py-0.5 text-[9px] font-semibold text-warn">3 items low</span>
        </div>
        <div className="space-y-2">
          {[
            ['Milk 1L', 'DRY-001', '7 left', 'reorder at 10', 70],
            ['Eggs (10 pcs)', 'DRY-002', '9 left', 'reorder at 5', 45],
            ['Basmati Rice 5kg', 'GRO-001', '18 left', 'reorder at 6', 88],
          ].map(([name, sku, stock, reorder, pct]) => (
            <div key={name} className="rounded-xl border border-line bg-surface p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold text-ink">{name}</div>
                  <div className="text-[9px] text-muted">{sku} · {reorder}</div>
                </div>
                <span className="num rounded-full bg-warn/10 px-2 py-0.5 text-[9px] font-semibold text-warn">{stock}</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
                <div className={cn('h-full rounded-full', (pct as number) < 50 ? 'bg-warn' : 'bg-brand')} style={{ width: `${pct}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }
  if (id === 'pharmacy') {
    return (
      <div className="rounded-2xl border border-line bg-paper p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold text-ink">Expiry radar · next 60 days</span>
          <span className="rounded-full bg-danger/10 px-2 py-0.5 text-[9px] font-semibold text-danger">2 urgent</span>
        </div>
        <div className="space-y-2">
          {[
            ['Cough Syrup 100ml', 'Batch CGH-2311', '44 days left', 'warn'],
            ['Vitamin C Chewable', 'Batch VTC-2312', '18 days left', 'danger'],
            ['Ibuprofen 400mg', 'Batch IBU-2312', '82 days left', 'ok'],
          ].map(([name, batch, left, tone]) => (
            <div key={name} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface p-3">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink">
                  {name}
                  {name.startsWith('Amox') && <span className="rounded bg-brand-soft px-1 text-[8px] font-semibold text-brand">Rx</span>}
                </div>
                <div className="text-[9px] text-muted">{batch}</div>
              </div>
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[9px] font-semibold',
                  tone === 'danger' ? 'bg-danger/10 text-danger' : tone === 'warn' ? 'bg-warn/10 text-warn' : 'bg-ok/10 text-ok',
                )}
              >
                {left}
              </span>
            </div>
          ))}
        </div>
      </div>
    )
  }
  if (id === 'salon') {
    return (
      <div className="rounded-2xl border border-line bg-paper p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold text-ink">Today’s chairs</span>
          <span className="text-[10px] text-muted">7 appointments</span>
        </div>
        <div className="space-y-2">
          {[
            ['09:30', 'Aashika Tamrakar', 'Bridal Makeup', 'Sneha', 'in chair'],
            ['11:30', 'Rojina Shrestha', 'Haircut — Women', 'Sneha', 'upcoming'],
            ['12:00', 'Sneha Basnet', 'Glow Facial', 'Priya', 'upcoming'],
            ['14:00', 'Pooja Khadka', 'Hair Color', 'Priya', 'upcoming'],
          ].map(([time, client, service, staff, status]) => (
            <div key={`${time}-${client}`} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-2.5">
              <span className="num w-10 shrink-0 text-[11px] font-semibold text-brand">{time}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[11px] font-medium text-ink">{client}</div>
                <div className="truncate text-[9px] text-muted">{service} · {staff}</div>
              </div>
              <span className={cn('rounded-full px-2 py-0.5 text-[8.5px] font-semibold', status === 'in chair' ? 'bg-lime text-lime-ink' : 'bg-surface-2 text-muted')}>
                {status}
              </span>
            </div>
          ))}
        </div>
      </div>
    )
  }
  if (id === 'gym') {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-paper p-4">
          <div className="mb-3 text-xs font-semibold text-ink">Renewals this week</div>
          <div className="space-y-2">
            {[
              ['Nisha Adhikari', 'Monthly · expires in 5d', 'expiring'],
              ['Rabina Shrestha', 'Zumba · expires in 3d', 'expiring'],
              ['Roshan Thapa', 'Monthly · expired 9d', 'expired'],
            ].map(([name, meta, status]) => (
              <div key={name} className="flex items-center justify-between rounded-xl border border-line bg-surface p-2.5">
                <div>
                  <div className="text-[11px] font-semibold text-ink">{name}</div>
                  <div className="text-[9px] text-muted">{meta}</div>
                </div>
                <span className={cn('rounded-full px-2 py-0.5 text-[8.5px] font-semibold', status === 'expired' ? 'bg-danger/10 text-danger' : 'bg-warn/10 text-warn')}>
                  {status === 'expired' ? 'lapsed' : 'expiring'}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-paper p-4">
          <div className="mb-3 text-xs font-semibold text-ink">Today’s classes</div>
          <div className="space-y-2">
            {[
              ['06:30', 'Morning HIIT', 'Rojina · 12/16'],
              ['07:00', 'Yoga Flow', 'Anisha · 8/12'],
              ['17:30', 'Strength Basics', 'Sandesh · 10/14'],
              ['18:30', 'Zumba Evening', 'Rojina · 15/20'],
            ].map(([time, name, meta]) => (
              <div key={time} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-2.5">
                <span className="num w-10 text-[11px] font-semibold text-brand">{time}</span>
                <div>
                  <div className="text-[11px] font-medium text-ink">{name}</div>
                  <div className="text-[9px] text-muted">{meta}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }
  return (
    <div className="rounded-2xl border border-line bg-paper p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold text-ink">Room board · Lakeside</span>
        <span className="flex items-center gap-2 text-[9px] text-muted">
          <span className="size-1.5 rounded-full bg-ok" /> available
          <span className="size-1.5 rounded-full bg-warn" /> cleaning
          <span className="size-1.5 rounded-full bg-danger" /> occupied
        </span>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {[
          ['101', 'occupied', 'Standard'],
          ['102', 'available', 'Standard'],
          ['103', 'cleaning', 'Deluxe'],
          ['201', 'occupied', 'Deluxe'],
          ['202', 'reserved', 'Super Deluxe'],
          ['203', 'available', 'Suite'],
          ['301', 'occupied', 'Rara Suite'],
          ['302', 'available', 'Penthouse'],
        ].map(([num, status, type]) => (
          <div
            key={num}
            className={cn(
              'rounded-xl border p-2.5',
              status === 'available' && 'border-ok/25 bg-ok/5',
              status === 'occupied' && 'border-danger/20 bg-danger/5',
              status === 'cleaning' && 'border-warn/25 bg-warn/5',
              status === 'reserved' && 'border-brand/25 bg-brand-soft/70',
            )}
          >
            <div className="font-display text-sm font-semibold text-ink">{num}</div>
            <div className="text-[9px] text-muted">{type}</div>
            <div className="mt-1 text-[8.5px] font-medium capitalize text-ink-soft">{status}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

function IndustryExplorer({ lang, onOpen }: { lang: Lang; onOpen: (id: VerticalId) => void }) {
  const [active, setActive] = useState<VerticalId>('restaurant')
  const v = VERTICALS[active]
  const Icon = v.icon
  return (
    <section id="industries" className="landing-section scroll-mt-20">
      <div className="marketing-wrap">
        <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">{t(lang, 'industries.eyebrow')}</div>
            <h2 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[2.6rem]">
              {t(lang, 'industries.title')}
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-muted">{t(lang, 'industries.desc')}</p>
        </div>

        <div className="grid gap-5 lg:grid-cols-[330px_1fr]">
          <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            {VERTICAL_LIST.map((item) => {
              const ItemIcon = item.icon
              const isActive = item.id === active
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActive(item.id)}
                  className={cn(
                    'focus-ring group flex min-w-[210px] items-start gap-3 rounded-2xl border p-3.5 text-left transition lg:min-w-0',
                    isActive
                      ? 'border-brand/35 bg-surface shadow-[0_12px_30px_-24px_rgba(15,42,28,0.55)]'
                      : 'border-line bg-surface/45 hover:border-line-strong hover:bg-surface',
                  )}
                >
                  <span
                    className={cn('grid size-10 shrink-0 place-items-center rounded-xl transition', isActive ? 'text-white' : 'bg-surface-2 text-ink-soft')}
                    style={isActive ? { background: item.tint } : undefined}
                  >
                    <ItemIcon className="size-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-ink">{item.name}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-muted">{item.eyebrow}</span>
                  </span>
                  <ArrowRight className={cn('ml-auto mt-1 size-4 shrink-0 transition', isActive ? 'text-brand' : 'text-transparent group-hover:text-muted')} />
                </button>
              )
            })}
            <p className="hidden px-2 pt-2 text-xs leading-relaxed text-muted lg:block">
              Plus templates for logistics, manufacturing, education, real estate, agriculture and more.
            </p>
          </div>

          <div key={active} className="rise rounded-[26px] border border-line bg-surface p-4 shadow-[0_30px_60px_-50px_rgba(15,42,28,0.5)] sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl text-white" style={{ background: v.tint }}>
                  <Icon className="size-5.5" />
                </span>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{v.eyebrow}</div>
                  <h3 className="mt-0.5 font-display text-xl font-semibold tracking-[-0.02em] text-ink">{v.name}</h3>
                  <p className="mt-1 text-sm text-ink-soft">{v.tagline}</p>
                </div>
              </div>
              <Button size="md" onClick={() => onOpen(v.id)}>
                {t(lang, 'industries.open')}
                <ArrowUpRight className="size-4" />
              </Button>
            </div>

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">{v.description}</p>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {v.highlights.map((h, i) => (
                <div key={h.title} className="rounded-2xl border border-line bg-surface-2/60 p-3.5">
                  <div className="num text-[10px] font-semibold text-brand">0{i + 1}</div>
                  <div className="mt-1 text-sm font-semibold text-ink">{h.title}</div>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{h.desc}</p>
                </div>
              ))}
            </div>

            <div className="mt-5">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">In the workspace</div>
              <IndustryPreview id={active} />
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
              <span className="text-xs font-medium text-muted">{t(lang, 'industries.modules')}:</span>
              {v.posOrderTypes.map((o) => (
                <Badge key={o} tone="neutral">
                  {o}
                </Badge>
              ))}
              <Badge tone="neutral">NPR + VAT 13%</Badge>
              <Badge tone="neutral">Offline sync</Badge>
              <Badge tone="neutral">Reports</Badge>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* -------------------------------- Features -------------------------------- */

function FeaturesSection({ lang }: { lang: Lang }) {
  return (
    <section id="features" className="landing-section scroll-mt-20 border-y border-line bg-surface/45">
      <div className="marketing-wrap">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">{t(lang, 'features.eyebrow')}</div>
          <h2 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[2.6rem]">
            {t(lang, 'features.title')}
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-muted sm:text-base">{t(lang, 'features.desc')}</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* Big POS card */}
          <div className="card-lift relative overflow-hidden rounded-[26px] border border-line bg-surface p-6 md:col-span-2">
            <div className="grid gap-6 sm:grid-cols-[1.05fr_1fr] sm:items-center">
              <div>
                <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand">
                  <ReceiptText className="size-5" />
                </span>
                <h3 className="mt-4 font-display text-xl font-semibold tracking-[-0.02em] text-ink">Bill in seconds, online or off.</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Touch-friendly POS with modifiers, split bills, discounts and held orders. Keep selling when the internet drops; every queued bill syncs automatically when you reconnect.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {['FonePay QR', 'eSewa', 'Khalti', 'Cash', 'Udhaaro'].map((m) => (
                    <Badge key={m} tone="neutral">
                      {m}
                    </Badge>
                  ))}
                </div>
              </div>
              <div className="relative rounded-2xl border border-line bg-paper p-4">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-ink">Table 4 · Dine-in</span>
                  <span className="flex items-center gap-1 rounded-full bg-warn/10 px-2 py-0.5 text-[10px] font-medium text-warn">
                    <WifiOff className="size-3" /> Offline
                  </span>
                </div>
                <div className="mt-3 space-y-2 text-xs">
                  {[
                    ['Chicken Momo', '× 2', '440'],
                    ['Sweet Lassi', '× 1', '120'],
                    ['Dal Bhat Thali', '× 1', '380'],
                  ].map(([name, qty, price]) => (
                    <div key={name} className="flex items-center justify-between">
                      <span className="text-ink-soft">{name}</span>
                      <span className="flex items-center gap-3 text-muted">
                        <span>{qty}</span>
                        <span className="num w-12 text-right text-ink">{price}</span>
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 border-t border-dashed border-line pt-2.5 text-xs">
                  <div className="flex justify-between text-muted">
                    <span>VAT 13%</span>
                    <span className="num">122.20</span>
                  </div>
                  <div className="mt-1 flex justify-between font-semibold text-ink">
                    <span>Total</span>
                    <span className="num">1,062.20</span>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-1.5">
                  <div className="rounded-lg bg-brand py-1.5 text-center text-[10px] font-medium text-white dark:text-[#06160d]">Cash</div>
                  <div className="rounded-lg border border-line bg-surface py-1.5 text-center text-[10px] font-medium text-ink-soft">FonePay</div>
                  <div className="rounded-lg border border-line bg-surface py-1.5 text-center text-[10px] font-medium text-ink-soft">eSewa</div>
                </div>
              </div>
            </div>
          </div>

          {/* VAT card */}
          <div className="card-lift rounded-[26px] border border-line bg-surface p-6">
            <span className="grid size-10 place-items-center rounded-xl bg-lime text-lime-ink">
              <ShieldCheck className="size-5" />
            </span>
            <h3 className="mt-4 font-display text-lg font-semibold tracking-[-0.02em] text-ink">VAT & CBMS, without the scramble.</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Immutable invoice series, 13% VAT registers, purchase input VAT and one-click IRD CBMS sync status on every bill.
            </p>
            <div className="mt-5 rounded-xl border border-line bg-paper p-3 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="text-muted">Output VAT</span>
                <span className="num font-semibold text-ink">NPR 42,180</span>
              </div>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-muted">Input VAT</span>
                <span className="num font-semibold text-ink">− NPR 11,240</span>
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
                <span className="font-medium text-ink">Net payable</span>
                <span className="num font-semibold text-brand">NPR 30,940</span>
              </div>
              <div className="mt-2.5 flex items-center gap-1.5 text-[10px] font-medium text-ok">
                <CheckCircle2 className="size-3.5" /> 3 invoices pending sync
              </div>
            </div>
          </div>

          {/* Inventory */}
          <div className="card-lift rounded-[26px] border border-line bg-surface p-6">
            <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand">
              <Boxes className="size-5" />
            </span>
            <h3 className="mt-4 font-display text-lg font-semibold tracking-[-0.02em] text-ink">Stock that counts itself.</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Recipes deduct ingredients on every sale. Tracked products, batches and expiry dates stay live across branches — with reorder alerts before you run out.
            </p>
            <div className="mt-5 space-y-2">
              {[
                ['Paneer', '2.4 kg', 'Low', 'warn'],
                ['Coffee Powder', '0.8 kg', 'Low', 'warn'],
                ['Chicken', '11.8 kg', 'Healthy', 'ok'],
              ].map(([name, qty, status, tone]) => (
                <div key={name} className="flex items-center justify-between rounded-lg bg-paper px-3 py-2 text-xs">
                  <span className="text-ink-soft">{name}</span>
                  <span className="flex items-center gap-2">
                    <span className="num text-ink">{qty}</span>
                    <Badge tone={tone === 'warn' ? 'warn' : 'success'}>{status}</Badge>
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Udhaaro & loyalty */}
          <div className="card-lift rounded-[26px] border border-line bg-surface p-6">
            <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand">
              <Wallet className="size-5" />
            </span>
            <h3 className="mt-4 font-display text-lg font-semibold tracking-[-0.02em] text-ink">Udhaaro and loyalty in one place.</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              A clear credit khata for every regular, WhatsApp-ready reminders, points on every rupee spent, and full visit history.
            </p>
            <div className="mt-5 rounded-xl border border-line bg-paper p-3">
              <div className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand">RS</span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-ink">Rajan Shrestha</div>
                  <div className="text-[10px] text-muted">Regular · 1,420 points</div>
                </div>
                <div className="text-right">
                  <div className="num text-sm font-semibold text-ink">NPR 2,480</div>
                  <div className="text-[10px] text-muted">outstanding</div>
                </div>
              </div>
              <div className="mt-2.5 flex gap-1.5">
                <span className="rounded-lg bg-brand px-2.5 py-1 text-[10px] font-medium text-white dark:text-[#06160d]">Receive payment</span>
                <span className="rounded-lg border border-line bg-surface px-2.5 py-1 text-[10px] font-medium text-ink-soft">Send reminder</span>
              </div>
            </div>
          </div>

          {/* Staff */}
          <div className="card-lift rounded-[26px] border border-line bg-surface p-6">
            <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand">
              <Users className="size-5" />
            </span>
            <h3 className="mt-4 font-display text-lg font-semibold tracking-[-0.02em] text-ink">Shifts, attendance & payroll preview.</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Clock staff in with a tap, see who is on the floor today and keep a monthly salary view ready for payroll.
            </p>
            <div className="mt-5 flex flex-wrap gap-1.5">
              {[
                ['AS', '09:03', 'in'],
                ['SG', '08:55', 'in'],
                ['KT', '09:12', 'in'],
                ['RM', '10:40', 'in'],
                ['MT', '—', 'off'],
              ].map(([init, time, state]) => (
                <div key={init} className="flex items-center gap-1.5 rounded-full border border-line bg-paper py-1 pl-1 pr-2.5 text-[10px]">
                  <span className={cn('grid size-5 place-items-center rounded-full text-[8px] font-semibold', state === 'in' ? 'bg-brand text-white dark:text-[#06160d]' : 'bg-surface-2 text-muted')}>
                    {init}
                  </span>
                  <span className="num text-ink-soft">{time}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Reports wide */}
          <div className="card-lift relative overflow-hidden rounded-[26px] border border-line bg-sidebar p-6 text-sidebar-ink md:col-span-2 lg:col-span-3">
            <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-center">
              <div>
                <span className="grid size-10 place-items-center rounded-xl bg-white/10 text-lime">
                  <BarChart3 className="size-5" />
                </span>
                <h3 className="mt-4 font-display text-xl font-semibold tracking-[-0.02em] text-white">Close the day with numbers you trust.</h3>
                <p className="mt-2 max-w-lg text-sm leading-relaxed text-sidebar-muted">
                  Sales by hour, top items, payment mix, category share, P&amp;L and VAT summary — all computed from the same live data, with CSV export and a printable shift report.
                </p>
                <div className="mt-5 flex flex-wrap gap-2 text-xs">
                  {['Sales trends', 'Top items', 'Payment mix', 'P&L', 'VAT return', 'CSV export'].map((x) => (
                    <span key={x} className="rounded-full border border-white/12 bg-white/5 px-2.5 py-1 text-sidebar-ink/90">
                      {x}
                    </span>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-center justify-between text-[11px] text-sidebar-muted">
                  <span>Sales · last 14 days</span>
                  <span className="flex items-center gap-1 text-lime">
                    <TrendingUp className="size-3.5" /> +18.4%
                  </span>
                </div>
                <div className="mt-4 flex h-28 items-end gap-1.5">
                  {[44, 52, 38, 66, 58, 74, 61, 82, 70, 88, 96, 78, 92, 100].map((h, i) => (
                    <div key={i} className={cn('flex-1 rounded-t-md', i === 13 ? 'bg-lime' : 'bg-white/25')} style={{ height: `${h}%` }} />
                  ))}
                </div>
                <div className="mt-3 flex items-center justify-between text-[10px] text-sidebar-muted">
                  <span>16 Dec</span>
                  <span>29 Dec</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------- How it works ------------------------------- */

function HowItWorks({ lang }: { lang: Lang }) {
  const steps = [
    {
      n: '01',
      title: 'Pick your business template',
      desc: 'Choose from restaurant, retail, pharmacy, salon, gym or hotel. Each workspace opens with realistic catalogue, staff, customers and 30 days of seeded bills.',
      icon: Sparkles,
    },
    {
      n: '02',
      title: 'Sell, scan or schedule',
      desc: 'Bill at the counter, send tickets to the kitchen, book an appointment or check a guest into a room. Stock, loyalty and VAT update themselves.',
      icon: CreditCard,
    },
    {
      n: '03',
      title: 'Close the day & sync',
      desc: 'Review cash, payments and low stock, record expenses, then push pending invoices to IRD CBMS and export a clean VAT summary.',
      icon: Landmark,
    },
  ]
  return (
    <section className="landing-section">
      <div className="marketing-wrap">
        <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">How it works</div>
            <h2 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[2.4rem]">
              From setup to first bill in minutes.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-muted">
            No long onboarding project. Start with a template, try the flows and invite your team when you are ready.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {steps.map((s) => (
            <div key={s.n} className="relative rounded-[24px] border border-line bg-surface p-6">
              <div className="flex items-center justify-between">
                <span className="num font-display text-sm font-semibold text-brand">{s.n}</span>
                <span className="grid size-9 place-items-center rounded-xl bg-surface-2 text-ink-soft">
                  <s.icon className="size-4.5" />
                </span>
              </div>
              <h3 className="mt-5 font-display text-lg font-semibold tracking-[-0.02em] text-ink">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.desc}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-dashed border-line-strong bg-surface/50 px-5 py-4 text-xs text-muted">
          <span className="flex items-center gap-2">
            <Printer className="size-4 text-brand" /> Works with 58mm / 80mm thermal printers, barcode scanners and your existing tablets.
          </span>
          <Link to="/app/dashboard" className="flex items-center gap-1 font-medium text-brand hover:underline">
            Try the live demo <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------ Nepal-first band ------------------------------ */

function NepalSection({ lang }: { lang: Lang }) {
  const items = [
    { icon: CalendarDays, title: 'Bikram Sambat + AD', desc: 'Every invoice, report and dashboard shows Nepali dates alongside English dates.' },
    { icon: ShieldCheck, title: 'VAT 13% & IRD CBMS', desc: 'Tax invoices, VAT registers, input VAT and CBMS sync status built into billing.' },
    { icon: QrCode, title: 'FonePay, eSewa, Khalti', desc: 'Dynamic QR for the exact bill amount, wallet settlements and cash reconciliation.' },
    { icon: CloudOff, title: 'Offline-first by default', desc: 'Take orders, print KOTs and settle bills without internet. Queued sales sync automatically.' },
    { icon: Languages, title: 'Nepali & English', desc: 'Devanagari-ready fonts, bilingual shell and Nepali number formatting when you need it.' },
    { icon: MapPin, title: 'Multi-branch, ward-aware', desc: 'Branch-level stock, staff and reports with consolidated owner view and local addresses.' },
  ]
  return (
    <section className="pb-6">
      <div className="marketing-wrap">
        <div className="relative overflow-hidden rounded-[32px] bg-sidebar px-6 py-12 text-sidebar-ink sm:px-10 sm:py-14">
          <div className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-lime/20 blur-[90px]" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-32 left-1/3 size-80 rounded-full bg-brand/40 blur-[100px]" aria-hidden="true" />
          <div className="relative max-w-2xl">
            <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-lime">Built for Nepal</div>
            <h2 className="font-display text-3xl font-semibold leading-[1.1] tracking-[-0.03em] text-white sm:text-[2.5rem]">
              Built for how Nepal actually does business.
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-sidebar-muted sm:text-base">
              Not a generic global POS with a currency dropdown. Local tax, local payments, local dates and local connectivity realities are first-class features.
            </p>
          </div>
          <div className="relative mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <div key={item.title} className="rounded-2xl border border-white/10 bg-white/[0.045] p-4 backdrop-blur-sm">
                <span className="grid size-9 place-items-center rounded-xl bg-lime/15 text-lime">
                  <item.icon className="size-4.5" />
                </span>
                <h3 className="mt-3.5 text-sm font-semibold text-white">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-sidebar-muted">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

/* -------------------------------- Pricing -------------------------------- */

const PLANS = [
  {
    name: 'Starter',
    monthly: 999,
    yearly: 9999,
    wasMonthly: 1499,
    wasYearly: 14999,
    desc: 'For new shops, cafes and single-counter businesses.',
    featured: true,
    badge: 'Most popular',
    features: [
      'POS, billing & 13% VAT invoices',
      'Inventory, recipes or batch stock',
      'Udhaaro credit khata & loyalty points',
      'Vertical workflow (tables, KDS, rooms, classes)',
      'Staff attendance & daily reports',
      'Offline mode with auto-sync',
    ],
  },
  {
    name: 'Growth',
    monthly: 1499,
    yearly: 14999,
    wasMonthly: 1999,
    wasYearly: 19999,
    desc: 'For growing teams that want full books in one place.',
    featured: false,
    badge: 'Best value',
    features: [
      'Everything in Starter, plus:',
      'Double-entry accounting & P&L',
      'VAT return & purchase input VAT',
      'Supplier ledger & purchase orders',
      'Expense tracking & shift close',
      'SMS / WhatsApp reminders (demo)',
    ],
  },
  {
    name: 'Professional',
    monthly: 1999,
    yearly: 19999,
    wasMonthly: 2499,
    wasYearly: 24999,
    desc: 'For multi-counter businesses that need IRD CBMS sync.',
    featured: false,
    badge: null,
    features: [
      'Everything in Growth, plus:',
      'IRD CBMS real-time invoice sync',
      'Multi-branch stock & consolidated reports',
      'Custom invoice series & branding',
      'Priority support 8 AM–9 PM',
      'Data export & audit log',
    ],
  },
  {
    name: 'Enterprise',
    monthly: 0,
    yearly: 0,
    wasMonthly: 0,
    wasYearly: 0,
    desc: 'For chains, franchises and custom workflows.',
    featured: false,
    badge: null,
    features: [
      'Everything in Professional, plus:',
      'Unlimited branches & custom roles',
      'Dedicated account manager',
      'Custom API access & integrations',
      'Onboarding & staff training',
      'Custom reporting',
    ],
  },
]

function PricingSection({ lang, onStart }: { lang: Lang; onStart: () => void }) {
  const [yearly, setYearly] = useState(true)
  return (
    <section id="pricing" className="landing-section scroll-mt-20 border-t border-line">
      <div className="marketing-wrap">
        <div className="mx-auto mb-9 max-w-2xl text-center">
          <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">{t(lang, 'pricing.eyebrow')}</div>
          <h2 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[2.6rem]">{t(lang, 'pricing.title')}</h2>
          <p className="mt-4 text-sm leading-relaxed text-muted sm:text-base">{t(lang, 'pricing.desc')}</p>
          <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-line bg-surface p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setYearly(false)}
              className={cn('focus-ring rounded-full px-4 py-1.5 text-xs font-semibold transition', !yearly ? 'bg-sidebar text-white' : 'text-muted hover:text-ink')}
            >
              {t(lang, 'billing.monthly')}
            </button>
            <button
              type="button"
              onClick={() => setYearly(true)}
              className={cn('focus-ring flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition', yearly ? 'bg-sidebar text-white' : 'text-muted hover:text-ink')}
            >
              {t(lang, 'billing.yearly')}
              <span className={cn('rounded-full px-1.5 py-0.5 text-[9px] font-semibold', yearly ? 'bg-lime text-lime-ink' : 'bg-lime/60 text-lime-ink')}>
                {t(lang, 'billing.save')}
              </span>
            </button>
          </div>
        </div>

        <div className="grid items-stretch gap-4 lg:grid-cols-4">
          {PLANS.map((plan) => {
            const price = yearly ? plan.yearly : plan.monthly
            const was = yearly ? plan.wasYearly : plan.wasMonthly
            const isCustom = plan.monthly === 0
            return (
              <div
                key={plan.name}
                className={cn(
                  'relative flex flex-col rounded-[26px] border p-5 sm:p-6',
                  plan.featured ? 'border-brand/45 bg-surface shadow-[0_28px_60px_-42px_rgba(15,42,28,0.55)] ring-1 ring-brand/20' : 'border-line bg-surface/75',
                )}
              >
                {plan.badge && (
                  <span className={cn('absolute right-5 top-5 rounded-full px-2 py-0.5 text-[10px] font-semibold', plan.featured ? 'bg-brand text-white dark:text-[#06160d]' : 'bg-lime text-lime-ink')}>
                    {plan.badge}
                  </span>
                )}
                <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-ink">{plan.name}</h3>
                <p className="mt-1 min-h-10 text-xs leading-relaxed text-muted">{plan.desc}</p>
                <div className="mt-5">
                  {isCustom ? (
                    <div className="font-display text-[2rem] font-semibold tracking-[-0.03em] text-ink">Custom</div>
                  ) : (
                    <div className="flex flex-wrap items-baseline gap-1.5">
                      <span className="num font-display text-[2rem] font-semibold leading-none tracking-[-0.03em] text-ink">
                        NPR {price.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs text-muted">/{yearly ? 'yr' : 'mo'}</span>
                    </div>
                  )}
                  <div className="mt-1.5 min-h-4 text-[11px] text-muted">
                    {isCustom ? (
                      'Tailored to your group'
                    ) : yearly ? (
                      <>
                        <span className="line-through">NPR {was.toLocaleString('en-IN')}</span> · works out at NPR {Math.round(price / 12).toLocaleString('en-IN')}/mo
                      </>
                    ) : (
                      <>
                        <span className="line-through">NPR {was.toLocaleString('en-IN')}</span> · billed monthly
                      </>
                    )}
                  </div>
                </div>
                <ul className="mt-5 flex-1 space-y-2.5 border-t border-line pt-5">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-xs leading-relaxed text-ink-soft">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-brand" />
                      <span className={f.startsWith('Everything in') ? 'font-medium text-ink' : undefined}>{f}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  className="mt-6 w-full"
                  variant={plan.featured ? 'primary' : isCustom ? 'outline' : 'secondary'}
                  onClick={onStart}
                >
                  {isCustom ? t(lang, 'pricing.talk') : t(lang, 'pricing.cta')}
                </Button>
              </div>
            )
          })}
        </div>
        <p className="mt-5 text-center text-xs text-muted">{t(lang, 'pricing.vatNote')} · 7-day free trial · no credit card needed.</p>
      </div>
    </section>
  )
}

/* ------------------------------- Scenarios ------------------------------- */

function ScenariosSection({ lang, onOpen }: { lang: Lang; onOpen: (id: VerticalId) => void }) {
  const scenarios: { id: VerticalId; name: string; place: string; text: string; stat: string; statLabel: string }[] = [
    {
      id: 'restaurant',
      name: 'Momo Ghar Cafe',
      place: 'Lazimpat, Kathmandu',
      text: 'Floor map, kitchen display, recipes and udhaaro for the evening rush — still billing when the fibre line drops.',
      stat: '07',
      statLabel: 'active tables & KDS tickets in demo',
    },
    {
      id: 'pharmacy',
      name: 'Sagarmatha Pharmacy',
      place: 'Itahari Chowk, Sunsari',
      text: 'Batch-wise strips, Rx flags, expiry radar and supplier purchases for a busy neighbourhood pharmacy.',
      stat: '02',
      statLabel: 'batches expiring within 60 days',
    },
    {
      id: 'salon',
      name: 'Glow Studio Salon',
      place: 'Jhamsikhel, Lalitpur',
      text: 'Chair-wise appointments for five stylists, service durations, bridal packages and take-home retail.',
      stat: '07',
      statLabel: 'appointments on today’s board',
    },
  ]
  return (
    <section className="landing-section border-t border-line bg-surface/40">
      <div className="marketing-wrap">
        <div className="mb-9 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">Included demo workspaces</div>
            <h2 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[2.4rem]">
              See your business in the demo.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-muted">
            Every template ships with a real catalogue, staff, customers and a month of transactions — open one and start clicking.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {scenarios.map((s) => {
            const v = VERTICALS[s.id]
            const Icon = v.icon
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onOpen(s.id)}
                className="card-lift focus-ring group flex flex-col rounded-[26px] border border-line bg-surface p-6 text-left"
              >
                <div className="flex items-center justify-between">
                  <span className="grid size-11 place-items-center rounded-2xl text-white" style={{ background: v.tint }}>
                    <Icon className="size-5" />
                  </span>
                  <span className="num rounded-full border border-line px-2 py-0.5 font-display text-sm font-semibold text-brand">{s.stat}</span>
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold tracking-[-0.02em] text-ink">{s.name}</h3>
                <div className="text-xs text-muted">{s.place}</div>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">{s.text}</p>
                <div className="mt-4 text-[11px] font-medium text-muted">{s.statLabel}</div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand">
                  {t(lang, 'industries.open')}
                  <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* ---------------------------------- FAQ ---------------------------------- */

const FAQS = [
  {
    q: 'I do not run a restaurant. Does this work for my business?',
    a: 'Yes — that is the point. NepalBiz OS ships six ready workspaces: restaurant & cafe, retail & grocery, pharmacy & clinic, salon & spa, gym & fitness, and hotel & lodge. Each one changes the catalogue, workflow, dashboard widgets and reports while keeping the same POS, stock, VAT and accounting engine.',
  },
  {
    q: 'Does billing really work when the internet goes down?',
    a: 'In the live demo, flip the offline switch in the top bar and keep selling. Sales are queued locally with a visible pending count; when you go back online the queue syncs automatically. A production build uses the same queue pattern against IndexedDB / SQLite.',
  },
  {
    q: 'How are FonePay QR, eSewa and Khalti handled?',
    a: 'A FonePay Dynamic QR carries the exact bill amount so customers can scan with eSewa, Khalti or any bank app and the bill closes once paid. In this demo, choosing FonePay opens a demo QR with a “Mark as paid” action; eSewa and Khalti appear as wallet payment methods.',
  },
  {
    q: 'Is it ready for Nepal VAT and IRD CBMS?',
    a: 'Every sale calculates 13% VAT, keeps an immutable invoice number per fiscal year, feeds the VAT return and shows CBMS sync status. You can sync pending invoices from the Accounting screen in the demo; real CBMS credentials would plug into that same action.',
  },
  {
    q: 'Can I manage more than one branch or outlet?',
    a: 'Yes. Each workspace starts with two branches. Use the branch switcher in the top bar to view one branch or all branches consolidated — stock, sales, expenses and reports follow the filter.',
  },
  {
    q: 'What happens if I switch industry templates?',
    a: 'Opening another template from the website loads a fresh workspace with that industry’s demo data. Your current workspace lives in this browser’s local storage, so you can reset or replace it from onboarding or Settings at any time.',
  },
  {
    q: 'What is included in the free trial and pricing?',
    a: 'The 7-day trial includes every module and template with no card required. Paid plans start at NPR 999/month (Starter), NPR 1,499/month (Growth) and NPR 1,999/month (Professional); yearly billing gives two months free. All prices exclude 13% VAT.',
  },
  {
    q: 'Can I export my data?',
    a: 'Reports export to CSV and receipts are print-ready. In this front-end demo, all data is stored in your browser; a production deployment would add role-based export, scheduled reports and backups.',
  },
]

function FaqSection({ lang }: { lang: Lang }) {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section id="faq" className="landing-section scroll-mt-20">
      <div className="marketing-wrap grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
        <div>
          <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">{t(lang, 'faq.eyebrow')}</div>
          <h2 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[2.5rem]">{t(lang, 'faq.title')}</h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
            Still curious? Open the live demo and click around — no signup, no card, everything is editable.
          </p>
          <Link to="/app/dashboard" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">
            Open live demo <ArrowUpRight className="size-4" />
          </Link>
        </div>
        <div className="divide-y divide-line rounded-[24px] border border-line bg-surface px-5 sm:px-6">
          {FAQS.map((f, i) => {
            const isOpen = open === i
            return (
              <div key={f.q}>
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  className="focus-ring flex w-full items-center justify-between gap-4 py-4 text-left"
                >
                  <span className="text-sm font-medium text-ink sm:text-[0.95rem]">{f.q}</span>
                  <ChevronDown className={cn('size-4 shrink-0 text-muted transition-transform duration-200', isOpen && 'rotate-180')} />
                </button>
                <div className={cn('grid transition-all duration-200', isOpen ? 'grid-rows-[1fr] pb-4' : 'grid-rows-[0fr]')}>
                  <div className="overflow-hidden">
                    <p className="max-w-2xl pr-6 text-sm leading-relaxed text-muted">{f.a}</p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* ------------------------------- Final CTA + footer ------------------------------- */

function FinalCta({ lang, onStart }: { lang: Lang; onStart: () => void }) {
  return (
    <section className="pb-16 sm:pb-20">
      <div className="marketing-wrap">
        <div className="relative overflow-hidden rounded-[32px] bg-sidebar px-6 py-12 text-center text-sidebar-ink sm:px-10 sm:py-16">
          <div className="pointer-events-none absolute inset-0 opacity-40" aria-hidden="true">
            <div className="dotted-paper absolute inset-0 opacity-20" />
            <div className="absolute -left-20 top-0 size-72 rounded-full bg-brand/60 blur-[100px]" />
            <div className="absolute -right-10 bottom-0 size-72 rounded-full bg-lime/25 blur-[100px]" />
          </div>
          <div className="relative mx-auto max-w-2xl">
            <div className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-sidebar-ink/90">
              <span className="size-1.5 rounded-full bg-lime" /> 6 verticals · 1 unified ledger
            </div>
            <h2 className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-white sm:text-[2.75rem]">{t(lang, 'cta.title')}</h2>
            <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-sidebar-muted sm:text-base">{t(lang, 'cta.desc')}</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Button size="lg" variant="lime" onClick={onStart} className="h-12 px-6">
                {t(lang, 'hero.cta1')}
                <ArrowRight className="size-4" />
              </Button>
              <Link to="/app/dashboard">
                <Button size="lg" variant="outline" className="h-12 w-full border-white/20 bg-white/5 px-6 text-white hover:bg-white/10 sm:w-auto">
                  {t(lang, 'hero.cta2')}
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Footer({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  return (
    <footer className="border-t border-line bg-surface/50">
      <div className="marketing-wrap py-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
              Unified business operations for Nepal — POS, inventory, accounting, VAT, customers, staff and reports in one workspace.
            </p>
            <div className="mt-4 flex items-center gap-2">
              <LangSwitch lang={lang} setLang={setLang} />
              <span className="text-xs text-muted">Kathmandu, Nepal</span>
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.13em] text-ink">{t(lang, 'footer.product')}</div>
            <ul className="mt-4 space-y-2.5 text-sm text-muted">
              <li><a href="#industries" className="hover:text-ink">Industry templates</a></li>
              <li><a href="#features" className="hover:text-ink">Features</a></li>
              <li><a href="#pricing" className="hover:text-ink">Pricing</a></li>
              <li><Link to="/app/dashboard" className="hover:text-ink">Live demo</Link></li>
            </ul>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.13em] text-ink">{t(lang, 'footer.company')}</div>
            <ul className="mt-4 space-y-2.5 text-sm text-muted">
              <li><Link to="/start" className="hover:text-ink">Start a workspace</Link></li>
              <li><a href="#faq" className="hover:text-ink">FAQ</a></li>
              <li><a href="mailto:hello@nepalbiz.os" className="hover:text-ink">hello@nepalbiz.os</a></li>
            </ul>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.13em] text-ink">{t(lang, 'footer.support')}</div>
            <ul className="mt-4 space-y-2.5 text-sm text-muted">
              <li>9 AM – 8 PM · Sun–Fri</li>
              <li>Phone & WhatsApp support</li>
              <li>Remote onboarding</li>
              <li>Nepali & English</li>
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-line pt-6 text-xs text-muted sm:flex-row sm:items-center">
          <span>© {new Date().getFullYear()} NepalBiz OS. {t(lang, 'footer.rights')}</span>
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>Demo product · data stays in your browser</span>
            <span className="flex items-center gap-1"><Clock className="size-3.5" /> Asia/Kathmandu</span>
          </span>
        </div>
      </div>
    </footer>
  )
}

/* --------------------------------- Page --------------------------------- */

export default function Landing() {
  const [lang, setLang] = useState<Lang>('en')
  const [scrolled, setScrolled] = useState(false)
  const navigate = useNavigate()
  const { state, startWorkspace } = useWorkspace()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const openDemo = (id: VerticalId) => {
    if (!state) {
      startWorkspace(id)
      navigate('/app/dashboard')
    } else {
      navigate(`/start?vertical=${id}`)
    }
  }

  const goStart = () => navigate('/start')

  return (
    <div className={cn('min-h-screen overflow-x-clip bg-paper text-ink', lang === 'ne' && 'font-np')}>
      <Navbar lang={lang} setLang={setLang} scrolled={scrolled} onStart={goStart} />
      <main>
        <Hero lang={lang} onStart={goStart} />
        <IndustryTicker />
        <div className="pt-10">
          <StatsBand />
        </div>
        <IndustryExplorer lang={lang} onOpen={openDemo} />
        <FeaturesSection lang={lang} />
        <HowItWorks lang={lang} />
        <NepalSection lang={lang} />
        <PricingSection lang={lang} onStart={goStart} />
        <ScenariosSection lang={lang} onOpen={openDemo} />
        <FaqSection lang={lang} />
        <FinalCta lang={lang} onStart={goStart} />
      </main>
      <Footer lang={lang} setLang={setLang} />
    </div>
  )
}
