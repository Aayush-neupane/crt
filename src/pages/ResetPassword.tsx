import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Loader2 } from 'lucide-react'
import { AuthShell } from '../components/AuthShell'
import { Button, Field, Input } from '../components/ui'
import { apiPost, errorMessage } from '../lib/api'
import { PasswordInput } from './Login'

export default function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [checking, setChecking] = useState(true)
  const [valid, setValid] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => {
    let alive = true
    if (!token) {
      setChecking(false)
      return
    }
    apiPost<{ valid: boolean; email: string | null }>('/auth/verify-reset', { token, purpose: 'reset' })
      .then((res) => {
        if (!alive) return
        setValid(res.valid)
        setEmail(res.email ?? '')
      })
      .catch(() => {
        if (alive) setValid(false)
      })
      .finally(() => {
        if (alive) setChecking(false)
      })
    return () => {
      alive = false
    }
  }, [token])

  const validPassword = password.length >= 8 && /[a-zA-Z]/.test(password) && /\d/.test(password)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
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
      await apiPost('/auth/reset-password', { token, password })
      setDone(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      eyebrow="New password"
      title={
        done ? (
          <>
            All set. <span className="italic">Sign in again.</span>
          </>
        ) : (
          <>
            Choose a new <span className="italic">password.</span>
          </>
        )
      }
      description={
        done
          ? 'Your password is updated and every other session has been signed out.'
          : email
            ? `Resetting the password for ${email}. Use at least 8 characters with a letter and a number.`
            : 'Use at least 8 characters with a letter and a number.'
      }
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          <ArrowLeft className="size-3.5" /> Back to sign in
        </Link>
      }
    >
      {checking ? (
        <div className="flex items-center gap-2 py-6 text-sm text-muted">
          <Loader2 className="size-4 animate-spin" /> Checking your link…
        </div>
      ) : !token || !valid ? (
        <div className="space-y-4">
          <div role="alert" className="rounded-xl border border-danger/25 bg-danger/[0.06] px-3.5 py-3 text-xs leading-relaxed text-danger">
            This reset link is invalid or has expired. Reset links last 30 minutes and can only be used once.
          </div>
          <Link to="/forgot-password" className="inline-flex">
            <Button size="lg" className="w-full">
              Request a new link <ArrowRight className="size-4" />
            </Button>
          </Link>
        </div>
      ) : done ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-ok/25 bg-ok/[0.06] px-3.5 py-3 text-xs leading-relaxed text-ink-soft">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" />
            Password updated. Use your new password on the sign-in page.
          </div>
          <Link to={`/login?reset=1${email ? `&email=${encodeURIComponent(email)}` : ''}`} className="inline-flex w-full">
            <Button size="lg" className="w-full">
              Go to sign in <ArrowRight className="size-4" />
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error && (
            <div role="alert" className="rounded-[10px] border border-danger/25 bg-danger/[0.06] px-3.5 py-2.5 text-xs leading-relaxed text-danger">
              {error}
            </div>
          )}
          <Field label="New password">
            <PasswordInput value={password} onChange={setPassword} autoComplete="new-password" name="new-password" />
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted">
              <Check className={`size-3 ${validPassword ? 'text-ok' : 'text-line-strong'}`} /> At least 8 characters, one letter and one number
            </div>
          </Field>
          <Field label="Confirm new password">
            <PasswordInput value={confirm} onChange={setConfirm} autoComplete="new-password" name="confirm-password" error={confirm && confirm !== password ? 'Passwords do not match.' : undefined} />
          </Field>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            Update password
            {!busy && <ArrowRight className="size-4" />}
          </Button>
        </form>
      )}
    </AuthShell>
  )
}
