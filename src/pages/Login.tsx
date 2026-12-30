import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react'
import { AuthShell } from '../components/AuthShell'
import { Button, Field, Input } from '../components/ui'
import { ApiError, errorMessage } from '../lib/api'
import { useWorkspace } from '../lib/store'

export function PasswordInput({
  value,
  onChange,
  placeholder = '••••••••',
  autoComplete = 'current-password',
  error,
  name = 'password',
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  autoComplete?: string
  error?: string
  name?: string
}) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <Input
        name={name}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={error ? 'pr-10 border-danger/50' : 'pr-10'}
        aria-invalid={Boolean(error)}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="focus-ring absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted transition hover:text-ink"
      >
        {visible ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
      </button>
    </div>
  )
}

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { authStatus, user, state, isAdmin, login, demoLogin, logout, toast } = useWorkspace()
  const query = new URLSearchParams(location.search)
  const [email, setEmail] = useState(query.get('email') ?? '')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<'login' | 'demo' | null>(null)

  const next = new URLSearchParams(location.search).get('next')
  const destination = next && next.startsWith('/') && !next.startsWith('//') ? next : '/app/dashboard'

  const adminDestination = destination.startsWith('/admin')
  const landingRoute = adminDestination ? destination : state ? destination : '/start'
  const blockedByNonAdmin = authStatus === 'authenticated' && adminDestination && !isAdmin

  useEffect(() => {
    if (authStatus === 'authenticated' && !blockedByNonAdmin) {
      navigate(landingRoute, { replace: true })
    }
  }, [authStatus, blockedByNonAdmin, landingRoute, navigate])

  const signOutCurrent = async () => {
    setError('')
    await logout()
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setFieldErrors({})
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    setBusy('login')
    try {
      await login(email.trim(), password)
      navigate(landingRoute, { replace: true })
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fields ?? {})
        setError(err.message)
      } else {
        setError(errorMessage(err))
      }
    } finally {
      setBusy(null)
    }
  }

  const startDemo = async () => {
    setBusy('demo')
    setError('')
    try {
      await demoLogin('restaurant')
      navigate('/app/dashboard', { replace: true })
    } catch (err) {
      setError(errorMessage(err))
      toast(errorMessage(err), 'error')
    } finally {
      setBusy(null)
    }
  }

  return (
    <AuthShell
      eyebrow="Sign in"
      title={
        <>
          Welcome back to <span className="italic">your ledger.</span>
        </>
      }
      description="Sign in to open your workspace, or jump straight into a seeded demo business."
      footer={
        <>
          New to Khatalaya?{' '}
          <Link to="/signup" className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
            Create an account
          </Link>
        </>
      }
    >
      {blockedByNonAdmin && (
        <div role="status" className="mb-4 rounded-xl border border-warn/30 bg-warn/[0.07] px-3.5 py-3 text-xs leading-relaxed text-ink-soft">
          <div className="font-medium text-ink">
            You are signed in as {user?.email}. This account is not a platform admin.
          </div>
          <p className="mt-1">
            Sign in below with an admin account to continue to the console, or sign out of this session first.
          </p>
          <button
            type="button"
            onClick={() => void signOutCurrent()}
            className="focus-ring mt-2 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-medium text-ink transition hover:border-line-strong"
          >
            Sign out of this account
          </button>
        </div>
      )}
      <form onSubmit={submit} className="space-y-4" noValidate>
        {query.get('reset') === '1' && !error && (
          <div role="status" className="rounded-[10px] border border-ok/25 bg-ok/[0.06] px-3.5 py-2.5 text-xs leading-relaxed text-ok">
            Password updated. Sign in with your new password.
          </div>
        )}
        {error && (
          <div role="alert" className="rounded-[10px] border border-danger/25 bg-danger/[0.06] px-3.5 py-2.5 text-xs leading-relaxed text-danger">
            {error}
          </div>
        )}
        <Field label="Email address">
          <Input
            type="email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@business.com.np"
            className={fieldErrors.email ? 'border-danger/50' : undefined}
            autoFocus
          />
        </Field>
        <Field label="Password">
          <PasswordInput value={password} onChange={setPassword} error={fieldErrors.password} autoComplete="current-password" />
        </Field>
        <div className="-mt-1.5 text-right">
          <Link to="/forgot-password" className="focus-ring rounded text-[11.5px] font-medium text-muted underline decoration-line-strong underline-offset-4 transition hover:text-ink hover:decoration-ink">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={busy !== null}>
          {busy === 'login' ? <Loader2 className="size-4 animate-spin" /> : null}
          Sign in
          {busy !== 'login' && <ArrowRight className="size-4" />}
        </Button>
      </form>

      <div className="my-6 flex items-center gap-3">
        <span className="h-px flex-1 bg-line" />
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">or</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      {!adminDestination && (
        <>
          <Button variant="secondary" size="lg" className="w-full" onClick={startDemo} disabled={busy !== null}>
            {busy === 'demo' ? <Loader2 className="size-4 animate-spin" /> : null}
            Explore a live demo workspace
          </Button>
          <p className="mt-3 text-center text-[11px] leading-relaxed text-muted">
            Demo creates a private seeded workspace for this browser session. No card, no setup.
          </p>
        </>
      )}
    </AuthShell>
  )
}
