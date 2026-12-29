import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Loader2 } from 'lucide-react'
import { AuthShell } from '../components/AuthShell'
import { Button, Field } from '../components/ui'
import { errorMessage } from '../lib/api'
import { useWorkspace } from '../lib/store'
import { PasswordInput } from './Login'

export default function Invite() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { acceptInvite, state } = useWorkspace()
  const token = params.get('token') ?? ''
  const [checking, setChecking] = useState(true)
  const [valid, setValid] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    if (!token) {
      setChecking(false)
      return
    }
    import('../lib/api').then(({ apiPost }) =>
      apiPost<{ valid: boolean; email: string | null }>('/auth/verify-reset', { token, purpose: 'invite' })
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
        }),
    )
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
      await acceptInvite(token, password)
      navigate('/app/dashboard', { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      eyebrow="Workspace invite"
      title={
        <>
          Join your <span className="italic">team.</span>
        </>
      }
      description={
        email
          ? `Set a password for ${email} to accept the invite and open your workspace.`
          : 'Set a password to accept the invite and open your workspace.'
      }
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          <ArrowLeft className="size-3.5" /> Back to sign in
        </Link>
      }
    >
      {checking ? (
        <div className="flex items-center gap-2 py-6 text-sm text-muted">
          <Loader2 className="size-4 animate-spin" /> Checking your invite…
        </div>
      ) : !token || !valid ? (
        <div className="space-y-4">
          <div role="alert" className="rounded-xl border border-danger/25 bg-danger/[0.06] px-3.5 py-3 text-xs leading-relaxed text-danger">
            This invite link is invalid or has expired. Ask your workspace admin to send a fresh invite.
          </div>
          <Link to={state ? '/app/dashboard' : '/login'} className="inline-flex">
            <Button variant="secondary" size="lg" className="w-full">
              {state ? 'Back to workspace' : 'Go to sign in'}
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
          <Field label="Create a password">
            <PasswordInput value={password} onChange={setPassword} autoComplete="new-password" name="new-password" />
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted">
              <Check className={`size-3 ${validPassword ? 'text-ok' : 'text-line-strong'}`} /> At least 8 characters, one letter and one number
            </div>
          </Field>
          <Field label="Confirm password">
            <PasswordInput value={confirm} onChange={setConfirm} autoComplete="new-password" name="confirm-password" error={confirm && confirm !== password ? 'Passwords do not match.' : undefined} />
          </Field>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            Accept invite &amp; open workspace
            {!busy && <ArrowRight className="size-4" />}
          </Button>
          <p className="text-center text-[11px] leading-relaxed text-muted">
            Invites expire 7 days after they are sent and can only be used once.
          </p>
        </form>
      )}
    </AuthShell>
  )
}
