import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react'
import { AuthShell } from '../components/AuthShell'
import { Button, Field, Input } from '../components/ui'
import { apiPost, errorMessage } from '../lib/api'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [devLink, setDevLink] = useState('')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!email.trim()) {
      setError('Enter the email you signed up with.')
      return
    }
    setBusy(true)
    try {
      const res = await apiPost<{ ok: boolean; devLink?: string }>('/auth/forgot-password', { email: email.trim() })
      setDevLink(res.devLink ? new URL(res.devLink, window.location.origin).pathname + new URL(res.devLink, window.location.origin).search : '')
      setSent(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      eyebrow="Password reset"
      title={
        sent ? (
          <>
            Check your <span className="italic">inbox.</span>
          </>
        ) : (
          <>
            Forgot your <span className="italic">password?</span>
          </>
        )
      }
      description={
        sent
          ? 'If an account exists for that email, a reset link is on its way. It expires in 30 minutes.'
          : 'Enter your account email and we will send a secure link to choose a new password.'
      }
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          <ArrowLeft className="size-3.5" /> Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-ok/25 bg-ok/[0.06] px-3.5 py-3 text-xs leading-relaxed text-ink-soft">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" />
            <div>
              We sent the reset instructions to <span className="font-medium text-ink">{email.trim()}</span>. Check spam if it does not arrive within a minute.
            </div>
          </div>
          {devLink && (
            <div className="rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-xs leading-relaxed text-muted">
              <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-warn">Dev mode · no email provider</div>
              <p className="mt-1.5">Email delivery is logged on the server. Use this link directly:</p>
              <Link to={devLink} className="mt-2 inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-xs font-semibold text-white transition hover:bg-brand-strong dark:text-[#0a0c11]">
                Open reset link <ArrowRight className="size-3.5" />
              </Link>
            </div>
          )}
          <Button variant="secondary" size="lg" className="w-full" onClick={() => { setSent(false); setDevLink('') }}>
            Use a different email
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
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
              autoFocus
            />
          </Field>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            Send reset link
            {!busy && <ArrowRight className="size-4" />}
          </Button>
        </form>
      )}
    </AuthShell>
  )
}
