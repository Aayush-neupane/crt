import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react'
import { Logo } from '../components/Logo'
import { Button, Field, Input } from '../components/ui'
import { cn } from '../lib/format'
import { useWorkspace } from '../lib/store'
import type { VerticalId } from '../lib/types'
import { VERTICAL_LIST, VERTICALS } from '../lib/verticals'

function isVerticalId(value: string | null): value is VerticalId {
  return Boolean(value && value in VERTICALS)
}

export default function Onboarding() {
  const location = useLocation()
  const navigate = useNavigate()
  const { state, startWorkspace } = useWorkspace()
  const param = new URLSearchParams(location.search).get('vertical')
  const initial: VerticalId = isVerticalId(param) ? param : 'restaurant'
  const [selected, setSelected] = useState<VerticalId>(initial)
  const [orgName, setOrgName] = useState(VERTICALS[initial].defaultOrgName)
  const [branchName, setBranchName] = useState(VERTICALS[initial].defaultBranch)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (!touched) {
      setOrgName(VERTICALS[selected].defaultOrgName)
      setBranchName(VERTICALS[selected].defaultBranch)
    }
  }, [selected, touched])

  const v = VERTICALS[selected]

  const launch = () => {
    startWorkspace(selected, orgName, branchName)
    navigate('/app/dashboard')
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-paper text-ink">
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        <div className="grid-paper absolute inset-x-0 top-0 h-[420px] opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="absolute -right-32 -top-24 size-[420px] rounded-full bg-lime/25 blur-[110px]" />
        <div className="absolute -left-32 top-40 size-[380px] rounded-full bg-brand/10 blur-[110px]" />
      </div>

      <header className="border-b border-line/70">
        <div className="marketing-wrap flex h-[72px] items-center justify-between">
          <Link to="/" className="focus-ring rounded-lg" aria-label="NepalBiz OS home">
            <Logo />
          </Link>
          <Link to="/" className="focus-ring inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-muted transition hover:text-ink">
            <ArrowLeft className="size-4" /> Back to website
          </Link>
        </div>
      </header>

      <main className="marketing-wrap max-w-[1160px] pb-16 pt-10 sm:pt-12">
        <div className="max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-brand/15 bg-surface/80 px-3 py-1 text-xs font-medium text-brand">
            <Sparkles className="size-3.5" /> Demo workspace setup
          </div>
          <h1 className="font-display text-[2.1rem] font-semibold leading-[1.06] tracking-[-0.035em] text-ink sm:text-[2.65rem]">
            Choose your business template.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
            We will seed a realistic workspace with catalogue, staff, customers and a month of transactions. Pick a vertical to see how the same engine fits your trade — you can switch or reset any time.
          </p>
        </div>

        {state && (
          <div className="mt-7 flex flex-col items-start justify-between gap-3 rounded-2xl border border-brand/20 bg-brand-soft/70 px-4 py-3.5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4.5 shrink-0 text-brand" />
              <div className="text-sm">
                <span className="font-semibold text-ink">You already have a workspace:</span>{' '}
                <span className="text-ink-soft">
                  {state.org.name} · {VERTICALS[state.verticalId].name}
                </span>
                <div className="mt-0.5 text-xs text-muted">Launching another template replaces the current demo workspace in this browser.</div>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={() => navigate('/app/dashboard')}>
              Resume workspace
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
        )}

        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {VERTICAL_LIST.map((item) => {
            const active = item.id === selected
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item.id)}
                aria-pressed={active}
                className={cn(
                  'focus-ring group relative flex flex-col rounded-2xl border p-4 text-left transition sm:p-5',
                  active
                    ? 'border-brand/50 bg-surface shadow-[0_22px_45px_-34px_rgba(15,42,28,0.6)] ring-2 ring-brand/15'
                    : 'border-line bg-surface/60 hover:border-line-strong hover:bg-surface',
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="grid size-11 place-items-center rounded-2xl text-white" style={{ background: item.tint }}>
                    <Icon className="size-5" />
                  </span>
                  <span
                    className={cn(
                      'mt-0.5 grid size-5 place-items-center rounded-full border transition',
                      active ? 'border-brand bg-brand text-white dark:text-[#06160d]' : 'border-line-strong text-transparent',
                    )}
                  >
                    <Check className="size-3" />
                  </span>
                </div>
                <div className="mt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">{item.eyebrow}</div>
                <div className="mt-1 font-display text-lg font-semibold tracking-[-0.02em] text-ink">{item.name}</div>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{item.tagline}</p>
                <ul className="mt-3 space-y-1 border-t border-line pt-3">
                  {item.highlights.map((h) => (
                    <li key={h.title} className="flex items-center gap-1.5 text-[11px] text-ink-soft">
                      <span className="size-1 shrink-0 rounded-full" style={{ background: item.tint }} />
                      {h.title}
                    </li>
                  ))}
                </ul>
              </button>
            )
          })}
        </div>

        <div className="mt-8 grid gap-6 rounded-[26px] border border-line bg-surface p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <div className="mb-4 flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl text-white" style={{ background: v.tint }}>
                <v.icon className="size-4.5" />
              </span>
              <div>
                <div className="text-sm font-semibold text-ink">{v.name} workspace</div>
                <div className="text-xs text-muted">You can rename the business and first branch now, or edit later in Settings.</div>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Business name">
                <Input
                  value={orgName}
                  onChange={(e) => {
                    setTouched(true)
                    setOrgName(e.target.value)
                  }}
                  placeholder={v.defaultOrgName}
                  maxLength={60}
                />
              </Field>
              <Field label="First branch">
                <Input
                  value={branchName}
                  onChange={(e) => {
                    setTouched(true)
                    setBranchName(e.target.value)
                  }}
                  placeholder={v.defaultBranch}
                  maxLength={60}
                />
              </Field>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
              <span className="flex items-center gap-1.5"><Check className="size-3.5 text-brand" /> VAT 13% + NPR pricing</span>
              <span className="flex items-center gap-1.5"><Check className="size-3.5 text-brand" /> 2 branches seeded</span>
              <span className="flex items-center gap-1.5"><Check className="size-3.5 text-brand" /> {v.posOrderTypes.join(' · ')}</span>
            </div>
          </div>
          <div className="flex flex-col items-stretch gap-2 lg:items-end">
            <Button size="lg" onClick={launch} disabled={!orgName.trim()} className="h-12 px-6">
              {state ? 'Replace & launch workspace' : 'Launch my workspace'}
              <ArrowRight className="size-4" />
            </Button>
            <span className="flex items-center justify-center gap-1.5 text-[11px] text-muted lg:justify-end">
              <ShieldCheck className="size-3.5 text-brand" /> Demo data stays in this browser — no signup needed.
            </span>
          </div>
        </div>
      </main>
    </div>
  )
}
