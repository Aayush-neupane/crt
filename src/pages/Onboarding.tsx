import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Loader2, LogOut, ShieldCheck } from 'lucide-react'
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
  const { user, state, isDemo, createWorkspace, logout } = useWorkspace()
  const param = new URLSearchParams(location.search).get('vertical')
  const initial: VerticalId = isVerticalId(param) ? param : 'restaurant'
  const [selected, setSelected] = useState<VerticalId>(initial)
  const [orgName, setOrgName] = useState(VERTICALS[initial].defaultOrgName)
  const [branchName, setBranchName] = useState(VERTICALS[initial].defaultBranch)
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!touched) {
      setOrgName(VERTICALS[selected].defaultOrgName)
      setBranchName(VERTICALS[selected].defaultBranch)
    }
  }, [selected, touched])

  const v = VERTICALS[selected]
  const hasRealWorkspace = Boolean(state && !isDemo)

  const launch = async () => {
    if (busy || hasRealWorkspace) return
    setBusy(true)
    const ok = await createWorkspace(selected, orgName.trim() || undefined, branchName.trim() || undefined)
    setBusy(false)
    if (ok) navigate('/app/dashboard', { replace: true })
  }

  const signOut = async () => {
    await logout()
    navigate('/', { replace: true })
  }

  return (
    <div className="relative min-h-screen bg-paper text-ink">
      <header className="border-b border-line">
        <div className="marketing-wrap flex h-[68px] items-center justify-between gap-4">
          <Link to="/" className="focus-ring rounded-lg" aria-label="NepalBiz OS home">
            <Logo />
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-muted sm:inline">{user?.email}</span>
            <button
              type="button"
              onClick={signOut}
              className="focus-ring inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted transition hover:bg-surface hover:text-ink"
            >
              <LogOut className="size-3.5" /> Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="marketing-wrap max-w-[1160px] pb-20 pt-12 sm:pt-16">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-end">
          <div>
            <div className="eyebrow mb-4 text-brand">Workspace setup</div>
            <h1 className="font-display text-[clamp(2.4rem,5vw,3.6rem)] font-normal leading-[0.98] tracking-[-0.015em] text-ink">
              Choose a trade.
              <br />
              <span className="italic">Start with a real ledger.</span>
            </h1>
          </div>
          <p className="max-w-md pb-1.5 text-sm leading-relaxed text-muted lg:pb-3">
            {hasRealWorkspace
              ? 'Your workspace is ready. Open it to continue, or sign out if you meant to create a different business account.'
              : 'Every template arrives with its own catalogue, staff, guests, suppliers and a month of transactions — so you can test a real counter, clinic or front desk immediately.'}
          </p>
        </div>

        {state && (
          <div className="mt-9 flex flex-col items-start justify-between gap-3 rounded-[14px] border border-brand/20 bg-brand-soft/60 px-4 py-3.5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5 text-sm">
              <Check className="mt-0.5 size-4 shrink-0 text-brand" />
              <div>
                <span className="font-medium text-ink">Current workspace:</span>{' '}
                <span className="text-ink-soft">{state.org.name} · {VERTICALS[state.verticalId].name}</span>
                <div className="mt-0.5 text-xs text-muted">
                  {isDemo ? 'Launching another template below replaces this demo workspace.' : 'Your real workspace is saved on the server — open it to keep working.'}
                </div>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={() => navigate('/app/dashboard')}>
              Open workspace <ArrowRight className="size-3.5" />
            </Button>
          </div>
        )}

        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {VERTICAL_LIST.map((item, index) => {
            const active = item.id === selected
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item.id)}
                aria-pressed={active}
                className={cn(
                  'focus-ring group relative flex flex-col rounded-[14px] border p-5 text-left transition',
                  active
                    ? 'border-brand/50 bg-surface shadow-[0_18px_38px_-32px_rgba(12,42,29,0.55)] ring-1 ring-brand/15'
                    : 'border-line bg-surface/55 hover:border-line-strong hover:bg-surface',
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    className="grid size-9 place-items-center rounded-[10px] text-white"
                    style={{ background: item.tint }}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="font-mono text-[10px] text-muted">0{index + 1}</span>
                </div>
                <div className="mt-4 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{item.eyebrow}</div>
                <div className="mt-1 font-display text-[1.35rem] leading-tight text-ink">{item.name}</div>
                <p className="mt-2 text-xs leading-relaxed text-muted">{item.tagline}</p>
                <div className="mt-4 flex items-center gap-1.5 border-t border-line pt-3 text-[11px] font-medium text-ink-soft">
                  <span
                    className={cn(
                      'grid size-4 place-items-center rounded-full border transition',
                      active ? 'border-brand bg-brand text-white dark:text-[#06130c]' : 'border-line-strong text-transparent',
                    )}
                  >
                    <Check className="size-2.5" />
                  </span>
                  {active ? 'Selected template' : 'Use this template'}
                </div>
              </button>
            )
          })}
        </div>

        <div className="mt-8 grid gap-6 rounded-[16px] border border-line bg-surface p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-[10px] text-white" style={{ background: v.tint }}>
                <v.icon className="size-4" />
              </span>
              <div>
                <div className="text-sm font-semibold text-ink">{v.name} workspace</div>
                <div className="text-xs text-muted">Name it after your real business — you can edit everything later in Settings.</div>
              </div>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Business name">
                <Input
                  value={orgName}
                  onChange={(e) => {
                    setTouched(true)
                    setOrgName(e.target.value)
                  }}
                  placeholder={v.defaultOrgName}
                  maxLength={60}
                  disabled={hasRealWorkspace}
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
                  disabled={hasRealWorkspace}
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
            <Button size="lg" onClick={launch} disabled={busy || hasRealWorkspace || !orgName.trim()} className="h-12 px-6">
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              {hasRealWorkspace ? 'Workspace already exists' : state ? 'Replace & launch workspace' : 'Create workspace'}
              {!busy && !hasRealWorkspace && <ArrowRight className="size-4" />}
            </Button>
            <span className="flex items-center justify-center gap-1.5 text-[11px] text-muted lg:justify-end">
              <ShieldCheck className="size-3.5 text-brand" /> Saved to your account on the server.
            </span>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3 text-xs text-muted">
          <Link to="/" className="inline-flex items-center gap-1.5 transition hover:text-ink">
            <ArrowLeft className="size-3.5" /> Back to website
          </Link>
        </div>
      </main>
    </div>
  )
}
