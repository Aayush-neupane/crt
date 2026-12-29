import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CloudOff,
  CreditCard,
  Loader2,
  Menu,
  Minus,
  Plus,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import { Logo, LogoMark } from '../components/Logo'
import { errorMessage } from '../lib/api'
import { cn } from '../lib/format'
import { useWorkspace } from '../lib/store'
import type { Lang, VerticalId } from '../lib/types'
import { VERTICALS, VERTICAL_LIST } from '../lib/verticals'

const L = (lang: Lang, en: string, ne: string) => (lang === 'ne' ? ne : en)

/* ---------------------------------- hooks ---------------------------------- */

function useReveal() {
  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('.reveal'))
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      nodes.forEach((n) => n.classList.add('is-visible'))
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            io.unobserve(entry.target)
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    )
    nodes.forEach((n) => io.observe(n))
    return () => io.disconnect()
  }, [])
}

function useCountUp(target: number, duration = 1100) {
  const ref = useRef<HTMLSpanElement | null>(null)
  const [value, setValue] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(target)
      return
    }
    let raf = 0
    let started = false
    const run = () => {
      const t0 = performance.now()
      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / duration)
        const eased = 1 - Math.pow(1 - p, 3)
        setValue(Math.round(target * eased))
        if (p < 1) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !started) {
          started = true
          run()
          io.disconnect()
        }
      },
      { threshold: 0.4 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [target, duration])
  return { ref, value }
}

/* ---------------------------------- nav ---------------------------------- */

function LangSwitch({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  return (
    <div className="inline-flex items-center gap-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em]">
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={cn('focus-ring rounded-md px-1.5 py-1 transition', lang === 'en' ? 'text-ink underline decoration-brand decoration-2 underline-offset-4' : 'text-muted hover:text-ink')}
      >
        EN
      </button>
      <span className="text-muted/40">/</span>
      <button
        type="button"
        onClick={() => setLang('ne')}
        aria-pressed={lang === 'ne'}
        className={cn('focus-ring rounded-md px-1.5 py-1 font-np transition', lang === 'ne' ? 'text-ink underline decoration-brand decoration-2 underline-offset-4' : 'text-muted hover:text-ink')}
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
  onStart,
}: {
  lang: Lang
  setLang: (l: Lang) => void
  scrolled: boolean
  authed: boolean
  onStart: () => void
}) {
  const [open, setOpen] = useState(false)
  const links = [
    { href: '#platform', label: L(lang, 'Platform', 'प्लेटफर्म') },
    { href: '#trades', label: L(lang, 'Trades', 'क्षेत्रहरू') },
    { href: '#pricing', label: L(lang, 'Pricing', 'मूल्य') },
    { href: '#faq', label: L(lang, 'FAQ', 'प्रश्न') },
  ]
  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-all duration-300',
        scrolled ? 'border-b border-line bg-paper/90 backdrop-blur-xl' : 'border-b border-transparent bg-paper/0',
      )}
    >
      <div className="marketing-wrap flex h-[68px] items-center justify-between gap-4">
        <Link to="/" className="focus-ring rounded-lg" aria-label="Khatalaya home">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-8 lg:flex" aria-label="Main">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="focus-ring rounded-lg text-[13px] font-medium text-ink-soft transition hover:text-brand">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-4 lg:flex">
          <LangSwitch lang={lang} setLang={setLang} />
          {authed ? (
            <button
              type="button"
              onClick={onStart}
              className="focus-ring inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-[13px] font-medium text-white transition hover:bg-brand-strong active:scale-[0.99] dark:text-[#0a0c11]"
            >
              {L(lang, 'Open workspace', 'वर्कस्पेस खोल्नुहोस्')}
              <ArrowRight className="size-3.5" />
            </button>
          ) : (
            <>
              <Link to="/login" className="focus-ring rounded-lg text-[13px] font-medium text-ink-soft transition hover:text-ink">
                {L(lang, 'Sign in', 'साइन इन')}
              </Link>
              <button
                type="button"
                onClick={onStart}
                className="focus-ring inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-[13px] font-medium text-white transition hover:bg-brand-strong active:scale-[0.99] dark:text-[#0a0c11]"
              >
                {L(lang, 'Start free', 'निःशुल्क सुरु')}
                <ArrowRight className="size-3.5" />
              </button>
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
            className="focus-ring grid size-10 place-items-center rounded-xl border border-line bg-surface text-ink"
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
                className="border-b border-line/70 py-3.5 font-display text-[1.45rem] text-ink"
              >
                {l.label}
              </a>
            ))}
          </nav>
          <div className="mt-5 flex flex-col gap-2">
            {authed ? (
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  onStart()
                }}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand text-sm font-medium text-white dark:text-[#0a0c11]"
              >
                {L(lang, 'Open workspace', 'वर्कस्पेस खोल्नुहोस्')} <ArrowRight className="size-4" />
              </button>
            ) : (
              <>
                <Link to="/login" onClick={() => setOpen(false)} className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-line bg-surface text-sm font-medium text-ink">
                  {L(lang, 'Sign in', 'साइन इन')}
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    onStart()
                  }}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand text-sm font-medium text-white dark:text-[#0a0c11]"
                >
                  {L(lang, 'Start free', 'निःशुल्क सुरु')} <ArrowRight className="size-4" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  )
}

/* ------------------------------ Interactive bill ------------------------------ */

const DEMO_ITEMS = [
  { id: 'momo', name: 'Chicken Momo', hint: 'Steamed · 10 pcs', price: 220 },
  { id: 'chai', name: 'Masala Chai', hint: 'Hot · cup', price: 70 },
  { id: 'chowmein', name: 'Chicken Chowmein', hint: 'Wok · plate', price: 260 },
  { id: 'coffee', name: 'Himalayan Coffee', hint: 'Fresh brew', price: 180 },
]

function CounterDemo({ lang }: { lang: Lang }) {
  const [cart, setCart] = useState<Record<string, number>>({ momo: 1, chai: 2 })
  const [method, setMethod] = useState<'cash' | 'qr'>('cash')
  const [offline, setOffline] = useState(false)
  const [clock, setClock] = useState('')
  const [pulse, setPulse] = useState(0)

  useEffect(() => {
    const tick = () =>
      setClock(
        new Date().toLocaleTimeString('en-GB', {
          timeZone: 'Asia/Kathmandu',
          hour: '2-digit',
          minute: '2-digit',
        }),
      )
    tick()
    const id = window.setInterval(tick, 15_000)
    return () => window.clearInterval(id)
  }, [])

  const lines = DEMO_ITEMS.filter((i) => (cart[i.id] ?? 0) > 0)
  const subtotal = lines.reduce((s, i) => s + i.price * (cart[i.id] ?? 0), 0)
  const vat = Math.round(subtotal * 0.13)
  const total = subtotal + vat
  const count = Object.values(cart).reduce((a, b) => a + b, 0)

  const add = (id: string) => {
    setCart((c) => ({ ...c, [id]: (c[id] ?? 0) + 1 }))
    setPulse((p) => p + 1)
  }
  const clear = () => setCart({})

  return (
    <div className="relative">
      <div className="pointer-events-none absolute -left-8 -top-8 hidden size-28 rounded-full border border-brand/20 sm:block" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-5 bottom-16 hidden size-14 rounded-full bg-lime drift sm:block" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-x-7 -bottom-3.5 top-7 -rotate-[1.5deg] rounded-2xl border border-line bg-surface-2/70" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-x-3.5 -bottom-1.5 top-3.5 rotate-[0.6deg] rounded-2xl border border-line bg-surface/85" aria-hidden="true" />
      <div className="spotlight relative z-10 overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_34px_80px_-46px_rgba(23,24,28,0.55)]">
        <div className="flex items-center justify-between border-b border-line bg-paper/70 px-4 py-3">
          <div className="flex items-center gap-2">
            <LogoMark className="size-5 rounded-[6px]" />
            <span className="text-xs font-semibold tracking-tight text-ink">Momo Ghar · Lazimpat</span>
          </div>
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
            <span className={cn('size-1.5 rounded-full', offline ? 'bg-warn' : 'bg-ok pulse-dot')} />
            {offline ? L(lang, 'Offline', 'अफलाइन') : L(lang, 'Live', 'लाइभ')} {clock}
          </div>
        </div>

        <div className="grid gap-0 sm:grid-cols-[1.05fr_0.95fr]">
          <div className="border-b border-line p-4 sm:border-b-0 sm:border-r">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{L(lang, 'Tap to add', 'थप्न टच गर्नुहोस्')}</span>
              <button
                type="button"
                onClick={clear}
                disabled={count === 0}
                className="focus-ring rounded-lg px-1.5 py-0.5 text-[10px] font-medium text-muted transition hover:text-danger disabled:opacity-40"
              >
                {L(lang, 'Clear', 'खाली')}
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {DEMO_ITEMS.map((item) => {
                const qty = cart[item.id] ?? 0
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => add(item.id)}
                    className={cn(
                      'focus-ring group relative rounded-xl border p-2.5 text-left transition duration-150 active:scale-[0.97]',
                      qty > 0 ? 'border-brand/60 bg-brand-soft' : 'border-line bg-surface hover:border-brand/40 hover:bg-surface-2',
                    )}
                  >
                    <div className="text-[12px] font-semibold leading-tight text-ink">{item.name}</div>
                    <div className="mt-0.5 text-[9.5px] text-muted">{item.hint}</div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="num text-[11px] font-semibold text-ink-soft">Rs {item.price}</span>
                      <span className={cn('grid size-5 place-items-center rounded-full text-[10px] font-bold transition', qty > 0 ? 'bg-brand text-white dark:text-[#0a0c11]' : 'bg-surface-2 text-brand group-hover:bg-brand group-hover:text-white')}>
                        {qty > 0 ? qty : <Plus className="size-3" />}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
            <div className="mt-3 flex items-center justify-between rounded-xl border border-line bg-paper/60 px-3 py-2">
              <div className="flex items-center gap-2 text-[11px] font-medium text-ink-soft">
                {offline ? <WifiOff className="size-3.5 text-warn" /> : <Wifi className="size-3.5 text-ok" />}
                {L(lang, 'Offline mode', 'अफलाइन मोड')}
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={offline}
                aria-label="Toggle offline mode"
                onClick={() => setOffline((v) => !v)}
                className={cn('relative h-5 w-9 rounded-full transition', offline ? 'bg-warn' : 'bg-line-strong')}
              >
                <span className={cn('absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-all', offline ? 'left-[18px]' : 'left-0.5')} />
              </button>
            </div>
          </div>

          <div className="flex flex-col p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{L(lang, 'Bill', 'बिल')}</span>
              <span className="font-mono text-[10px] text-muted">INV-2082-{String(140 + (count % 9)).padStart(4, '0')}</span>
            </div>
            <div className="mt-3 min-h-[124px] flex-1 space-y-1.5">
              {lines.length === 0 ? (
                <div className="flex h-full min-h-[124px] flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-line text-center">
                  <ReceiptText className="size-4 text-muted" />
                  <span className="text-[11px] text-muted">{L(lang, 'Tap an item to start a bill', 'बिल सुरु गर्न सामान छान्नुहोस्')}</span>
                </div>
              ) : (
                lines.map((item) => (
                  <div key={`${item.id}-${pulse}`} className="ticker-pop flex items-center justify-between gap-2 text-[11.5px]">
                    <span className="min-w-0 truncate text-ink-soft">
                      <span className="num mr-1.5 font-mono text-[10px] text-brand">{cart[item.id]}×</span>
                      {item.name}
                    </span>
                    <span className="num shrink-0 font-medium text-ink">Rs {item.price * (cart[item.id] ?? 0)}</span>
                  </div>
                ))
              )}
            </div>

            <div className="mt-3 space-y-1 border-t border-line pt-3 text-[11px]">
              <div className="flex justify-between text-muted">
                <span>{L(lang, 'Subtotal', 'उप-जोड')}</span>
                <span className="num">Rs {subtotal}</span>
              </div>
              <div className="flex justify-between text-muted">
                <span>{L(lang, 'VAT 13%', 'भ्याट १३%')}</span>
                <span className="num">Rs {vat}</span>
              </div>
              <div className="flex items-baseline justify-between pt-1.5 text-ink">
                <span className="text-xs font-semibold">{L(lang, 'Total', 'जम्मा')}</span>
                <span key={total} className="num ticker-pop font-display text-2xl font-semibold tracking-tight">
                  Rs {total.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'cash' as const, label: L(lang, 'Cash', 'नगद'), icon: CreditCard },
                  { id: 'qr' as const, label: L(lang, 'Fonepay QR', 'फोनपे QR'), icon: Sparkles },
                ]
              ).map((m) => {
                const Icon = m.icon
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMethod(m.id)}
                    className={cn(
                      'focus-ring inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border text-[10.5px] font-medium transition',
                      method === m.id ? 'border-brand bg-brand text-white dark:text-[#0a0c11]' : 'border-line bg-surface text-ink-soft hover:border-line-strong',
                    )}
                  >
                    <Icon className="size-3" /> {m.label}
                  </button>
                )
              })}
            </div>
            <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-paper/80 px-2.5 py-2 text-[10px] leading-snug text-muted">
              {offline ? (
                <>
                  <CloudOff className="size-3.5 shrink-0 text-warn" />
                  {L(lang, 'Saved on this device. Syncs itself when the line returns.', 'यही साधनमा सुरक्षित। लाइन आएपछि आफैँ सिंक हुन्छ।')}
                </>
              ) : (
                <>
                  <ShieldCheck className="size-3.5 shrink-0 text-ok" />
                  {L(lang, 'Bill, stock, VAT and khata update in one transaction.', 'बिल, स्टक, भ्याट र खाता एउटै कारोबारमा अद्यावधिक हुन्छ।')}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ---------------------------------- hero ---------------------------------- */

function Hero({
  lang,
  authed,
  onStart,
  onDemo,
  demoBusy,
}: {
  lang: Lang
  authed: boolean
  onStart: () => void
  onDemo: () => void
  demoBusy: boolean
}) {
  return (
    <section className="relative overflow-hidden pb-10 pt-28 sm:pt-32 lg:pb-14">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.55]"
        style={{
          backgroundImage:
            'linear-gradient(to right, color-mix(in srgb, var(--line) 62%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--line) 45%, transparent) 1px, transparent 1px)',
          backgroundSize: '80px 80px',
          maskImage: 'radial-gradient(ellipse 80% 68% at 48% 38%, black 28%, transparent 76%)',
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-24 top-8 hidden h-[620px] w-[620px] rounded-full opacity-80 lg:block"
        style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--lime) 30%, transparent) 0%, transparent 64%)' }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -left-40 bottom-0 hidden h-[420px] w-[420px] rounded-full opacity-60 lg:block"
        style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--brand) 14%, transparent) 0%, transparent 66%)' }}
        aria-hidden="true"
      />
      <div className="marketing-wrap relative grid items-center gap-12 lg:grid-cols-[1.02fr_0.98fr] lg:gap-10">
        <div className="rise">
          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft">
            <span className="size-1.5 rounded-full bg-rust" />
            {L(lang, 'Business OS built for Nepal', 'नेपालका लागि बनेको बिजनेस ओएस')}
          </div>
          <h1 className="mt-6 max-w-[13ch] pb-2 font-display text-[clamp(3rem,6.2vw,5.4rem)] font-medium leading-[0.98] tracking-[-0.03em] text-ink">
            {L(lang, 'Every hisab,', 'हरेक हिसाब,')}{' '}
            <span className="font-normal italic text-brand">{L(lang, 'under one roof.', 'एउटै छानामुनि।')}</span>
          </h1>
          <p className="mt-6 max-w-[42ch] text-[15px] leading-relaxed text-muted sm:text-base">
            {L(
              lang,
              'Billing, stock, VAT and khata in one place. Fast at the counter, steady when the line drops.',
              'बिलिङ, स्टक, भ्याट र खाता एउटै ठाउँमा। काउन्टरमा छिटो, इन्टरनेट नभए पनि भरपर्दो।',
            )}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStart}
              className="focus-ring inline-flex h-12 items-center gap-2 rounded-xl bg-brand px-6 text-sm font-semibold text-white transition duration-150 hover:bg-brand-strong active:scale-[0.99] dark:text-[#0a0c11]"
            >
              {authed ? L(lang, 'Open workspace', 'वर्कस्पेस खोल्नुहोस्') : L(lang, 'Start free', 'निःशुल्क सुरु')}
              <ArrowRight className="size-4" />
            </button>
            <button
              type="button"
              onClick={onDemo}
              disabled={demoBusy}
              className="focus-ring inline-flex h-12 items-center gap-2 rounded-xl border border-line-strong bg-surface px-6 text-sm font-semibold text-ink transition duration-150 hover:border-ink hover:bg-surface-2 active:scale-[0.99] disabled:opacity-60"
            >
              {demoBusy ? <Loader2 className="size-4 animate-spin" /> : null}
              {L(lang, 'Try live demo', 'लाइभ डेमो')}
            </button>
          </div>
        </div>
        <div className="rise" style={{ '--i': 2 } as CSSProperties}>
          <CounterDemo lang={lang} />
          <div className="mt-3 flex items-center justify-between px-1 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
            <span>{L(lang, 'A real bill, not a picture', 'वास्तविक बिल, तस्बिर होइन')}</span>
            <span className="hidden sm:inline">{L(lang, 'Tap the menu above', 'माथिको मेनु थिच्नुहोस्')}</span>
          </div>
        </div>
      </div>

      <div className="marketing-wrap relative mt-12 sm:mt-16">
        <div className="grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-6 lg:grid-cols-4">
          {[
            {
              title: L(lang, '13% VAT & CBMS', '१३% भ्याट र सीबीएमएस'),
              note: L(lang, 'IRD-ready invoices', 'आईआरडी बिल'),
            },
            {
              title: L(lang, 'Offline POS', 'अफलाइन पीओएस'),
              note: L(lang, 'Sells through dead zones', 'लाइन नभए पनि बिक्री'),
            },
            {
              title: L(lang, 'Bikram Sambat', 'विक्रम सम्वत्'),
              note: L(lang, 'Dates, months, fiscal year', 'मिति, महिना, आर्थिक वर्ष'),
            },
            {
              title: L(lang, 'Six trades', 'छ क्षेत्र'),
              note: L(lang, 'One shared ledger', 'एउटै साझा खाता'),
            },
          ].map((item, i) => (
            <div key={i} className="flex items-start gap-3">
              <span className="mt-[7px] size-1.5 shrink-0 rotate-45 bg-rust" aria-hidden="true" />
              <div>
                <div className="font-display text-[1.18rem] font-medium leading-tight tracking-[-0.01em] text-ink">{item.title}</div>
                <div className="mt-0.5 font-mono text-[9.5px] uppercase tracking-[0.11em] text-muted">{item.note}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* --------------------------------- why ---------------------------------- */

function Why({ lang }: { lang: Lang }) {
  const rules = [
    {
      n: '01',
      en: ['One sale, everywhere at once.', 'Tap once and the bill, stock, VAT, loyalty and ledger all agree. No second entry at closing.'],
      ne: ['एउटै बिक्री, सबैतिर एकैचोटि।', 'एक पटक थिच्नुहोस्, बिल, स्टक, भ्याट, लोयल्टी र खाता सबै मिल्छन्। दोहोरो प्रविष्टि चाहिँदैन।'],
    },
    {
      n: '02',
      en: ['Keeps selling when the line drops.', 'Cash and credit bills keep numbering offline, then reconcile themselves when you reconnect.'],
      ne: ['लाइन गए पनि बिक्री रोकिँदैन।', 'नगद र उधारो बिल अफलाइन पनि नम्बर भई बन्छन्, अनलाइन भएपछि आफैँ मिल्छन्।'],
    },
    {
      n: '03',
      en: ['Speaks Nepal before it speaks software.', '13% VAT, BS dates, NPR grouping, Fonepay QR, CBMS and a fiscal year that starts in Shrawan.'],
      ne: ['नेपालको भाषामा पहिले, सफ्टवेयरको पछि।', '१३% भ्याट, विक्रम सम्वत् मिति, नेपाली अंक, फोनपे QR, सीबीएमएस र साउनदेखि सुरु हुने आर्थिक वर्ष।'],
    },
  ]
  return (
    <section className="landing-section">
      <div className="marketing-wrap grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div className="reveal lg:sticky lg:top-28 lg:self-start">
          <h2 className="max-w-[13ch] font-display text-[clamp(2.3rem,4.4vw,3.7rem)] font-medium leading-[1.02] tracking-[-0.025em] text-ink">
            {L(lang, 'Most shops do not need more software.', 'अधिकांश पसललाई धेरै सफ्टवेयर चाहिँदैन।')}{' '}
            <span className="italic text-brand">{L(lang, 'They need their numbers to agree.', 'चाहिन्छ त हिसाब मिल्ने एक प्रणाली।')}</span>
          </h2>
          <div className="mt-8 h-px w-24 bg-rust" />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted">
            {L(
              lang,
              'A spreadsheet, a separate till, a credit notebook and WhatsApp for orders keep every answer half true. Khatalaya keeps the whole day on one page.',
              'स्प्रेडसिट, छुट्टै टिल, उधारोको कापी र अर्डरका लागि ह्वाट्सएपले हरेक जवाब आधा बनाइदिन्छ। खातालयले दिनभरको काम एउटै पानामा राख्छ।',
            )}
          </p>
        </div>
        <div className="reveal" style={{ '--i': 1 } as CSSProperties}>
          <div className="border-t border-ink/15">
            {rules.map((r) => (
              <div key={r.n} className="grid gap-4 border-b border-line py-7 sm:grid-cols-[56px_1fr] sm:gap-8">
                <span className="num font-mono text-[12px] font-medium tracking-[0.1em] text-rust">{r.n}</span>
                <div>
                  <h3 className="font-display text-[1.55rem] font-medium leading-tight tracking-[-0.015em] text-ink">{L(lang, r.en[0], r.ne[0])}</h3>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">{L(lang, r.en[1], r.ne[1])}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

/* --------------------------------- platform --------------------------------- */

function MiniInvoice() {
  return (
    <div className="rounded-xl border border-line bg-surface p-3 shadow-[0_10px_30px_-20px_rgba(23,24,28,0.4)]">
      <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
        <span>Tax invoice</span>
        <span>2082-0142</span>
      </div>
      <div className="mt-2 space-y-1 text-[10.5px]">
        {[
          ['2 × Chicken Momo', '440'],
          ['1 × Masala Chai', '70'],
        ].map(([a, b]) => (
          <div key={a} className="flex justify-between text-ink-soft">
            <span>{a}</span>
            <span className="num">{b}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between border-t border-line pt-2 text-[11px] font-semibold text-ink">
        <span>Total + 13% VAT</span>
        <span className="num">576.30</span>
      </div>
      <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-ok/10 px-2 py-0.5 text-[9px] font-medium text-ok">
        <Check className="size-2.5" /> CBMS synced
      </div>
    </div>
  )
}

function MiniStock() {
  const rows = [
    { name: 'Chicken mince', left: 18, max: 40, tone: 'bg-brand' },
    { name: 'Momo wrapper', left: 6, max: 40, tone: 'bg-rust' },
    { name: 'Mustard oil', left: 27, max: 40, tone: 'bg-ok' },
  ]
  return (
    <div className="space-y-2.5">
      {rows.map((r) => (
        <div key={r.name}>
          <div className="flex justify-between text-[10.5px] text-ink-soft">
            <span>{r.name}</span>
            <span className="num text-muted">{r.left} left</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div className={cn('h-full rounded-full', r.tone)} style={{ width: `${(r.left / r.max) * 100}%` }} />
          </div>
        </div>
      ))}
      <div className="flex items-center gap-1.5 pt-1 text-[10px] font-medium text-rust">
        <span className="size-1.5 rounded-full bg-rust pulse-dot" /> Reorder momo wrapper before Friday
      </div>
    </div>
  )
}

function MiniKhata() {
  return (
    <div className="rounded-xl border border-line bg-surface p-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[11px] font-semibold text-ink">Sita Gurung</div>
          <div className="text-[9.5px] text-muted">Regular since 2080</div>
        </div>
        <span className="num rounded-md bg-rust/10 px-2 py-0.5 text-[10px] font-semibold text-rust">Rs 1,240 due</span>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[10px] text-muted">
          <span className="num rounded-full bg-lime px-1.5 py-0.5 text-[9px] font-semibold text-lime-ink">340 pts</span>
          <span>Limit Rs 5,000</span>
        </div>
        <span className="rounded-lg bg-brand px-2 py-1 text-[9.5px] font-medium text-white dark:text-[#0a0c11]">Remind</span>
      </div>
    </div>
  )
}

function MiniChart() {
  const bars = [38, 54, 46, 70, 62, 84, 74, 96]
  return (
    <div className="flex h-24 items-end gap-2">
      {bars.map((b, i) => (
        <div key={i} className="flex-1 overflow-hidden rounded-t-md bg-surface-2">
          <div
            className={cn('mt-auto w-full rounded-t-md', i === bars.length - 1 ? 'bg-brand' : 'bg-brand/45')}
            style={{ height: `${b}%`, marginTop: `${100 - b}%` }}
          />
        </div>
      ))}
    </div>
  )
}

function Platform({ lang }: { lang: Lang }) {
  const cells = [
    {
      span: 'lg:col-span-7',
      title: L(lang, 'A counter that keeps up with the rush', 'भीडसँगै दौडने काउन्टर'),
      body: L(lang, 'Keyboard-fast search, barcode support, split payments, held tables and a receipt that prints in seconds.', 'छिटो खोज, बारकोड, स्प्लिट पेमेन्ट, होल्ड टेबल र सेकेन्डमै छापिने रसिद।'),
      visual: <MiniInvoice />,
    },
    {
      span: 'lg:col-span-5',
      title: L(lang, 'Stock that tells the truth', 'सत्य बोल्ने स्टक'),
      body: L(lang, 'Recipes deduct ingredients. Batches track expiry. Low stock asks for a purchase order.', 'रेसिपीले सामान घटाउँछ। ब्याचले म्याद समात्छ। कम स्टकले खरिद अर्डर माग्छ।'),
      visual: <MiniStock />,
    },
    {
      span: 'lg:col-span-4',
      title: L(lang, 'Khata that remembers', 'सम्झने खाता'),
      body: L(lang, 'Udhaaro limits, points, reminders and a customer history that loads in one tap.', 'उधारो सीमा, पोइन्ट, सम्झना र एक टचमा ग्राहक इतिहास।'),
      visual: <MiniKhata />,
    },
    {
      span: 'lg:col-span-4',
      title: L(lang, 'Books that close themselves', 'आफैँ मिल्ने लेखा'),
      body: L(lang, 'Every bill, purchase and expense posts to the ledger, VAT return and P&L as it happens.', 'हरेक बिल, खरिद र खर्च खाता, भ्याट विवरण र नाफामा तुरुन्तै पोस्ट हुन्छ।'),
      visual: <MiniChart />,
    },
    {
      span: 'lg:col-span-4',
      title: L(lang, 'A team that sees only its lane', 'आफ्नो भूमिका देख्ने टोली'),
      body: L(lang, 'Eight roles from cashier to auditor, enforced by the API and reflected in every screen.', 'क्यासियरदेखि अडिटरसम्म आठ भूमिका, एपीआईमै लागू र हरेक स्क्रिनमा झल्किने।'),
      visual: (
        <div className="space-y-1.5">
          {[
            ['Cashier', 'POS, tables, guests', true],
            ['Cashier', 'Settings, team, reports', false],
            ['Auditor', 'Read-only reports and ledger', true],
          ].map(([role, scope, ok], i) => (
            <div key={i} className="flex items-center justify-between rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[10px]">
              <span className="font-medium text-ink">{role}</span>
              <span className="text-muted">{scope}</span>
              <span className={cn('grid size-4 place-items-center rounded-full', ok ? 'bg-ok/15 text-ok' : 'bg-line text-muted')}>
                {ok ? <Check className="size-2.5" /> : <X className="size-2.5" />}
              </span>
            </div>
          ))}
        </div>
      ),
    },
  ]
  return (
    <section id="platform" className="landing-section border-t border-line bg-surface/50">
      <div className="marketing-wrap">
        <div className="reveal max-w-3xl">
          <h2 className="font-display text-[clamp(2.3rem,4.4vw,3.7rem)] font-medium leading-[1.03] tracking-[-0.025em] text-ink">
            {L(lang, 'One ledger, six working surfaces.', 'एउटै खाता, छ कार्यरत सतह।')}
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted">
            {L(
              lang,
              'The till, kitchen, shelf, khata and books read the same database. Nothing is typed twice, so nothing drifts apart.',
              'टिल, भान्सा, ताका, खाता र लेखाले एउटै डेटाबेस पढ्छन्। कुनै कुरा दुई पटक लेखिँदैन, त्यसैले हिसाब बिग्रिँदैन।',
            )}
          </p>
        </div>
        <div className="mt-10 grid gap-4 lg:grid-cols-12">
          {cells.map((cell, i) => (
            <div
              key={i}
              className={cn(
                'reveal spotlight group flex flex-col justify-between gap-6 rounded-2xl border border-line bg-surface p-5 transition duration-200 hover:border-line-strong sm:p-6',
                cell.span,
              )}
              style={{ '--i': i } as CSSProperties}
              onMouseMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`)
                e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`)
              }}
            >
              <div>
                <h3 className="font-display text-[1.5rem] font-medium leading-tight tracking-[-0.015em] text-ink">{cell.title}</h3>
                <p className="mt-2 max-w-md text-[13px] leading-relaxed text-muted">{cell.body}</p>
              </div>
              <div className="relative z-10">{cell.visual}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* --------------------------------- numbers --------------------------------- */

function Numbers({ lang }: { lang: Lang }) {
  const six = useCountUp(6)
  const thirteen = useCountUp(13)
  const eight = useCountUp(8)
  const items = [
    { ref: six.ref, value: six.value, suffix: '', label: L(lang, 'Trades, one engine', 'क्षेत्र, एउटै इन्जिन') },
    { ref: thirteen.ref, value: thirteen.value, suffix: '%', label: L(lang, 'VAT handled natively', 'भ्याट स्वाभाविक रूपमा') },
    { ref: eight.ref, value: eight.value, suffix: '', label: L(lang, 'Team roles enforced', 'टोली भूमिका लागू') },
    { ref: undefined, value: 0, suffix: '', label: L(lang, 'Works with no internet', 'इन्टरनेट बिना पनि चल्ने') },
  ]
  return (
    <section className="border-y border-line bg-paper">
      <div className="marketing-wrap grid grid-cols-2 divide-line lg:grid-cols-4 lg:divide-x">
        {items.map((it, i) => (
          <div key={i} className={cn('reveal px-2 py-8 sm:px-6 lg:py-10', i >= 2 && 'border-t border-line lg:border-t-0', i % 2 === 1 && 'border-l border-line lg:border-l-0')} style={{ '--i': i } as CSSProperties}>
            <div className="flex items-baseline gap-0.5 font-display text-[clamp(2.6rem,5vw,4rem)] font-medium leading-none tracking-[-0.03em] text-ink">
              {i === 3 ? (
                <>
                  <CloudOff className="mr-2 size-7 text-rust" />
                  <span>0</span>
                </>
              ) : (
                <>
                  <span ref={it.ref} className="num">
                    {it.value}
                  </span>
                  <span>{it.suffix}</span>
                </>
              )}
            </div>
            <div className="mt-3 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{it.label}</div>
          </div>
        ))}
      </div>
    </section>
  )
}

/* --------------------------------- trades --------------------------------- */

function Trades({ lang, onOpen, demoBusy }: { lang: Lang; onOpen: (id: VerticalId) => void; demoBusy: VerticalId | null }) {
  const [active, setActive] = useState<VerticalId>('restaurant')
  const meta = VERTICALS[active]
  return (
    <section id="trades" className="landing-section">
      <div className="marketing-wrap">
        <div className="reveal flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <h2 className="max-w-[15ch] font-display text-[clamp(2.3rem,4.4vw,3.7rem)] font-medium leading-[1.03] tracking-[-0.025em] text-ink">
            {L(lang, 'Tuned to the trade, not a template.', 'व्यवसायअनुसार, टेम्प्लेट होइन।')}
          </h2>
          <p className="max-w-sm text-sm leading-relaxed text-muted">
            {L(lang, 'Same ledger underneath. Different counters, boards and books on top. Pick one and try it with real seed data.', 'मुनि एउटै खाता। माथि फरक काउन्टर, बोर्ड र लेखा। एउटा छान्नुहोस् र वास्तविक डाटासँग प्रयोग गर्नुहोस्।')}
          </p>
        </div>

        <div className="reveal mt-10 grid gap-6 lg:grid-cols-[0.82fr_1.18fr]" style={{ '--i': 1 } as CSSProperties}>
          <div className="flex flex-col border-t border-ink/15">
            {VERTICAL_LIST.map((v, i) => {
              const on = v.id === active
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setActive(v.id)}
                  aria-pressed={on}
                  className={cn(
                    'focus-ring group grid grid-cols-[32px_1fr_auto] items-center gap-3 border-b border-line py-4 text-left transition',
                    on ? 'text-ink' : 'text-muted hover:text-ink',
                  )}
                >
                  <span className={cn('num font-mono text-[10px] tracking-[0.1em]', on ? 'text-rust' : 'text-muted/70')}>{String(i + 1).padStart(2, '0')}</span>
                  <span>
                    <span className={cn('block font-display text-[1.5rem] font-medium leading-tight tracking-[-0.015em] transition-transform duration-200', on && 'translate-x-1')}>{v.name}</span>
                    <span className="mt-0.5 block text-[12px] text-muted">{L(lang, v.tagline, v.description)}</span>
                  </span>
                  <ArrowUpRight className={cn('size-4 transition', on ? 'translate-x-0 text-brand' : '-translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-60')} />
                </button>
              )
            })}
          </div>

          <div
            key={active}
            className="ticker-pop relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface"
            style={{ background: `linear-gradient(155deg, color-mix(in srgb, ${meta.tint} 9%, var(--surface)) 0%, var(--surface) 55%)` }}
          >
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                <span className="size-2 rounded-full" style={{ backgroundColor: meta.tint }} />
                {meta.eyebrow}
              </div>
              <span className="font-mono text-[10px] text-muted">0{VERTICAL_LIST.findIndex((v) => v.id === active) + 1} / 06</span>
            </div>
            <div className="grid flex-1 gap-6 p-5 sm:p-7 md:grid-cols-[1.05fr_0.95fr]">
              <div className="flex flex-col">
                <h3 className="font-display text-[clamp(1.9rem,3.2vw,2.6rem)] font-medium leading-[1.05] tracking-[-0.02em] text-ink">{meta.name}</h3>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">{meta.description}</p>
                <div className="mt-5 flex flex-wrap gap-1.5">
                  {meta.highlights.map((h) => (
                    <span key={h.title} className="rounded-full border border-line bg-surface/80 px-2.5 py-1 text-[10.5px] font-medium text-ink-soft">
                      {h.title}
                    </span>
                  ))}
                </div>
                <ul className="mt-6 space-y-2.5">
                  {meta.highlights.map((h) => (
                    <li key={h.title} className="flex gap-2.5 text-[12.5px] leading-relaxed text-ink-soft">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-brand" />
                      <span>
                        <span className="font-semibold text-ink">{h.title}.</span> {h.desc}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-7">
                  <button
                    type="button"
                    onClick={() => onOpen(active)}
                    disabled={demoBusy !== null}
                    className="focus-ring inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-5 text-[13px] font-semibold text-white transition hover:bg-brand-strong active:scale-[0.99] disabled:opacity-60 dark:text-[#0a0c11]"
                  >
                    {demoBusy === active ? <Loader2 className="size-4 animate-spin" /> : null}
                    {L(lang, `Open ${meta.shortName} demo`, `${meta.shortName} डेमो खोल्नुहोस्`)}
                    <ArrowRight className="size-4" />
                  </button>
                </div>
              </div>
              <div className="relative min-h-[240px] rounded-xl border border-line bg-surface/80 p-4">
                <div className="flex items-center justify-between border-b border-line pb-2.5">
                  <span className="text-[11px] font-semibold text-ink">{meta.defaultOrgName}</span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">{meta.defaultBranch}</span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {meta.highlights.map((h, i) => (
                    <div key={h.title} className={cn('rounded-xl border border-line bg-surface p-2.5', i === 0 && 'col-span-2')}>
                      <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">{String(i + 1).padStart(2, '0')}</div>
                      <div className="mt-1 text-[11.5px] font-medium leading-snug text-ink">{h.title}</div>
                      {i === 0 && <div className="mt-2 flex items-center gap-1.5 text-[10px] text-muted"><span className="size-1.5 rounded-full bg-ok pulse-dot" /> {L(lang, 'Live workspace preview', 'लाइभ वर्कस्पेस झलक')}</div>}
                    </div>
                  ))}
                </div>
                <div className="absolute inset-x-4 bottom-4 flex items-center justify-between rounded-lg border border-line bg-paper/80 px-2.5 py-2 font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                  <span>{L(lang, 'Seed data loaded', 'नमूना डाटा तयार')}</span>
                  <span className="text-ok">{L(lang, 'Ready', 'तयार')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* --------------------------------- nepal --------------------------------- */

function Nepal({ lang }: { lang: Lang }) {
  const rows = [
    {
      k: L(lang, 'VAT & CBMS', 'भ्याट र सीबीएमएस'),
      v: L(lang, '13% VAT on every bill, 13% input VAT on purchases, a clean VAT return and one-click CBMS sync in demo or HTTP mode.', 'हरेक बिलमा १३% भ्याट, खरिदमा १३% इनपुट भ्याट, सफा भ्याट विवरण र एक क्लिकमा सीबीएमएस सिंक।'),
    },
    {
      k: L(lang, 'Bikram Sambat', 'विक्रम सम्वत्'),
      v: L(lang, 'Dates shown in BS beside AD, Nepali months and digits in Nepali mode, invoice series keyed to the BS fiscal year.', 'मिति विक्रम सम्वत् र ईस्वीमा, नेपाली मोडमा नेपाली महिना र अंक, बिल नम्बर नेपाली आर्थिक वर्षअनुसार।'),
    },
    {
      k: L(lang, 'Payments', 'भुक्तानी'),
      v: L(lang, 'Cash, Fonepay QR, eSewa, Khalti, card and udhaaro. Split a bill across tenders and settle digitally through payment intents.', 'नगद, फोनपे QR, इसेवा, खल्ती, कार्ड र उधारो। एउटै बिल विभिन्न माध्यममा बाँड्नुहोस् र डिजिटल भुक्तानी इन्टेन्टबाट मिलाउनुहोस्।'),
    },
    {
      k: L(lang, 'Data & roles', 'डाटा र भूमिका'),
      v: L(lang, 'One export for everything, a running audit trail, eight roles with server-enforced permissions and branch-level views.', 'सबै कुराको एक निर्यात, चलिरहने अडिट लग, सर्भरमै लागू आठ भूमिका र शाखागत दृश्य।'),
    },
  ]
  return (
    <section className="landing-section border-t border-line bg-surface/50">
      <div className="marketing-wrap grid gap-10 lg:grid-cols-[0.72fr_1.28fr] lg:gap-16">
        <div className="reveal">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-rust">{L(lang, 'Made for here', 'यहीँका लागि')}</div>
          <h2 className="mt-4 max-w-[11ch] font-display text-[clamp(2.3rem,4.4vw,3.7rem)] font-medium leading-[1.02] tracking-[-0.025em] text-ink">
            {L(lang, 'Built for Nepal’s rules, not retrofitted.', 'नेपालका नियमअनुसार बनेको, पछि जोडिएको होइन।')}
          </h2>
          <div className="mt-6 inline-flex items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5">
            <span className="num font-display text-[1.4rem] font-medium text-ink">2082 BS</span>
            <span className="h-5 w-px bg-line" />
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">Shrawan · Ashadh · NPR</span>
          </div>
        </div>
        <div className="reveal" style={{ '--i': 1 } as CSSProperties}>
          <div className="border-t border-ink/15">
            {rows.map((r) => (
              <div key={r.k} className="grid gap-2 border-b border-line py-5 sm:grid-cols-[180px_1fr] sm:gap-8">
                <div className="font-display text-[1.2rem] font-medium tracking-[-0.01em] text-ink">{r.k}</div>
                <p className="max-w-2xl text-[13px] leading-relaxed text-muted">{r.v}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

/* --------------------------------- steps --------------------------------- */

function Steps({ lang, onStart, authed }: { lang: Lang; onStart: () => void; authed: boolean }) {
  const steps = [
    {
      n: '01',
      t: L(lang, 'Pick your trade', 'क्षेत्र छान्नुहोस्'),
      d: L(lang, 'Choose from six templates. A working workspace loads with realistic bills, stock and guests.', 'छ टेम्प्लेटमध्ये एउटा छान्नुहोस्। वास्तविक बिल, स्टक र ग्राहकसहितको वर्कस्पेस तयार हुन्छ।'),
    },
    {
      n: '02',
      t: L(lang, 'Set your counter', 'काउन्टर मिलाउनुहोस्'),
      d: L(lang, 'Rename the business, add a branch, invite the team and assign roles from owner to cashier.', 'व्यवसायको नाम राख्नुहोस्, शाखा थप्नुहोस्, टोली बोलाउनुहोस् र भूमिका दिनुहोस्।'),
    },
    {
      n: '03',
      t: L(lang, 'Open the books', 'लेखा खोल्नुहोस्'),
      d: L(lang, 'Sell, receive stock, collect udhaaro and watch VAT, P&L and reports stay in step.', 'बेच्नुहोस्, स्टक लिनुहोस्, उधारो उठाउनुहोस् र भ्याट, नाफा र प्रतिवेदन मिलेको हेर्नुहोस्।'),
    },
  ]
  return (
    <section className="landing-section">
      <div className="marketing-wrap">
        <div className="reveal flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end">
          <h2 className="max-w-[16ch] font-display text-[clamp(2.3rem,4.4vw,3.7rem)] font-medium leading-[1.02] tracking-[-0.025em] text-ink">
            {L(lang, 'First bill in about a minute.', 'पहिलो बिल करिब एक मिनेटमै।')}
          </h2>
          <button
            type="button"
            onClick={onStart}
            className="focus-ring inline-flex h-11 items-center gap-2 rounded-xl border border-line-strong bg-surface px-5 text-[13px] font-semibold text-ink transition hover:border-ink active:scale-[0.99]"
          >
            {authed ? L(lang, 'Open workspace', 'वर्कस्पेस खोल्नुहोस्') : L(lang, 'Create workspace', 'वर्कस्पेस बनाउनुहोस्')}
            <ArrowRight className="size-4" />
          </button>
        </div>
        <div className="reveal mt-10 grid gap-0 border-t border-ink/15 md:grid-cols-3" style={{ '--i': 1 } as CSSProperties}>
          {steps.map((s, i) => (
            <div key={s.n} className={cn('py-7 md:px-7', i === 0 && 'md:pl-0', i > 0 && 'border-t border-line md:border-l md:border-t-0', i === 2 && 'md:pr-0')}>
              <div className="num font-display text-[clamp(3rem,5vw,4.5rem)] font-normal leading-none tracking-[-0.04em] text-line-strong">{s.n}</div>
              <h3 className="mt-5 font-display text-[1.6rem] font-medium tracking-[-0.015em] text-ink">{s.t}</h3>
              <p className="mt-2 max-w-xs text-[13px] leading-relaxed text-muted">{s.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* --------------------------------- pricing --------------------------------- */

const PLANS = [
  {
    id: 'starter',
    name: 'Starter',
    monthly: 1499,
    desc: { en: 'For a single counter finding its feet.', ne: 'भर्खर सुरु गरेको एउटै काउन्टरका लागि।' },
    features: {
      en: ['POS & billing', 'Up to 500 items', 'Stock & low-stock alerts', 'VAT invoices & CBMS sync', 'Khata & customer history', '2 team members'],
      ne: ['पीओएस र बिलिङ', '५०० सम्म सामान', 'स्टक र कम-स्टक सूचना', 'भ्याट बिल र सीबीएमएस सिंक', 'खाता र ग्राहक इतिहास', '२ टोली सदस्य'],
    },
  },
  {
    id: 'growth',
    name: 'Growth',
    monthly: 2999,
    desc: { en: 'For busy shops and kitchens with a team.', ne: 'टोलीसहितका व्यस्त पसल र भान्साका लागि।' },
    featured: true,
    features: {
      en: ['Everything in Starter', '2 branches', 'Recipes, batches & expiry', 'Split payments & holds', 'Full accounting, P&L & VAT return', '8 team members & roles', 'Online store & delivery notes'],
      ne: ['स्टार्टरका सबै', '२ शाखा', 'रेसिपी, ब्याच र म्याद', 'स्प्लिट पेमेन्ट र होल्ड', 'पूर्ण लेखा, नाफा र भ्याट विवरण', '८ टोली सदस्य र भूमिका', 'अनलाइन स्टोर र डेलिभरी नोट'],
    },
  },
  {
    id: 'pro',
    name: 'Pro',
    monthly: 5999,
    desc: { en: 'For multi-branch groups and chains.', ne: 'बहु-शाखा समूह र चेनका लागि।' },
    features: {
      en: ['Everything in Growth', 'Unlimited branches & staff', 'Advanced reports & exports', 'Audit log & export', 'Priority onboarding', 'Phone support in Nepali'],
      ne: ['ग्रोथका सबै', 'असीमित शाखा र कर्मचारी', 'उन्नत प्रतिवेदन र निर्यात', 'अडिट लग र निर्यात', 'प्राथमिकता सेटअप सहयोग', 'नेपालीमा फोन सहयोग'],
    },
  },
]

function Pricing({ lang, onStart, authed }: { lang: Lang; onStart: () => void; authed: boolean }) {
  const [yearly, setYearly] = useState(false)
  return (
    <section id="pricing" className="landing-section border-t border-line bg-surface/50">
      <div className="marketing-wrap">
        <div className="reveal flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <h2 className="max-w-[14ch] font-display text-[clamp(2.3rem,4.4vw,3.7rem)] font-medium leading-[1.02] tracking-[-0.025em] text-ink">
              {L(lang, 'Honest pricing, in rupees.', 'इमानदार मूल्य, रुपैयाँमा।')}
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
              {L(lang, 'Start with a 7-day trial. No card, no lock-in. Prices exclude 13% VAT.', '७ दिनको निःशुल्क परीक्षणबाट सुरु गर्नुहोस्। कार्ड चाहिँदैन, बन्धन छैन। मूल्यमा १३% भ्याट अतिरिक्त।')}
            </p>
          </div>
          <div className="inline-flex items-center rounded-xl border border-line bg-surface p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setYearly(false)}
              aria-pressed={!yearly}
              className={cn('focus-ring rounded-lg px-3 py-1.5 transition', !yearly ? 'bg-ink text-paper' : 'text-muted hover:text-ink')}
            >
              {L(lang, 'Monthly', 'मासिक')}
            </button>
            <button
              type="button"
              onClick={() => setYearly(true)}
              aria-pressed={yearly}
              className={cn('focus-ring inline-flex items-center gap-2 rounded-lg px-3 py-1.5 transition', yearly ? 'bg-ink text-paper' : 'text-muted hover:text-ink')}
            >
              {L(lang, 'Yearly', 'वार्षिक')}
              <span className="rounded-full bg-lime px-1.5 py-0.5 text-[9px] font-semibold text-lime-ink">{L(lang, '2 months free', '२ महिना छुट')}</span>
            </button>
          </div>
        </div>
        <div className="mt-10 grid items-stretch gap-4 lg:grid-cols-3">
          {PLANS.map((p, i) => {
            const price = yearly ? p.monthly * 10 : p.monthly
            return (
              <div
                key={p.id}
                className={cn(
                  'reveal relative flex flex-col rounded-2xl border p-6 transition duration-200 sm:p-7',
                  p.featured
                    ? 'border-brand bg-ink text-paper shadow-[0_30px_70px_-40px_rgba(30,58,138,0.65)] lg:-translate-y-2'
                    : 'border-line bg-surface text-ink hover:border-line-strong',
                )}
                style={{
                  '--i': i,
                  ...(p.featured ? { backgroundImage: 'radial-gradient(360px 220px at 88% 0%, rgba(241,181,63,0.22), transparent 68%)' } : {}),
                } as CSSProperties}
              >
                {p.featured && (
                  <span className="absolute right-6 top-6 rounded-full bg-lime px-2.5 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-lime-ink">
                    {L(lang, 'Most chosen', 'सबैभन्दा लोकप्रिय')}
                  </span>
                )}
                <div className={cn('font-display text-[1.8rem] font-medium tracking-[-0.02em]', p.featured ? 'text-paper' : 'text-ink')}>{p.name}</div>
                <p className={cn('mt-1 max-w-[26ch] text-[12px] leading-relaxed', p.featured ? 'text-paper/65' : 'text-muted')}>{L(lang, p.desc.en, p.desc.ne)}</p>
                <div className="mt-6 flex items-baseline gap-1.5">
                  <span className={cn('font-mono text-[11px] uppercase tracking-[0.08em]', p.featured ? 'text-paper/60' : 'text-muted')}>NPR</span>
                  <span className="num font-display text-[2.7rem] font-medium leading-none tracking-[-0.03em]">{price.toLocaleString('en-IN')}</span>
                  <span className={cn('text-[12px]', p.featured ? 'text-paper/60' : 'text-muted')}>/{yearly ? L(lang, 'year', 'वर्ष') : L(lang, 'month', 'महिना')}</span>
                </div>
                <div className={cn('mt-6 h-px w-full', p.featured ? 'bg-white/15' : 'bg-line')} />
                <ul className="mt-5 flex-1 space-y-2.5">
                  {L(lang, p.features.en.join('|'), p.features.ne.join('|'))
                    .split('|')
                    .map((f) => (
                      <li key={f} className="flex items-start gap-2.5 text-[13px] leading-snug">
                        <Check className={cn('mt-0.5 size-3.5 shrink-0', p.featured ? 'text-lime' : 'text-brand')} />
                        <span className={p.featured ? 'text-paper/85' : 'text-ink-soft'}>{f}</span>
                      </li>
                    ))}
                </ul>
                <button
                  type="button"
                  onClick={onStart}
                  className={cn(
                    'focus-ring mt-7 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-[13px] font-semibold transition active:scale-[0.99]',
                    p.featured
                      ? 'bg-lime text-lime-ink hover:brightness-95'
                      : 'border border-line-strong bg-surface text-ink hover:border-ink',
                  )}
                >
                  {authed ? L(lang, 'Open workspace', 'वर्कस्पेस खोल्नुहोस्') : L(lang, 'Start free', 'निःशुल्क सुरु')}
                  <ArrowRight className="size-4" />
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* --------------------------------- faq --------------------------------- */

function Faq({ lang }: { lang: Lang }) {
  const [open, setOpen] = useState<number | null>(0)
  const faqs = [
    {
      q: L(lang, 'Is this a real backend or a front-end demo?', 'यो वास्तविक ब्याकएन्ड हो कि फ्रन्टएन्ड डेमो?'),
      a: L(lang, 'Real. A Hono API with SQLite stores organisations, branches, users, stock, invoices, payments and audit logs on the server. Sessions are httpOnly cookies, passwords are bcrypt hashed, and every query is scoped to your workspace and role.', 'वास्तविक। होनो एपीआई र स्क्वालाइटले संस्था, शाखा, प्रयोगकर्ता, स्टक, बिल, भुक्तानी र अडिट लग सर्भरमा राख्छ। सत्र httpOnly कुकीमा, पासवर्ड bcrypt मा ह्यास, र हरेक क्वेरी तपाईंको वर्कस्पेस र भूमिकामा सीमित।'),
    },
    {
      q: L(lang, 'What happens when the internet goes out?', 'इन्टरनेट गए के हुन्छ?'),
      a: L(lang, 'Switch to offline mode or let the browser detect it. Cash and credit sales calculate locally, get invoice numbers and queue in the browser with an idempotency key. When you reconnect they replay in order and duplicate-proof.', 'अफलाइन मोड अन गर्नुहोस् वा ब्राउजरले आफैँ पत्ता लगाउँछ। नगद र उधारो बिक्री स्थानीय रूपमा हिसाब भई बिल नम्बर पाउँछ र ब्राउजरमा पङ्क्तिबद्ध हुन्छ। अनलाइन भएपछि क्रमैसँग सिंक हुन्छ, दोहोरो हुँदैन।'),
    },
    {
      q: L(lang, 'Does it handle VAT and IRD CBMS?', 'भ्याट र आईआरडी सीबीएमएस सम्हाल्छ?'),
      a: L(lang, 'Every bill computes 13% VAT server-side, uses a fiscal-year invoice series and feeds the VAT return. CBMS sync runs in demo mode, posts to a configured HTTP endpoint with your credentials, or stays disabled by environment setting.', 'हरेक बिलमा सर्भरमै १३% भ्याट हिसाब हुन्छ, आर्थिक वर्षअनुसार बिल नम्बर बन्छ र भ्याट विवरणमा जान्छ। सीबीएमएस सिंक डेमो मोडमा, तपाईंको प्रमाणपत्रसहित HTTP एन्डपोइन्टमा, वा बन्द गर्न सकिन्छ।'),
    },
    {
      q: L(lang, 'How do digital payments work?', 'डिजिटल भुक्तानी कसरी काम गर्छ?'),
      a: L(lang, 'FonePay creates a server payment intent with a fixed amount and reference, then shows a dynamic QR. Demo mode settles it instantly. Production closes the bill only when a signed provider webhook confirms the exact amount. eSewa, Khalti and card can be recorded at the counter or split with cash.', 'फोनपेले निश्चित रकम र सन्दर्भसहित सर्भर भुक्तानी इन्टेन्ट बनाई डायनामिक QR देखाउँछ। डेमोमा तुरुन्तै मिल्छ। उत्पादनमा हस्ताक्षरित वेबहुकले सही रकम पुष्टि गरेपछि मात्र बिल बन्द हुन्छ। इसेवा, खल्ती र कार्ड काउन्टरमा वा नगदसँग स्प्लिट गरी राख्न सकिन्छ।'),
    },
    {
      q: L(lang, 'Can I move or export my data?', 'डाटा सार्न वा निर्यात गर्न सकिन्छ?'),
      a: L(lang, 'Yes. Owners and accountants can download the full workspace as JSON, reports as CSV, and print any receipt. The SQLite database is one file you can back up with one command.', 'हुन्छ। मालिक र लेखापालले पूरै वर्कस्पेस JSON मा, प्रतिवेदन CSV मा निकाल्न र कुनै पनि रसिद प्रिन्ट गर्न सक्छन्। स्क्वालाइट डाटाबेस एउटै फाइल हो, एक आदेशमा ब्याकअप लिन सकिन्छ।'),
    },
    {
      q: L(lang, 'Who can see which parts of the app?', 'कसले कुन भाग देख्न पाउँछ?'),
      a: L(lang, 'Eight roles: owner, admin, manager, cashier, accountant, HR, warehouse and auditor. Permissions are checked by the API, not just hidden in the interface, and the last owner cannot be removed.', 'आठ भूमिका: मालिक, प्रशासक, प्रबन्धक, क्यासियर, लेखापाल, एचआर, गोदाम र अडिटर। अनुमति इन्टरफेसमा मात्र लुकाइँदैन, एपीआईले जाँच्छ, र अन्तिम मालिक हटाउन मिल्दैन।'),
    },
  ]
  return (
    <section id="faq" className="landing-section">
      <div className="marketing-wrap grid gap-10 lg:grid-cols-[0.7fr_1.3fr] lg:gap-16">
        <div className="reveal">
          <h2 className="max-w-[10ch] font-display text-[clamp(2.3rem,4.4vw,3.7rem)] font-medium leading-[1.02] tracking-[-0.025em] text-ink">
            {L(lang, 'Questions, answered plainly.', 'प्रश्नहरू, सरल उत्तर।')}
          </h2>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
            {L(lang, 'Still unsure? Open a demo workspace and tap around. No sign-up needed.', 'अझै अलमल भयो? डेमो वर्कस्पेस खोलेर हेर्नुहोस्। साइनअप चाहिँदैन।')}
          </p>
        </div>
        <div className="reveal border-t border-ink/15" style={{ '--i': 1 } as CSSProperties}>
          {faqs.map((f, i) => {
            const isOpen = open === i
            return (
              <div key={f.q} className="border-b border-line">
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  className="focus-ring flex w-full items-center justify-between gap-5 py-4.5 text-left"
                >
                  <span className="text-[14px] font-medium text-ink">{f.q}</span>
                  {isOpen ? <Minus className="size-4 shrink-0 text-brand" /> : <Plus className="size-4 shrink-0 text-muted" />}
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

/* --------------------------------- final cta + footer --------------------------------- */

function FinalCta({ lang, authed, onStart, onDemo, demoBusy }: { lang: Lang; authed: boolean; onStart: () => void; onDemo: () => void; demoBusy: boolean }) {
  return (
    <section className="pb-16 pt-4 sm:pb-24">
      <div className="marketing-wrap">
        <div className="reveal relative overflow-hidden rounded-2xl border border-brand bg-ink px-6 py-12 text-paper shadow-[0_40px_90px_-52px_rgba(23,24,28,0.7)] sm:px-12 sm:py-16">
          <div className="ledger-lines pointer-events-none absolute inset-0 opacity-[0.08]" aria-hidden="true" />
          <div
            className="pointer-events-none absolute inset-0"
            style={{ background: 'radial-gradient(520px 300px at 88% 6%, color-mix(in srgb, var(--lime) 24%, transparent), transparent 70%)' }}
            aria-hidden="true"
          />
          <LogoMark tone="light" className="pointer-events-none absolute -bottom-10 -right-8 size-56 opacity-[0.08]" />
          <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <h2 className="max-w-[16ch] font-display text-[clamp(2.4rem,4.8vw,3.9rem)] font-medium leading-[1.02] tracking-[-0.025em] text-paper">
                {L(lang, 'Ready when you are.', 'तपाईं तयार हुनुहुन्छ भने हामी पनि।')}
              </h2>
              <p className="mt-4 max-w-lg text-sm leading-relaxed text-paper/65">
                {L(lang, 'Pick a trade, open a seeded workspace and ring up your first bill. No card, no setup call.', 'क्षेत्र छान्नुहोस्, नमूना वर्कस्पेस खोल्नुहोस् र पहिलो बिल काट्नुहोस्। कार्ड चाहिँदैन, फोन चाहिँदैन।')}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-stretch gap-2.5 sm:flex-row lg:flex-col lg:items-end">
              <button
                type="button"
                onClick={onStart}
                className="focus-ring inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-lime px-6 text-sm font-semibold text-lime-ink transition hover:brightness-95 active:scale-[0.99]"
              >
                {authed ? L(lang, 'Open workspace', 'वर्कस्पेस खोल्नुहोस्') : L(lang, 'Start free', 'निःशुल्क सुरु')}
                <ArrowRight className="size-4" />
              </button>
              <button
                type="button"
                onClick={onDemo}
                disabled={demoBusy}
                className="focus-ring inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/20 bg-transparent px-6 text-sm font-semibold text-paper transition hover:bg-white/[0.06] disabled:opacity-60"
              >
                {demoBusy ? <Loader2 className="size-4 animate-spin" /> : null}
                {L(lang, 'Try live demo', 'लाइभ डेमो')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Footer({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  const cols = [
    {
      title: L(lang, 'Platform', 'प्लेटफर्म'),
      links: [
        { label: L(lang, 'Features', 'सुविधा'), href: '#platform' },
        { label: L(lang, 'Trades', 'क्षेत्रहरू'), href: '#trades' },
        { label: L(lang, 'Pricing', 'मूल्य'), href: '#pricing' },
        { label: L(lang, 'FAQ', 'प्रश्न'), href: '#faq' },
      ],
    },
    {
      title: L(lang, 'Workspaces', 'वर्कस्पेस'),
      links: [
        { label: L(lang, 'Sign in', 'साइन इन'), href: '/login' },
        { label: L(lang, 'Create account', 'खाता खोल्नुहोस्'), href: '/signup' },
        { label: L(lang, 'Admin console', 'एडमिन कन्सोल'), href: '/admin' },
      ],
    },
  ]
  return (
    <footer className="border-t border-line">
      <div className="marketing-wrap py-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_0.8fr_0.8fr_0.8fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-muted">
              {L(
                lang,
                'The business OS for Nepali shops, kitchens, clinics, salons, gyms and lodges. One ledger, six trades, every hisab under one roof.',
                'नेपाली पसल, भान्सा, क्लिनिक, सैलुन, जिम र लजका लागि बिजनेस ओएस। एउटै खाता, छ क्षेत्र, हरेक हिसाब एउटै छानामुनि।',
              )}
            </p>
            <div className="mt-5">
              <LangSwitch lang={lang} setLang={setLang} />
            </div>
          </div>
          {cols.map((col) => (
            <div key={col.title}>
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">{col.title}</div>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.href.startsWith('#') ? (
                      <a href={l.href} className="text-[13px] text-ink-soft transition hover:text-brand">
                        {l.label}
                      </a>
                    ) : (
                      <Link to={l.href} className="text-[13px] text-ink-soft transition hover:text-brand">
                        {l.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">{L(lang, 'Say hello', 'सम्पर्क')}</div>
            <a href="mailto:hello@khatalaya.app" className="mt-4 block text-[13px] text-ink-soft transition hover:text-brand">
              hello@khatalaya.app
            </a>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">
              Kathmandu, Nepal
              <br />
              {L(lang, 'Sun to Fri · 10:00 to 18:00 NPT', 'आइतबारदेखि शुक्रबार · १०:०० देखि १८:००')}
            </p>
          </div>
        </div>
        <div className="mt-10 flex flex-col justify-between gap-3 border-t border-line pt-6 font-mono text-[10px] uppercase tracking-[0.1em] text-muted sm:flex-row">
          <span>© {new Date().getFullYear()} Khatalaya · {L(lang, 'All rights reserved', 'सर्वाधिकार सुरक्षित')}</span>
          <span>{L(lang, 'Built in Nepal · NPR · 13% VAT · Asia/Kathmandu', 'नेपालमा निर्मित · NPR · १३% भ्याट · एसिया/काठमाडौं')}</span>
        </div>
      </div>
    </footer>
  )
}

/* ---------------------------------- page ---------------------------------- */

export default function Landing() {
  const navigate = useNavigate()
  const { authStatus, user, state, isDemo, demoLogin, toast } = useWorkspace()
  const [lang, setLang] = useState<Lang>('en')
  const [scrolled, setScrolled] = useState(false)
  const [demoBusy, setDemoBusy] = useState<VerticalId | null>(null)

  const authed = authStatus === 'authenticated' && Boolean(user)
  useReveal()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const goStart = useCallback(() => {
    if (authed) navigate(state ? '/app/dashboard' : '/start')
    else navigate('/signup')
  }, [authed, navigate, state])

  const goDemo = useCallback(
    async (vertical?: VerticalId) => {
      if (authed) {
        if (isDemo) navigate(`/start?vertical=${vertical ?? state?.verticalId ?? 'restaurant'}`)
        else navigate('/app/dashboard')
        return
      }
      setDemoBusy(vertical ?? ('restaurant' as VerticalId))
      try {
        await demoLogin(vertical)
        navigate('/app/dashboard')
      } catch (err) {
        toast(errorMessage(err), 'error')
      } finally {
        setDemoBusy(null)
      }
    },
    [authed, demoLogin, isDemo, navigate, state?.verticalId, toast],
  )

  const year = useMemo(() => new Date().getFullYear(), [])

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-paper text-ink">
      <Navbar lang={lang} setLang={setLang} scrolled={scrolled} authed={authed} onStart={goStart} />
      <main>
        <Hero lang={lang} authed={authed} onStart={goStart} onDemo={() => void goDemo()} demoBusy={demoBusy !== null} />
        <Why lang={lang} />
        <Platform lang={lang} />
        <Numbers lang={lang} />
        <Trades lang={lang} onOpen={(id) => void goDemo(id)} demoBusy={demoBusy} />
        <Nepal lang={lang} />
        <Steps lang={lang} onStart={goStart} authed={authed} />
        <Pricing lang={lang} onStart={goStart} authed={authed} />
        <Faq lang={lang} />
        <FinalCta lang={lang} authed={authed} onStart={goStart} onDemo={() => void goDemo()} demoBusy={demoBusy !== null} />
      </main>
      <Footer lang={lang} setLang={setLang} />
      <span className="sr-only">© {year} Khatalaya</span>
    </div>
  )
}
