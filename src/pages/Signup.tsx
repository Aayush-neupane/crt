import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Check, Loader2 } from 'lucide-react'
import { AuthShell } from '../components/AuthShell'
import { Button, Field, Input } from '../components/ui'
import { ApiError, errorMessage } from '../lib/api'
import { useWorkspace } from '../lib/store'
import { PasswordInput } from './Login'

const RULES = [
  'At least 8 characters',
  'One letter and one number',
]

export default function Signup() {
  const navigate = useNavigate()
  const { authStatus, state, signup } = useWorkspace()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (authStatus === 'authenticated') {
      navigate(state ? '/app/dashboard' : '/start', { replace: true })
    }
  }, [authStatus, state, navigate])

  const validPassword = password.length >= 8 && /[a-zA-Z]/.test(password) && /\d/.test(password)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setFieldErrors({})
    if (!name.trim()) {
      setError('Tell us your name so receipts and reports look right.')
      return
    }
    if (!validPassword) {
      setError('Password must be at least 8 characters with a letter and a number.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setBusy(true)
    try {
      await signup(name.trim(), email.trim(), password)
      navigate('/start', { replace: true })
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fields ?? {})
        setError(err.message)
      } else {
        setError(errorMessage(err))
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      eyebrow="Create account"
      title={
        <>
          Start with a <span className="italic">clean slate.</span>
        </>
      }
      description="One account for your business, your branches and your team. Pick an industry template on the next step."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && (
          <div role="alert" className="rounded-[10px] border border-danger/25 bg-danger/[0.06] px-3.5 py-2.5 text-xs leading-relaxed text-danger">
            {error}
          </div>
        )}
        <Field label="Your name">
          <Input
            name="name"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Aayush Shrestha"
            className={fieldErrors.name ? 'border-danger/50' : undefined}
            autoFocus
          />
        </Field>
        <Field label="Work email">
          <Input
            type="email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@business.com.np"
            className={fieldErrors.email ? 'border-danger/50' : undefined}
          />
        </Field>
        <Field label="Password">
          <PasswordInput
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            error={fieldErrors.password}
          />
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {RULES.map((rule) => (
              <span key={rule} className="flex items-center gap-1.5 text-[11px] text-muted">
                <Check className={`size-3 ${validPassword ? 'text-ok' : 'text-line-strong'}`} /> {rule}
              </span>
            ))}
          </div>
        </Field>
        <Field label="Confirm password">
          <PasswordInput value={confirm} onChange={setConfirm} autoComplete="new-password" name="confirm-password" error={confirm && confirm !== password ? 'Passwords do not match.' : undefined} />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : null}
          Create account
          {!busy && <ArrowRight className="size-4" />}
        </Button>
        <p className="text-center text-[11px] leading-relaxed text-muted">
          By continuing you agree to keep your login safe. Khatalaya never stores card details.
        </p>
      </form>
    </AuthShell>
  )
}
