import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Check, Loader2, Menu, Minus, Plus, X } from 'lucide-react'
import { Logo } from '../components/Logo'
import { Button } from '../components/ui'
import { errorMessage } from '../lib/api'
import { cn } from '../lib/format'
import { translate } from '../lib/i18n'
import { useWorkspace } from '../lib/store'
import type { Lang, VerticalId } from '../lib/types'
import { VERTICAL_LIST, VERTICALS } from '../lib/verticals'

const t = (lang: Lang, key: string) => translate(lang, key)

/* ---------------------------------- Nav ---------------------------------- */

function LangSwitch({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  return (
    <div className="inline-flex items-center gap-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em]">
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={cn('focus-ring rounded-md px-1.5 py-1 transition', lang === 'en' ? 'text-ink underline decoration-line-strong underline-offset-4' : 'text-muted hover:text-ink')}
      >
        EN
      </button>
      <span className="text-muted/40">/</span>
      <button
        type="button"
        onClick={() => setLang('ne')}
        aria-pressed={lang === 'ne'}
        className={cn('focus-ring rounded-md px-1.5 py-1 font-np transition', lang === 'ne' ? 'text-ink underline decoration-line-strong underline-offset-4' : 'text-muted hover:text-ink')}
      >
        नेपाली
      </button>
    </div>
  )
}

function Navbar({
  lang,
  setLang,
  scrolled,
  authed,
  stateExists,
  onStart,
  onDemo,
  demoBusy,
}: {
  lang: Lang
  setLang: (l: Lang) => void
  scrolled: boolean
  authed: boolean
  stateExists: boolean
  onStart: () => void
  onDemo: () => void
  demoBusy: boolean
}) {
  const [open, setOpen] = useState(false)
  const links = [
    { href: '#platform', label: t(lang, 'nav.features') },
    { href: '#industries', label: t(lang, 'nav.industries') },
    { href: '#pricing', label: t(lang, 'nav.pricing') },
    { href: '#faq', label: t(lang, 'nav.faq') },
  ]
  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-all duration-300',
        scrolled ? 'border-b border-line bg-paper/90 backdrop-blur-xl' : 'border-b border-transparent',
      )}
    >
      <div className="marketing-wrap flex h-[68px] items-center justify-between gap-4">
        <Link to="/" className="focus-ring rounded-lg" aria-label="NepalBiz OS home">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-8 lg:flex" aria-label="Main">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="focus-ring rounded-lg text-[13px] font-medium text-muted transition hover:text-ink">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-4 lg:flex">
          <LangSwitch lang={lang} setLang={setLang} />
          {authed ? (
            <Button size="md" onClick={onStart}>
              Open workspace
              <ArrowRight className="size-3.5" />
            </Button>
          ) : (
            <>
              <Link to="/login" className="focus-ring text-[13px] font-medium text-ink-soft transition hover:text-ink">
                {t(lang, 'nav.signin')}
              </Link>
              <Button size="md" onClick={onStart}>
                {t(lang, 'nav.start')}
                <ArrowRight className="size-3.5" />
              </Button>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 lg:hidden">
          <LangSwitch lang={lang} setLang={setLang} />
          <button
            type="button"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="focus-ring grid size-10 place-items-center rounded-[10px] border border-line bg-surface text-ink"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {open && (
        <div className="border-t border-line bg-paper px-5 pb-5 pt-2 lg:hidden">
          <nav className="flex flex-col" aria-label="Mobile">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="border-b border-line/70 py-3.5 font-display text-[1.35rem] text-ink"
              >
                {l.label}
              </a>
            ))}
          </nav>
          <div className="mt-5 flex flex-col gap-2">
            {authed ? (
              <Button
                onClick={() => {
                  setOpen(false)
                  onStart()
                }}
              >
                Open workspace <ArrowRight className="size-4" />
              </Button>
            ) : (
              <>
                <Link to="/login" onClick={() => setOpen(false)}>
                  <Button variant="secondary" className="w-full">
                    {t(lang, 'nav.signin')}
                  </Button>
                </Link>
                <Button
                  onClick={() => {
                    setOpen(false)
                    onStart()
                  }}
                >
                  {t(lang, 'nav.start')} <ArrowRight className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setOpen(false)
                    onDemo()
                  }}
                  disabled={demoBusy}
                >
                  {demoBusy ? <Loader2 className="size-4 animate-spin" /> : null}
                  {t(lang, 'hero.cta2')}
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  )
}

/* ---------------------------------- Hero ---------------------------------- */

function HeroProduct() {
  return (
    <div className="relative mx-auto w-full max-w-[640px] lg:max-w-none">
      <div className="absolute -inset-2.5 rounded-[18px] border border-line/80" aria-hidden="true" />
      <span className="absolute -right-4 -top-4 hidden size-8 rounded-[6px] bg-lime lg:block" aria-hidden="true" />

      <div className="relative overflow-hidden rounded-[14px] border border-line bg-surface shadow-[0_40px_80px_-46px_rgba(12,42,29,0.55)]">
        {/* Browser chrome */}
        <div className="flex h-9 items-center gap-3 border-b border-line bg-surface-2/60 px-4">
          <div className="flex gap-1.5">
            <span className="size-2 rounded-full border border-line-strong/70 bg-surface" />
            <span className="size-2 rounded-full border border-line-strong/70 bg-surface" />
            <span className="size-2 rounded-full border border-line-strong/70 bg-surface" />
          </div>
          <div className="mx-auto hidden items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-0.5 font-mono text-[9px] text-muted sm:flex">
            app.nepalbiz.os / dashboard
          </div>
          <span className="ml-auto flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted sm:ml-0">
            <span className="size-1.5 rounded-full bg-ok" /> Live
          </span>
        </div>

        <div className="flex">
          {/* Mini sidebar */}
          <div className="hidden w-[106px] shrink-0 flex-col gap-1 bg-sidebar p-3 sm:flex">
            <div className="mb-3 flex items-center gap-1.5 px-0.5">
              <span className="grid size-4 place-items-center rounded-[4px] bg-lime text-[8px] font-bold text-lime-ink">N</span>
              <span className="text-[9px] font-semibold tracking-tight text-sidebar-ink">NepalBiz</span>
            </div>
            {['Dashboard', 'POS', 'Kitchen', 'Stock', 'Books', 'Reports'].map((label, i) => (
              <div
                key={label}
                className={cn(
                  'relative flex items-center rounded-[6px] px-2 py-1.5 text-[8.5px] font-medium',
                  i === 0 ? 'bg-white/[0.07] text-sidebar-ink' : 'text-sidebar-muted',
                )}
              >
                {i === 0 && <span className="absolute left-0 h-3 w-0.5 rounded-full bg-lime" />}
                {label}
              </div>
            ))}
            <div className="mt-auto rounded-[6px] border border-white/10 px-2 py-1.5 font-mono text-[7.5px] text-sidebar-muted">
              Offline ready
            </div>
          </div>

          {/* Main */}
          <div className="min-w-0 flex-1 bg-paper p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-[8px] uppercase tracking-[0.08em] text-muted">Momo Ghar Cafe · Lazimpat</div>
                <div className="mt-0.5 font-display text-[22px] leading-none text-ink">Dashboard</div>
              </div>
              <span className="rounded-md border border-line bg-surface px-2 py-1 font-mono text-[8px] text-muted">
                Poush 14, 2083 BS
              </span>
            </div>

            <div className="mt-3.5 grid grid-cols-3 divide-x divide-line overflow-hidden rounded-[10px] border border-line bg-surface">
              {[
                ['Today’s sales', 'NPR 5,074', '+12.4%'],
                ['Bills today', '8', '+2'],
                ['Avg ticket', 'NPR 634', '−4.1%'],
              ].map(([label, value, delta]) => (
                <div key={label} className="px-3 py-2.5">
                  <div className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">{label}</div>
                  <div className="num mt-1 font-sans text-[14px] font-semibold tracking-[-0.02em] text-ink">{value}</div>
                  <div className={cn('mt-0.5 text-[8px] font-medium', delta.startsWith('−') ? 'text-danger' : 'text-ok')}>{delta}</div>
                </div>
              ))}
            </div>

            <div className="mt-2.5 grid grid-cols-[1.35fr_1fr] gap-2.5">
              <div className="rounded-[10px] border border-line bg-surface p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-medium text-ink">Sales · last 14 days</span>
                  <span className="flex items-center gap-1 font-mono text-[7.5px] text-muted">
                    <span className="size-1.5 rounded-full bg-brand" /> Today
                  </span>
                </div>
                <div className="mt-3 flex h-[88px] items-end gap-1">
                  {[38, 52, 42, 66, 58, 78, 62, 84, 70, 90, 98, 76, 92, 100].map((h, i) => (
                    <div
                      key={i}
                      className={cn('flex-1 rounded-t-[2px]', i === 13 ? 'bg-lime' : 'bg-brand/70')}
                      style={{ height: `${h}%` }}
                    />
                  ))}
                </div>
                <div className="mt-1.5 flex justify-between font-mono text-[7px] text-muted">
                  <span>16 Dec</span>
                  <span>29 Dec</span>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="rounded-[10px] border border-line bg-surface p-3">
                  <div className="flex items-center justify-between text-[9px]">
                    <span className="font-medium text-ink">Kitchen display</span>
                    <span className="rounded-full bg-lime px-1.5 py-0.5 font-mono text-[7px] font-semibold text-lime-ink">3 active</span>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    {[
                      ['Table 4', 'Momo ×2 · Lassi', '00:48'],
                      ['Delivery', 'Buff Momo ×2', '07:40'],
                    ].map(([label, items, age]) => (
                      <div key={label} className="flex items-center justify-between gap-2 rounded-md bg-surface-2 px-2 py-1.5 text-[8px]">
                        <div className="min-w-0">
                          <div className="font-medium text-ink">{label}</div>
                          <div className="truncate text-[7px] text-muted">{items}</div>
                        </div>
                        <span className="num shrink-0 font-mono text-[7px] text-muted">{age}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-[10px] border border-line bg-surface p-3">
                  <div className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">VAT · 30 days</div>
                  <div className="mt-1 flex items-baseline justify-between">
                    <span className="text-[9px] text-muted">Net payable</span>
                    <span className="num text-[12px] font-semibold text-ink">NPR 9,277</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1 text-[8px] font-medium text-warn">
                    <span className="size-1.5 rounded-full bg-warn" /> 2 invoices pending CBMS
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-2.5 rounded-[10px] border border-line bg-surface p-3">
              <div className="flex items-center justify-between text-[9px]">
                <span className="font-medium text-ink">Recent bills</span>
                <span className="font-mono text-[7.5px] text-muted">Today</span>
              </div>
              <div className="mt-2 space-y-1">
                {[
                  ['INV-2083-0142', 'Table 4 · Cash', 'NPR 1,695'],
                  ['INV-2083-0141', 'Delivery · FonePay', 'NPR 845'],
                ].map(([id, meta, amount]) => (
                  <div key={id} className="flex items-center justify-between rounded-md bg-surface-2/80 px-2 py-1.5 text-[8px]">
                    <div>
                      <div className="num font-medium text-ink">{id}</div>
                      <div className="text-[7px] text-muted">{meta}</div>
                    </div>
                    <div className="num font-semibold text-ink">{amount}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">
        <span>Live workspace · Momo Ghar Cafe</span>
        <span>VAT 13% · BS dates</span>
      </div>
    </div>
  )
}

function Hero({
  lang,
  authed,
  demoBusy,
  onStart,
  onDemo,
}: {
  lang: Lang
  authed: boolean
  demoBusy: boolean
  onStart: () => void
  onDemo: () => void
}) {
  return (
    <section className="relative overflow-hidden pb-14 pt-28 sm:pt-32 lg:pb-20 lg:pt-40">
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        <div className="ledger-lines absolute inset-x-0 top-0 h-[640px] opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="absolute -right-40 top-10 size-[520px] rounded-full bg-brand/[0.06] blur-[100px]" />
      </div>
      <div className="marketing-wrap grid items-center gap-14 lg:grid-cols-[1.02fr_1.12fr] lg:gap-12">
        <div>
          <div className="rise flex items-center gap-3" style={{ '--i': 0 } as React.CSSProperties}>
            <span className="h-px w-8 bg-ink/30" />
            <span className="eyebrow text-ink-soft">Business operating system · Nepal</span>
          </div>
          <h1
            className="rise mt-6 font-display text-[clamp(2.9rem,6vw,5rem)] font-normal leading-[0.95] tracking-[-0.02em] text-ink"
            style={{ '--i': 1 } as React.CSSProperties}
          >
            {t(lang, 'landing.heroT1')}
            <br />
            <span className="italic">{t(lang, 'landing.heroT2')}</span>
          </h1>
          <p
            className="rise mt-6 max-w-[30rem] text-[15px] leading-relaxed text-muted sm:text-base"
            style={{ '--i': 2 } as React.CSSProperties}
          >
            {t(lang, 'landing.heroSub')}
          </p>
          <div className="rise mt-8 flex flex-wrap items-center gap-4" style={{ '--i': 3 } as React.CSSProperties}>
            <Button size="lg" onClick={onStart} className="h-12 px-6 text-sm">
              {authed ? 'Open workspace' : t(lang, 'hero.cta1')}
              <ArrowRight className="size-4" />
            </Button>
            <button
              type="button"
              onClick={onDemo}
              disabled={demoBusy}
              className="focus-ring inline-flex items-center gap-2 rounded-md px-1 py-2 text-sm font-medium text-ink underline decoration-line-strong decoration-1 underline-offset-[6px] transition hover:decoration-ink disabled:opacity-60"
            >
              {demoBusy ? <Loader2 className="size-4 animate-spin" /> : <ArrowUpRight className="size-4" />}
              {t(lang, 'hero.cta2')}
            </button>
          </div>
          <div className="rise mt-10 flex flex-wrap items-center gap-x-7 gap-y-2 border-t border-line pt-4 font-mono text-[10px] uppercase tracking-[0.1em] text-muted" style={{ '--i': 4 } as React.CSSProperties}>
            <span className="flex items-center gap-2"><Check className="size-3 text-brand" /> VAT 13% &amp; CBMS</span>
            <span className="flex items-center gap-2"><Check className="size-3 text-brand" /> Offline-first POS</span>
            <span className="flex items-center gap-2"><Check className="size-3 text-brand" /> Bikram Sambat dates</span>
          </div>
        </div>
        <div className="rise" style={{ '--i': 2 } as React.CSSProperties}>
          <HeroProduct />
        </div>
      </div>
    </section>
  )
}

/* --------------------------------- Facts --------------------------------- */

function FactStrip() {
  const facts = [
    ['6', 'industry templates', 'Restaurant, retail, pharmacy, salon, gym and hotel — not one trade relabelled.'],
    ['13%', 'VAT & CBMS-ready', 'Tax invoices, output and input VAT, and IRD CBMS sync in one return view.'],
    ['100%', 'offline-capable POS', 'Cash and credit sales queue locally with idempotent sync when the line returns.'],
    ['1', 'shared ledger', 'Stock, loyalty, VAT, khata and reports all read the same records.'],
  ]
  return (
    <section className="border-y border-line bg-surface/40">
      <div className="marketing-wrap grid grid-cols-2 divide-x divide-line lg:grid-cols-4 [&>*:nth-child(-n+2)]:border-b [&>*:nth-child(-n+2)]:border-line lg:[&>*]:border-b-0">
        {facts.map(([value, label, desc], i) => (
          <div key={label} className={cn('px-5 py-7 sm:px-7', i === 0 && 'pl-0', i === 3 && 'border-r-0')}>
            <div className="flex items-baseline gap-3">
              <span className="font-display text-[2.1rem] leading-none text-ink">{value}</span>
              <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{label}</span>
            </div>
            <p className="mt-2.5 max-w-[230px] text-xs leading-relaxed text-muted">{desc}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

/* --------------------------------- Why ---------------------------------- */

function WhySection({ lang }: { lang: Lang }) {
  const principles = [
    {
      n: '01',
      title: 'One source of truth',
      desc: 'A sale updates stock, VAT, loyalty, khata and reports in the same transaction. No exports, no re-keying, no month-end surprises.',
    },
    {
      n: '02',
      title: 'Built for the counter',
      desc: 'Fast enough for a lunch rush, honest when the internet drops, and simple enough that a new cashier learns it in one shift.',
    },
    {
      n: '03',
      title: 'Local to the receipt',
      desc: 'BS dates beside AD, 13% VAT and CBMS, FonePay QR, eSewa and Khalti, udhaaro and Nepali-first typography.',
    },
  ]
  return (
    <section className="landing-section">
      <div className="marketing-wrap grid gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-20">
        <div>
          <div className="eyebrow mb-5">{t(lang, 'landing.whyEyebrow')}</div>
          <h2 className="max-w-[18ch] font-display text-[clamp(2.2rem,4.4vw,3.5rem)] font-normal leading-[1.02] tracking-[-0.015em] text-ink">
            {t(lang, 'landing.whyTitle')}
          </h2>
          <p className="mt-6 max-w-md text-sm leading-relaxed text-muted">{t(lang, 'landing.whyDesc')}</p>
          <div className="mt-8 flex items-center gap-4 border-t border-line pt-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">In the demo workspace</div>
            <div className="flex items-center gap-2 text-xs text-ink-soft">
              <span className="size-1.5 rounded-full bg-ok" /> 300+ seeded bills · 30 days of history
            </div>
          </div>
        </div>
        <div className="border-t border-line">
          {principles.map((p) => (
            <div key={p.n} className="grid grid-cols-[44px_1fr] gap-4 border-b border-line py-6 sm:grid-cols-[60px_1fr] sm:gap-6">
              <span className="font-mono text-[11px] text-muted">{p.n}</span>
              <div>
                <h3 className="font-display text-[1.45rem] leading-tight text-ink">{p.title}</h3>
                <p className="mt-2 max-w-md text-[13px] leading-relaxed text-muted">{p.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* -------------------------------- Platform -------------------------------- */

type ModuleId = 'pos' | 'stock' | 'books' | 'khata' | 'team'

const MODULES: { id: ModuleId; n: string; title: string; desc: string; detail: string }[] = [
  {
    id: 'pos',
    n: '01',
    title: 'Point of sale',
    desc: 'Touch billing, held bills, tables, KDS and FonePay QR.',
    detail: 'Fast keyboard and touch checkout with modifiers, split or held orders, table floor, kitchen display, thermal receipt printing and dynamic FonePay QR for the exact bill amount.',
  },
  {
    id: 'stock',
    n: '02',
    title: 'Inventory & recipes',
    desc: 'Ingredient deduction, batches, expiry and purchase orders.',
    detail: 'Track raw ingredients or sellable stock, deduct recipes on every sale, watch expiry dates, raise purchase orders and keep supplier payables in one running ledger.',
  },
  {
    id: 'books',
    n: '03',
    title: 'Accounting & VAT',
    desc: 'Double-entry journal, P&L, VAT return and CBMS sync.',
    detail: 'Every sale, purchase and expense posts balanced journal lines. Review the trial balance, VAT return and profit & loss, then sync pending invoices to IRD CBMS.',
  },
  {
    id: 'khata',
    n: '04',
    title: 'Guests & khata',
    desc: 'Udhaaro limits, payments, loyalty points and reminders.',
    detail: 'Regulars get a clear credit ledger with limits and reminders. Points accumulate automatically, visit history stays in one customer record, memberships renew in a tap.',
  },
  {
    id: 'team',
    n: '05',
    title: 'Team & branches',
    desc: 'Role-based access, attendance, payroll preview, branch reports.',
    detail: 'Invite owners, cashiers, accountants, warehouse staff and auditors with permissions enforced by the API. Clock attendance, compare branches and export clean reports.',
  },
]

function VisualFrame({ label, meta, children }: { label: string; meta?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[14px] border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3 border-b border-line pb-3.5">
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{label}</span>
        {meta && <span className="font-mono text-[10px] text-muted">{meta}</span>}
      </div>
      <div className="pt-5">{children}</div>
    </div>
  )
}

function PlatformVisual({ id }: { id: ModuleId }) {
  if (id === 'pos') {
    return (
      <VisualFrame label="Counter · Table 04" meta="Dine-in · Aayush">
        <div className="mx-auto max-w-[340px] rounded-[12px] border border-line bg-paper p-5">
          <div className="flex items-start justify-between">
            <div>
              <div className="font-display text-[1.3rem] leading-none text-ink">Momo Ghar Cafe</div>
              <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.08em] text-muted">INV-2083-0142 · Poush 14</div>
            </div>
            <span className="rounded-full border border-ok/25 bg-ok/10 px-2 py-0.5 font-mono text-[9px] font-medium text-ok">PAID</span>
          </div>
          <div className="my-4 border-t border-dashed border-line-strong" />
          <div className="space-y-2 text-xs">
            {[
              ['Chicken Momo × 2', '440.00'],
              ['Sweet Lassi × 1', '120.00'],
              ['Dal Bhat Thali × 1', '380.00'],
            ].map(([item, amount]) => (
              <div key={item} className="flex justify-between text-ink-soft">
                <span>{item}</span>
                <span className="num">{amount}</span>
              </div>
            ))}
          </div>
          <div className="my-4 border-t border-dashed border-line-strong" />
          <div className="space-y-1 text-xs text-muted">
            <div className="flex justify-between"><span>Subtotal</span><span className="num text-ink-soft">940.00</span></div>
            <div className="flex justify-between"><span>VAT 13%</span><span className="num text-ink-soft">122.20</span></div>
            <div className="flex justify-between pt-1.5 text-base font-semibold text-ink"><span>Total</span><span className="num">1,062.20</span></div>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-[8px] bg-surface px-3 py-2 text-[11px]">
            <span className="flex items-center gap-1.5 font-medium text-ink">FonePay QR settled</span>
            <span className="font-mono text-[9px] text-muted">Ref NBF8K2</span>
          </div>
        </div>
      </VisualFrame>
    )
  }
  if (id === 'stock') {
    return (
      <VisualFrame label="Kitchen stock" meta="Branch · Lazimpat">
        <div className="space-y-3">
          {[
            ['Paneer', '2.4 kg left', 'reorder at 3 kg', 22, 'Low'],
            ['Chicken', '11.8 kg left', 'reorder at 5 kg', 78, 'Healthy'],
            ['Coffee powder', '0.8 kg left', 'reorder at 1 kg', 18, 'Low'],
            ['Basmati rice', '30 kg left', 'reorder at 12 kg', 86, 'Healthy'],
          ].map(([name, qty, reorder, pct, status]) => (
            <div key={name as string} className="rounded-[10px] border border-line bg-paper px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-[13px] font-medium text-ink">{name}</span>
                  <span className="ml-2 font-mono text-[10px] text-muted">{qty}</span>
                </div>
                <span className={cn('rounded-full px-2 py-0.5 font-mono text-[9px] font-medium', status === 'Low' ? 'bg-warn/10 text-warn' : 'bg-ok/10 text-ok')}>
                  {status}
                </span>
              </div>
              <div className="mt-2.5 flex items-center gap-3">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                  <div className={cn('h-full rounded-full', (pct as number) < 30 ? 'bg-warn' : 'bg-brand')} style={{ width: `${pct}%` }} />
                </div>
                <span className="text-[10px] text-muted">{reorder}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between rounded-[10px] border border-dashed border-line-strong px-4 py-3 text-xs text-muted">
          <span>Recipe: Chicken Momo −0.15 kg flour, −0.12 kg chicken per plate</span>
          <span className="font-mono text-[10px]">auto</span>
        </div>
      </VisualFrame>
    )
  }
  if (id === 'books') {
    return (
      <VisualFrame label="VAT return · Poush 2083" meta="Filing period">
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            ['Taxable sales', 'NPR 80,065'],
            ['Output VAT', 'NPR 10,408'],
            ['Input VAT', '− NPR 1,131'],
            ['Net VAT payable', 'NPR 9,277'],
          ].map(([label, value], i) => (
            <div key={label} className={cn('rounded-[10px] border px-4 py-3.5', i === 3 ? 'border-brand/25 bg-brand-soft/50' : 'border-line bg-paper')}>
              <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted">{label}</div>
              <div className="num mt-1.5 text-lg font-semibold tracking-[-0.02em] text-ink">{value}</div>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-[10px] border border-line bg-paper p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-ink">IRD CBMS sync</span>
            <span className="font-mono text-[10px] text-ok">21 / 21 synced</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full w-full rounded-full bg-brand" />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-[9px] text-muted">
            <span>Dr Cash / Bank</span>
            <span>Cr Sales revenue</span>
            <span>Cr VAT payable</span>
          </div>
        </div>
      </VisualFrame>
    )
  }
  if (id === 'khata') {
    return (
      <VisualFrame label="Guest khata" meta="Regular since 2024">
        <div className="rounded-[12px] border border-line bg-paper p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-full bg-brand-soft font-mono text-xs font-semibold text-brand">RS</span>
              <div>
                <div className="text-sm font-semibold text-ink">Rajan Shrestha</div>
                <div className="font-mono text-[10px] text-muted">Regular · 362 points</div>
              </div>
            </div>
            <div className="text-right">
              <div className="num text-base font-semibold text-ink">NPR 1,424</div>
              <div className="font-mono text-[9px] text-muted">of 8,000 limit</div>
            </div>
          </div>
          <div className="mt-4 divide-y divide-line border-t border-line">
            {[
              ['Invoice · INV-2083-0136', '28 Dec · 13:16', '+ NPR 701', 'debit'],
              ['Payment received · Cash', '26 Dec · 18:02', '− NPR 500', 'credit'],
              ['Invoice · INV-2083-0091', '19 Dec · 09:07', '+ NPR 723', 'debit'],
            ].map(([desc, meta, amount, type]) => (
              <div key={desc} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <div>
                  <div className="font-medium text-ink">{desc}</div>
                  <div className="text-[10px] text-muted">{meta}</div>
                </div>
                <span className={cn('num font-medium', type === 'debit' ? 'text-warn' : 'text-ok')}>{amount}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <span className="rounded-[8px] bg-brand px-3 py-1.5 text-[11px] font-medium text-white dark:text-[#06130c]">Receive payment</span>
            <span className="rounded-[8px] border border-line bg-surface px-3 py-1.5 text-[11px] font-medium text-ink-soft">Send reminder</span>
          </div>
        </div>
      </VisualFrame>
    )
  }
  return (
    <VisualFrame label="Team & roles" meta="Enforced by the API">
      <div className="divide-y divide-line rounded-[12px] border border-line bg-paper">
        {[
          ['Aayush Shrestha', 'aayush@momoghar.com.np', 'Owner'],
          ['Sita Gurung', 'sita@momoghar.com.np', 'Manager'],
          ['Kiran Thapa', 'kiran@momoghar.com.np', 'Cashier'],
          ['Sabina Koirala', 'sabina@momoghar.com.np', 'Accountant'],
        ].map(([name, email, role]) => (
          <div key={email} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-8 place-items-center rounded-full bg-brand-soft font-mono text-[10px] font-semibold text-brand">
                {name.split(' ').map((p) => p[0]).join('')}
              </span>
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-ink">{name}</div>
                <div className="truncate font-mono text-[9px] text-muted">{email}</div>
              </div>
            </div>
            <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 font-mono text-[9px] text-ink-soft">{role}</span>
          </div>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3">
        {[
          ['Branch 1', 'NPR 80.1K', 88],
          ['Branch 2', 'NPR 32.4K', 36],
          ['Attendance', '5 on duty', 72],
        ].map(([label, value, pct]) => (
          <div key={label as string} className="rounded-[10px] border border-line bg-paper p-3">
            <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted">{label}</div>
            <div className="num mt-1 text-xs font-semibold text-ink">{value}</div>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-brand/75" style={{ width: `${pct}%` }} />
            </div>
          </div>
        ))}
      </div>
    </VisualFrame>
  )
}

function PlatformSection({ lang }: { lang: Lang }) {
  const [active, setActive] = useState<ModuleId>('pos')
  const current = MODULES.find((m) => m.id === active)!
  return (
    <section id="platform" className="landing-section scroll-mt-20 border-t border-line bg-surface/35">
      <div className="marketing-wrap">
        <div className="mb-12 grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div>
            <div className="eyebrow mb-4">{t(lang, 'landing.platformEyebrow')}</div>
            <h2 className="max-w-[16ch] font-display text-[clamp(2.3rem,4.6vw,3.6rem)] font-normal leading-[1] tracking-[-0.015em] text-ink">
              {t(lang, 'landing.platformTitle')}
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-muted lg:pb-2">{t(lang, 'landing.platformDesc')}</p>
        </div>

        <div className="grid gap-8 lg:grid-cols-[300px_1fr] lg:gap-12">
          <div className="border-t border-line">
            {MODULES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setActive(m.id)}
                className={cn(
                  'focus-ring group flex w-full items-start gap-4 border-b border-line py-4 text-left transition',
                  active === m.id ? 'text-ink' : 'text-muted hover:text-ink',
                )}
              >
                <span className={cn('mt-1 font-mono text-[10px]', active === m.id ? 'text-brand' : 'text-muted')}>{m.n}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-medium">{m.title}</span>
                    <ArrowUpRight className={cn('size-3.5 shrink-0 transition', active === m.id ? 'text-brand' : 'text-transparent group-hover:text-muted')} />
                  </span>
                  <span className="mt-1 block text-[11.5px] leading-relaxed text-muted">{m.desc}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="min-w-0">
            <p className="mb-5 max-w-2xl text-[13px] leading-relaxed text-ink-soft sm:text-sm">{current.detail}</p>
            <div key={active} className="rise" style={{ '--i': 0 } as React.CSSProperties}>
              <PlatformVisual id={active} />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------- Industries ------------------------------- */

function IndustryPreview({ id }: { id: VerticalId }) {
  const cell = 'rounded-[8px] border px-2 py-2.5'
  if (id === 'restaurant') {
    return (
      <div className="grid gap-3 md:grid-cols-[1.1fr_1fr]">
        <div className="rounded-[12px] border border-line bg-surface p-4">
          <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
            <span>Floor · Ground</span>
            <span>4 free</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[
              ['T1', 'free'],
              ['T2', 'occupied'],
              ['T3', 'free'],
              ['T4', 'occupied'],
              ['T5', 'free'],
              ['T6', 'reserved'],
              ['T7', 'free'],
              ['T8', 'reserved'],
            ].map(([name, status]) => (
              <div
                key={name}
                className={cn(
                  cell,
                  status === 'free' && 'border-ok/25 bg-ok/[0.04]',
                  status === 'occupied' && 'border-warn/30 bg-warn/[0.05]',
                  status === 'reserved' && 'border-brand/25 bg-brand-soft/60',
                )}
              >
                <div className="font-display text-[1.05rem] leading-none text-ink">{name}</div>
                <div className="mt-1 text-[9px] capitalize text-muted">{status}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-[12px] border border-line bg-surface p-4">
          <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
            <span>Kitchen display</span>
            <span className="text-brand">3 active</span>
          </div>
          <div className="space-y-2">
            {[
              ['Table 4', 'Chicken Momo · Sweet Lassi', '00:48', 'Momo station'],
              ['Table 2', 'Dal Bhat Thali · Sekuwa', '03:12', 'Grill'],
              ['Delivery', 'Buff Momo × 2', '05:20', 'Momo station'],
            ].map(([table, items, age, station]) => (
              <div key={table} className="rounded-[8px] border border-line bg-paper px-3 py-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-ink">{table}</span>
                  <span className="num font-mono text-[9px] text-muted">{age}</span>
                </div>
                <div className="mt-1 text-[10px] text-ink-soft">{items}</div>
                <div className="mt-0.5 font-mono text-[8.5px] text-muted">{station}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }
  if (id === 'retail') {
    return (
      <div className="rounded-[12px] border border-line bg-surface p-4">
        <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
          <span>Reorder suggestions</span>
          <span className="text-warn">3 items low</span>
        </div>
        <div className="space-y-2">
          {[
            ['Milk 1L', 'DRY-001', '7 left', 'reorder at 10', 42],
            ['Eggs (10 pcs)', 'DRY-002', '9 left', 'reorder at 5', 66],
            ['Basmati Rice 5kg', 'GRO-001', '18 left', 'reorder at 6', 88],
          ].map(([name, sku, stock, reorder, pct]) => (
            <div key={name as string} className="rounded-[8px] border border-line bg-paper px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[12px] font-medium text-ink">{name}</div>
                  <div className="font-mono text-[9px] text-muted">{sku} · {reorder}</div>
                </div>
                <span className="num rounded-full bg-warn/10 px-2 py-0.5 font-mono text-[9px] font-medium text-warn">{stock}</span>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-2">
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
      <div className="rounded-[12px] border border-line bg-surface p-4">
        <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
          <span>Expiry radar · next 60 days</span>
          <span className="text-danger">2 urgent</span>
        </div>
        <div className="space-y-2">
          {[
            ['Cough Syrup 100ml', 'Batch CGH-2311', '44 days left', 'warn'],
            ['Vitamin C Chewable', 'Batch VTC-2312', '18 days left', 'danger'],
            ['Ibuprofen 400mg', 'Batch IBU-2312', '82 days left', 'ok'],
          ].map(([name, batch, left, tone]) => (
            <div key={name as string} className="flex items-center justify-between gap-2 rounded-[8px] border border-line bg-paper px-3 py-2.5">
              <div>
                <div className="flex items-center gap-1.5 text-[12px] font-medium text-ink">
                  {name}
                  {String(name).includes('Amox') && <span className="rounded bg-brand-soft px-1 text-[8px] font-semibold text-brand">Rx</span>}
                </div>
                <div className="font-mono text-[9px] text-muted">{batch}</div>
              </div>
              <span className={cn('rounded-full px-2 py-0.5 font-mono text-[9px] font-medium', tone === 'danger' ? 'bg-danger/10 text-danger' : tone === 'warn' ? 'bg-warn/10 text-warn' : 'bg-ok/10 text-ok')}>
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
      <div className="rounded-[12px] border border-line bg-surface p-4">
        <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
          <span>Today’s chairs</span>
          <span>7 appointments</span>
        </div>
        <div className="space-y-2">
          {[
            ['09:30', 'Aashika Tamrakar', 'Bridal Makeup', 'Sneha', 'in chair'],
            ['11:30', 'Rojina Shrestha', 'Haircut · Women', 'Sneha', 'upcoming'],
            ['12:00', 'Sneha Basnet', 'Glow Facial', 'Priya', 'upcoming'],
            ['14:00', 'Pooja Khadka', 'Hair Color', 'Priya', 'upcoming'],
          ].map(([time, client, service, staff, status]) => (
            <div key={`${time}-${client}`} className="flex items-center gap-3 rounded-[8px] border border-line bg-paper px-3 py-2.5">
              <span className="num w-10 shrink-0 font-mono text-[10px] font-medium text-brand">{time}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12px] font-medium text-ink">{client}</div>
                <div className="truncate text-[10px] text-muted">{service} · {staff}</div>
              </div>
              <span className={cn('rounded-full px-2 py-0.5 font-mono text-[8.5px] font-medium', status === 'in chair' ? 'bg-lime text-lime-ink' : 'bg-surface-2 text-muted')}>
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
        <div className="rounded-[12px] border border-line bg-surface p-4">
          <div className="mb-3 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">Renewals this week</div>
          <div className="space-y-2">
            {[
              ['Nisha Adhikari', 'Monthly · expires in 5d', 'expiring'],
              ['Rabina Shrestha', 'Zumba · expires in 3d', 'expiring'],
              ['Roshan Thapa', 'Monthly · expired 9d', 'lapsed'],
            ].map(([name, meta, status]) => (
              <div key={name as string} className="flex items-center justify-between gap-2 rounded-[8px] border border-line bg-paper px-3 py-2.5">
                <div>
                  <div className="text-[12px] font-medium text-ink">{name}</div>
                  <div className="text-[10px] text-muted">{meta}</div>
                </div>
                <span className={cn('rounded-full px-2 py-0.5 font-mono text-[8.5px] font-medium', status === 'lapsed' ? 'bg-danger/10 text-danger' : 'bg-warn/10 text-warn')}>{status}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-[12px] border border-line bg-surface p-4">
          <div className="mb-3 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">Today’s classes</div>
          <div className="space-y-2">
            {[
              ['06:30', 'Morning HIIT', 'Rojina · 12/16'],
              ['07:00', 'Yoga Flow', 'Anisha · 8/12'],
              ['17:30', 'Strength Basics', 'Sandesh · 10/14'],
              ['18:30', 'Zumba Evening', 'Rojina · 15/20'],
            ].map(([time, name, meta]) => (
              <div key={time} className="flex items-center gap-3 rounded-[8px] border border-line bg-paper px-3 py-2.5">
                <span className="num w-10 font-mono text-[10px] font-medium text-brand">{time}</span>
                <div>
                  <div className="text-[12px] font-medium text-ink">{name}</div>
                  <div className="text-[10px] text-muted">{meta}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }
  return (
    <div className="rounded-[12px] border border-line bg-surface p-4">
      <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
        <span>Room board · Lakeside</span>
        <span>8 rooms</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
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
              cell,
              status === 'available' && 'border-ok/25 bg-ok/[0.04]',
              status === 'occupied' && 'border-danger/20 bg-danger/[0.04]',
              status === 'cleaning' && 'border-warn/30 bg-warn/[0.05]',
              status === 'reserved' && 'border-brand/25 bg-brand-soft/60',
            )}
          >
            <div className="font-display text-[1.05rem] leading-none text-ink">{num}</div>
            <div className="mt-1 text-[9px] text-muted">{type}</div>
            <div className="mt-0.5 text-[9px] font-medium capitalize text-ink-soft">{status}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

function IndustrySection({
  lang,
  authed,
  demoBusy,
  onOpen,
}: {
  lang: Lang
  authed: boolean
  demoBusy: VerticalId | null
  onOpen: (id: VerticalId) => void
}) {
  const [active, setActive] = useState<VerticalId>('restaurant')
  const v = VERTICALS[active]
  const Icon = v.icon
  return (
    <section id="industries" className="landing-section scroll-mt-20">
      <div className="marketing-wrap">
        <div className="mb-12 grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div>
            <div className="eyebrow mb-4">{t(lang, 'industries.eyebrow')}</div>
            <h2 className="max-w-[18ch] font-display text-[clamp(2.3rem,4.6vw,3.6rem)] font-normal leading-[1] tracking-[-0.015em] text-ink">
              Tuned to the trade. <span className="italic">Not relabelled.</span>
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-muted lg:pb-2">{t(lang, 'industries.desc')}</p>
        </div>

        <div className="grid gap-7 lg:grid-cols-[280px_1fr] lg:gap-10">
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:flex lg:flex-col lg:gap-0 lg:border-t lg:border-line">
            {VERTICAL_LIST.map((item, i) => {
              const isActive = item.id === active
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActive(item.id)}
                  className={cn(
                    'focus-ring flex items-center gap-3 rounded-[10px] px-3 py-3 text-left transition lg:rounded-none lg:border-b lg:border-line lg:px-0',
                    isActive ? 'bg-surface text-ink lg:bg-transparent' : 'text-muted hover:text-ink',
                  )}
                >
                  <span className={cn('font-mono text-[10px]', isActive ? 'text-brand' : 'text-muted')}>0{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className={cn('block truncate text-[13px] font-medium', isActive && 'text-ink')}>{item.name}</span>
                    <span className="mt-0.5 hidden truncate font-mono text-[9px] uppercase tracking-[0.07em] text-muted lg:block">{item.eyebrow}</span>
                  </span>
                  <span className={cn('size-1.5 shrink-0 rounded-full', isActive ? 'bg-brand' : 'bg-transparent')} />
                </button>
              )
            })}
            <p className="col-span-2 mt-4 hidden text-xs leading-relaxed text-muted sm:col-span-3 lg:block">
              Plus templates for logistics, manufacturing, education, real estate, agriculture and more.
            </p>
          </div>

          <div key={active} className="rise min-w-0 rounded-[16px] border border-line bg-surface p-5 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-[10px] text-white" style={{ background: v.tint }}>
                  <Icon className="size-4.5" />
                </span>
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{v.eyebrow}</div>
                  <h3 className="mt-1 font-display text-[2rem] leading-none text-ink">{v.name}</h3>
                  <p className="mt-2 text-sm text-ink-soft">{v.tagline}</p>
                </div>
              </div>
              <Button onClick={() => onOpen(v.id)} disabled={demoBusy !== null} className="shrink-0">
                {demoBusy === v.id ? <Loader2 className="size-4 animate-spin" /> : null}
                {authed ? 'Use this template' : t(lang, 'industries.open')}
                {demoBusy !== v.id && <ArrowUpRight className="size-4" />}
              </Button>
            </div>

            <p className="mt-4 max-w-2xl text-[13px] leading-relaxed text-muted">{v.description}</p>

            <div className="mt-6 grid gap-0 border-t border-line sm:grid-cols-3">
              {v.highlights.map((h, i) => (
                <div key={h.title} className="border-b border-line py-4 pr-4 sm:border-b-0 sm:border-r sm:pl-4 sm:first:pl-0 sm:last:border-r-0">
                  <div className="font-mono text-[9px] text-brand">0{i + 1}</div>
                  <div className="mt-1.5 text-[13px] font-medium text-ink">{h.title}</div>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-muted">{h.desc}</p>
                </div>
              ))}
            </div>

            <div className="mt-5">
              <div className="mb-2.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">Inside the workspace</div>
              <IndustryPreview id={active} />
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4 font-mono text-[10px] uppercase tracking-[0.07em] text-muted">
              <span>300+ seeded bills</span>
              <span className="text-line-strong">/</span>
              <span>Staff, guests &amp; suppliers</span>
              <span className="text-line-strong">/</span>
              <span>NPR + 13% VAT</span>
              <span className="text-line-strong">/</span>
              <span>Offline sync</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* --------------------------------- Nepal --------------------------------- */

function NepalSection({ lang }: { lang: Lang }) {
  const items = [
    ['01', 'Bikram Sambat + AD', 'Every invoice, report and dashboard shows Nepali dates beside English dates.'],
    ['02', 'VAT 13% & IRD CBMS', 'Tax invoices, VAT registers, input VAT and CBMS sync status built into billing.'],
    ['03', 'FonePay, eSewa, Khalti', 'Dynamic QR for the exact bill amount, wallet settlements and clean reconciliation.'],
    ['04', 'Offline-first POS', 'Take orders and settle bills without internet; queued sales sync idempotently.'],
    ['05', 'Nepali & English', 'Devanagari-ready typography, bilingual shell and Nepali number formatting.'],
    ['06', 'Multi-branch control', 'Branch-level stock, staff, roles and reports with a consolidated owner view.'],
  ]
  return (
    <section className="paper-noise relative overflow-hidden bg-sidebar text-sidebar-ink">
      <div className="marketing-wrap grid gap-12 py-20 sm:py-24 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-lime">Built for Nepal</div>
          <h2 className="mt-5 max-w-[14ch] font-display text-[clamp(2.4rem,4.8vw,3.7rem)] font-normal leading-[0.98] tracking-[-0.015em] text-white">
            {t(lang, 'landing.nepalTitle')}
          </h2>
          <p className="mt-6 max-w-md text-sm leading-relaxed text-sidebar-muted">{t(lang, 'landing.nepalDesc')}</p>
          <div className="mt-9 flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.08em] text-sidebar-muted">
            <span className="size-1.5 rounded-full bg-lime" /> Asia/Kathmandu · NPR · BS 2083
          </div>
        </div>
        <div className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
          {items.map(([n, title, desc]) => (
            <div key={n} className="border-t border-white/15 pt-4">
              <div className="font-mono text-[10px] text-lime/80">{n}</div>
              <h3 className="mt-2 text-[15px] font-medium text-white">{title}</h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-sidebar-muted">{desc}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="marketing-wrap flex flex-wrap items-center justify-between gap-3 py-5 font-mono text-[10px] uppercase tracking-[0.09em] text-sidebar-muted">
          <span>Under the hood: multi-tenant API · httpOnly sessions · role-based access</span>
          <span className="text-sidebar-ink/80">Rate limiting · audit trail · WAL backups</span>
        </div>
      </div>
    </section>
  )
}

/* --------------------------------- Steps --------------------------------- */

function StepsSection({ lang }: { lang: Lang }) {
  const steps = [
    ['01', 'Choose a trade', 'Pick a template or start with a real workspace for your business. Seeded data lets you explore every flow immediately.'],
    ['02', 'Run the counter', 'Bill, settle FonePay QR, print receipts, route kitchen tickets, book rooms or chairs — online or offline.'],
    ['03', 'Keep stock honest', 'Recipes and tracked items deduct on sale. Low-stock alerts and GRNs keep shelves and supplier balances aligned.'],
    ['04', 'Close with clean books', 'Review P&L, record expenses, reconcile udhaaro, then push the VAT return to IRD CBMS.'],
  ]
  return (
    <section className="landing-section border-t border-line">
      <div className="marketing-wrap">
        <div className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <div className="eyebrow mb-4">{t(lang, 'landing.stepsEyebrow')}</div>
            <h2 className="font-display text-[clamp(2.3rem,4.6vw,3.5rem)] font-normal leading-[1] tracking-[-0.015em] text-ink">
              {t(lang, 'landing.stepsTitle')}
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-muted">
            No long implementation project. Start with a template, invite your team and close your first real day in the same week.
          </p>
        </div>
        <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([n, title, desc]) => (
            <div key={n} className="border-t border-line pt-4">
              <div className="font-mono text-[10px] text-brand">{n}</div>
              <h3 className="mt-2 font-display text-[1.4rem] leading-tight text-ink">{title}</h3>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted">{desc}</p>
            </div>
          ))}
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
    tag: null as string | null,
    features: [
      'POS, billing & VAT invoices',
      'Inventory, recipes or batch stock',
      'Udhaaro khata & loyalty',
      'Vertical workflow (tables, KDS, rooms, classes)',
      'Team roles & attendance',
      'Offline queue with auto-sync',
    ],
  },
  {
    name: 'Growth',
    monthly: 1499,
    yearly: 14999,
    wasMonthly: 1999,
    wasYearly: 19999,
    desc: 'For growing teams that want full books in one place.',
    tag: 'Most popular',
    features: [
      'Everything in Starter, plus:',
      'Double-entry journal & P&L',
      'VAT return & purchase input VAT',
      'Supplier ledger & purchase orders',
      'Expense tracking & exports',
      'Audit log & priority email support',
    ],
  },
  {
    name: 'Professional',
    monthly: 1999,
    yearly: 19999,
    wasMonthly: 2499,
    wasYearly: 24999,
    desc: 'For multi-counter businesses that need IRD CBMS sync.',
    tag: null,
    features: [
      'Everything in Growth, plus:',
      'IRD CBMS invoice sync',
      'Multi-branch stock & reports',
      'Custom invoice series & branding',
      'Lower fee payment webhooks',
      'Data export & scheduled reports',
    ],
  },
  {
    name: 'Enterprise',
    monthly: 0,
    yearly: 0,
    wasMonthly: 0,
    wasYearly: 0,
    desc: 'For chains, franchises and custom workflows.',
    tag: null,
    features: [
      'Everything in Professional, plus:',
      'Unlimited branches & custom roles',
      'Dedicated account manager',
      'Custom API access & integrations',
      'Onboarding & staff training',
      'Custom reporting & SLA',
    ],
  },
]

function PricingSection({ lang, onStart, onDemo, demoBusy }: { lang: Lang; onStart: () => void; onDemo: () => void; demoBusy: boolean }) {
  const [yearly, setYearly] = useState(true)
  return (
    <section id="pricing" className="landing-section scroll-mt-20 border-t border-line">
      <div className="marketing-wrap">
        <div className="mb-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <div className="eyebrow mb-4">{t(lang, 'pricing.eyebrow')}</div>
            <h2 className="max-w-[16ch] font-display text-[clamp(2.3rem,4.6vw,3.6rem)] font-normal leading-[1] tracking-[-0.015em] text-ink">
              Honest pricing, <span className="italic">in rupees.</span>
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted">{t(lang, 'pricing.desc')}</p>
          </div>
          <div className="inline-flex items-center gap-1 self-start rounded-[10px] border border-line bg-surface p-1 lg:self-end">
            <button
              type="button"
              onClick={() => setYearly(false)}
              className={cn('focus-ring rounded-lg px-3.5 py-1.5 text-xs font-medium transition', !yearly ? 'bg-brand text-white dark:text-[#06130c]' : 'text-muted hover:text-ink')}
            >
              {t(lang, 'billing.monthly')}
            </button>
            <button
              type="button"
              onClick={() => setYearly(true)}
              className={cn('focus-ring flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium transition', yearly ? 'bg-brand text-white dark:text-[#06130c]' : 'text-muted hover:text-ink')}
            >
              {t(lang, 'billing.yearly')}
              <span className={cn('rounded-full px-1.5 py-0.5 font-mono text-[8.5px]', yearly ? 'bg-lime text-lime-ink' : 'bg-lime/60 text-lime-ink')}>
                {t(lang, 'billing.save')}
              </span>
            </button>
          </div>
        </div>

        <div className="grid overflow-hidden rounded-[16px] border border-line bg-surface lg:grid-cols-4 lg:divide-x lg:divide-line">
          {PLANS.map((plan) => {
            const price = yearly ? plan.yearly : plan.monthly
            const was = yearly ? plan.wasYearly : plan.wasMonthly
            const isCustom = plan.monthly === 0
            return (
              <div key={plan.name} className={cn('relative flex flex-col border-b border-line p-6 last:border-b-0 lg:border-b-0', plan.tag && 'bg-brand-soft/30')}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-[1.5rem] leading-none text-ink">{plan.name}</h3>
                  {plan.tag && <span className="rounded-full bg-lime px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.06em] text-lime-ink">{plan.tag}</span>}
                </div>
                <p className="mt-2 min-h-[3rem] text-xs leading-relaxed text-muted">{plan.desc}</p>

                <div className="mt-5 border-t border-line pt-5">
                  {isCustom ? (
                    <div className="font-display text-[2.6rem] leading-none text-ink">Custom</div>
                  ) : (
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-muted">NPR</span>
                      <span className="num text-[2.1rem] font-semibold leading-none tracking-[-0.04em] text-ink">{price.toLocaleString('en-IN')}</span>
                      <span className="text-xs text-muted">/{yearly ? 'yr' : 'mo'}</span>
                    </div>
                  )}
                  <div className="mt-2 min-h-[1rem] text-[11px] text-muted">
                    {isCustom ? (
                      'Tailored to your group'
                    ) : yearly ? (
                      <>
                        <span className="line-through">NPR {was.toLocaleString('en-IN')}</span> · NPR {Math.round(price / 12).toLocaleString('en-IN')}/mo billed yearly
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
                  variant={plan.tag ? 'primary' : 'secondary'}
                  onClick={isCustom ? onDemo : onStart}
                  disabled={isCustom && demoBusy}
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

/* ---------------------------------- FAQ ---------------------------------- */

const FAQS = [
  {
    q: 'I do not run a restaurant. Does this work for my business?',
    a: 'Yes — that is the point. NepalBiz ships six complete workspaces: restaurant & cafe, retail & grocery, pharmacy & clinic, salon & spa, gym & fitness, and hotel & lodge. Each one changes the catalogue, workflow, dashboard and operations board while sharing the same billing, stock, VAT and accounting engine.',
  },
  {
    q: 'Is the backend real, or is this just a front-end demo?',
    a: 'The backend is real. A Hono API with SQLite (WAL mode) persists organisations, branches, users, stock, invoices, payments, bookings and audit logs server-side. Sessions are httpOnly cookies, passwords are bcrypt-hashed, and every route validates input and enforces tenant scope plus role permissions. In demo mode, payments and CBMS are simulated; production mode switches to webhooks and a configured CBMS endpoint.',
  },
  {
    q: 'Does offline billing genuinely work?',
    a: 'While offline, cash and credit sales are calculated locally, queued in this browser with an idempotency key, and replayed to the API when the connection returns. The server skips duplicates, recomputes totals from its own catalogue and returns the canonical ledger. A cached snapshot lets the workspace reopen while the network is still down.',
  },
  {
    q: 'How are FonePay QR, eSewa and Khalti handled?',
    a: 'Choosing FonePay creates a server-side payment intent with a fixed amount and reference, then shows a dynamic QR. In demo mode the intent settles instantly; in production, simulation is disabled and a signed provider webhook settles it. eSewa, Khalti and card are recorded as counter settlements with audit entries.',
  },
  {
    q: 'Is it ready for Nepal VAT and IRD CBMS?',
    a: 'Every sale computes 13% VAT server-side, keeps an immutable invoice series per fiscal year, feeds the VAT return and tracks input VAT on purchases. CBMS sync can run in demo mode, post to a configured CBMS endpoint, or stay disabled — chosen by environment variables.',
  },
  {
    q: 'Can my team sign in with different roles?',
    a: 'An owner or admin can add team members in Settings with eight roles — owner, admin, manager, cashier, accountant, HR, warehouse and auditor. The API enforces those permissions on every request, and the interface hides sections that are not part of a role.',
  },
  {
    q: 'What happens to my data on the free trial?',
    a: 'Real accounts store data in the server database; paid plans start at NPR 999 per month with two months free on yearly billing, excluding 13% VAT. Demo workspaces are isolated temporary tenants that are cleaned up after 24 hours.',
  },
]

function FaqSection({ lang }: { lang: Lang }) {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section id="faq" className="landing-section scroll-mt-20">
      <div className="marketing-wrap grid gap-10 lg:grid-cols-[0.72fr_1.28fr] lg:gap-16">
        <div>
          <div className="eyebrow mb-4">{t(lang, 'faq.eyebrow')}</div>
          <h2 className="font-display text-[clamp(2.3rem,4.4vw,3.4rem)] font-normal leading-[1] tracking-[-0.015em] text-ink">
            {t(lang, 'faq.title')}
          </h2>
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-muted">
            Still curious? Open a seeded workspace and click around — no signup needed for the demo.
          </p>
          <button
            type="button"
            onClick={() => {
              document.getElementById('industries')?.scrollIntoView({ behavior: 'smooth' })
            }}
            className="focus-ring mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
          >
            Browse the templates <ArrowUpRight className="size-4" />
          </button>
        </div>
        <div className="border-t border-line">
          {FAQS.map((f, i) => {
            const isOpen = open === i
            return (
              <div key={f.q} className="border-b border-line">
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  className="focus-ring flex w-full items-center justify-between gap-5 py-4 text-left"
                >
                  <span className="text-[14px] font-medium text-ink">{f.q}</span>
                  {isOpen ? <Minus className="size-4 shrink-0 text-muted" /> : <Plus className="size-4 shrink-0 text-muted" />}
                </button>
                <div className={cn('grid transition-all duration-200', isOpen ? 'grid-rows-[1fr] pb-5' : 'grid-rows-[0fr]')}>
                  <div className="overflow-hidden">
                    <p className="max-w-2xl pr-6 text-[13px] leading-relaxed text-muted">{f.a}</p>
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

/* ------------------------------- Final CTA + Footer ------------------------------- */

function FinalCta({ lang, authed, onStart, onDemo, demoBusy }: { lang: Lang; authed: boolean; onStart: () => void; onDemo: () => void; demoBusy: boolean }) {
  return (
    <section className="pb-16 sm:pb-20">
      <div className="marketing-wrap">
        <div className="paper-noise relative overflow-hidden rounded-[20px] bg-sidebar px-6 py-12 text-sidebar-ink sm:px-12 sm:py-16">
          <div className="ledger-lines pointer-events-none absolute inset-0 opacity-[0.06]" aria-hidden="true" />
          <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-lime">Ready when you are</div>
              <h2 className="mt-4 max-w-[16ch] font-display text-[clamp(2.4rem,4.8vw,3.8rem)] font-normal leading-[0.98] tracking-[-0.015em] text-white">
                {t(lang, 'cta.title')}
              </h2>
              <p className="mt-5 max-w-lg text-sm leading-relaxed text-sidebar-muted">{t(lang, 'cta.desc')}</p>
            </div>
            <div className="flex shrink-0 flex-col items-stretch gap-2.5 sm:flex-row lg:flex-col lg:items-end">
              <Button size="lg" variant="lime" onClick={onStart} className="h-12 px-6">
                {authed ? 'Open workspace' : t(lang, 'hero.cta1')} <ArrowRight className="size-4" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={onDemo}
                disabled={demoBusy}
                className="h-12 border-white/20 bg-transparent px-6 text-sidebar-ink hover:bg-white/[0.06]"
              >
                {demoBusy ? <Loader2 className="size-4 animate-spin" /> : null}
                {t(lang, 'hero.cta2')}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Footer({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  return (
    <footer className="border-t border-line bg-surface/40">
      <div className="marketing-wrap py-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_0.8fr_0.8fr_0.8fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-muted">
              Unified business operations for Nepal — billing, stock, accounting, VAT, guests, staff and reports in one workspace.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[10px] uppercase tracking-[0.07em] text-muted">
              <span>Kathmandu, Nepal</span>
              <a href="mailto:hello@nepalbiz.os" className="hover:text-ink">hello@nepalbiz.os</a>
              <LangSwitch lang={lang} setLang={setLang} />
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink">Product</div>
            <ul className="mt-4 space-y-2.5 text-[13px] text-muted">
              <li><a href="#platform" className="hover:text-ink">Platform</a></li>
              <li><a href="#industries" className="hover:text-ink">Industry templates</a></li>
              <li><a href="#pricing" className="hover:text-ink">Pricing</a></li>
              <li><a href="#faq" className="hover:text-ink">FAQ</a></li>
            </ul>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink">Trades</div>
            <ul className="mt-4 space-y-2.5 text-[13px] text-muted">
              {VERTICAL_LIST.map((v) => (
                <li key={v.id}>
                  <a href="#industries" className="hover:text-ink">{v.name}</a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink">Account</div>
            <ul className="mt-4 space-y-2.5 text-[13px] text-muted">
              <li><Link to="/signup" className="hover:text-ink">Create account</Link></li>
              <li><Link to="/login" className="hover:text-ink">Sign in</Link></li>
              <li><Link to="/login" className="hover:text-ink">Live demo</Link></li>
              <li><span>Support · 9 AM–8 PM</span></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-line pt-5 font-mono text-[10px] uppercase tracking-[0.06em] text-muted sm:flex-row sm:items-center">
          <span>© {new Date().getFullYear()} NepalBiz OS. All rights reserved.</span>
          <span>Production-ready API · demo data stays in your workspace</span>
        </div>
      </div>
    </footer>
  )
}

/* --------------------------------- Page --------------------------------- */

export default function Landing() {
  const [lang, setLang] = useState<Lang>('en')
  const [scrolled, setScrolled] = useState(false)
  const [demoBusy, setDemoBusy] = useState<VerticalId | 'default' | null>(null)
  const navigate = useNavigate()
  const { authStatus, user, state, isDemo, demoLogin, toast } = useWorkspace()
  const authed = authStatus === 'authenticated' && Boolean(user)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const goStart = () => {
    if (authed) navigate(state ? '/app/dashboard' : '/start')
    else navigate('/signup')
  }

  const goDemo = async (vertical: VerticalId = 'restaurant') => {
    if (demoBusy) return
    if (authed) {
      if (isDemo) navigate(`/start?vertical=${vertical}`)
      else navigate('/app/dashboard')
      return
    }
    setDemoBusy(vertical === 'restaurant' ? 'default' : vertical)
    try {
      await demoLogin(vertical)
      navigate('/app/dashboard')
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setDemoBusy(null)
    }
  }

  const busyDefault = demoBusy === 'default' || demoBusy === 'restaurant'

  return (
    <div className={cn('min-h-screen overflow-x-clip bg-paper text-ink', lang === 'ne' && 'font-np')}>
      <Navbar
        lang={lang}
        setLang={setLang}
        scrolled={scrolled}
        authed={authed}
        stateExists={Boolean(state)}
        onStart={goStart}
        onDemo={() => void goDemo('restaurant')}
        demoBusy={busyDefault}
      />
      <main>
        <Hero lang={lang} authed={authed} demoBusy={busyDefault} onStart={goStart} onDemo={() => void goDemo('restaurant')} />
        <FactStrip />
        <WhySection lang={lang} />
        <PlatformSection lang={lang} />
        <IndustrySection
          lang={lang}
          authed={authed}
          demoBusy={demoBusy === 'default' || demoBusy === 'restaurant' ? null : demoBusy}
          onOpen={(id) => void goDemo(id)}
        />
        <NepalSection lang={lang} />
        <StepsSection lang={lang} />
        <PricingSection lang={lang} onStart={goStart} onDemo={() => void goDemo('restaurant')} demoBusy={busyDefault} />
        <FaqSection lang={lang} />
        <FinalCta lang={lang} authed={authed} onStart={goStart} onDemo={() => void goDemo('restaurant')} demoBusy={busyDefault} />
      </main>
      <Footer lang={lang} setLang={setLang} />
    </div>
  )
}
