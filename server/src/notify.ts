import type { Config } from './config'
import { run, type Db } from './db'
import { newId, nowIso } from './utils'

export interface OutboundMessage {
  orgId?: string | null
  channel: 'email' | 'sms' | 'whatsapp'
  recipient: string
  subject: string
  body: string
}

export interface DeliveryResult {
  id: string
  status: 'sent' | 'logged' | 'queued' | 'failed'
  error?: string
}

async function deliverEmail(config: Config, message: Pick<OutboundMessage, 'recipient' | 'subject' | 'body'>) {
  if (!config.resendApiKey) return { status: 'no-provider' as const }
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${config.resendApiKey}` },
      body: JSON.stringify({
        from: config.emailFrom,
        to: [message.recipient],
        subject: message.subject,
        text: message.body,
      }),
      signal: controller.signal,
    })
    if (!res.ok) {
      const detail = await res.text().catch(() => '')
      return { status: 'failed' as const, error: `Resend ${res.status}: ${detail.slice(0, 200)}` }
    }
    return { status: 'sent' as const }
  } catch (err) {
    return { status: 'failed' as const, error: err instanceof Error ? err.message : 'Email request failed.' }
  } finally {
    clearTimeout(timeout)
  }
}

/**
 * Records every outbound message in the notifications table and delivers email
 * through Resend when RESEND_API_KEY is configured. Without a provider, dev
 * logs the message and production leaves it queued for an external worker.
 */
export async function sendNotification(db: Db, config: Config, message: OutboundMessage): Promise<DeliveryResult> {
  const id = newId('ntf')
  const createdAt = nowIso()
  let status: DeliveryResult['status'] = 'queued'
  let error: string | undefined

  if (message.channel === 'email') {
    const result = await deliverEmail(config, message)
    if (result.status === 'sent' || result.status === 'failed') {
      status = result.status
      error = 'error' in result ? result.error : undefined
    } else if (config.nodeEnv === 'production') {
      status = 'queued'
      console.warn(`[notify] Email provider not configured; queued message ${id} to ${message.recipient}`)
    } else {
      status = 'logged'
      console.log(`[email:dev] to=${message.recipient} subject="${message.subject}"\n${message.body}`)
    }
  }

  run(
    db,
    `INSERT INTO notifications (id, org_id, channel, recipient, subject, body, status, error, created_at, sent_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    message.orgId ?? null,
    message.channel,
    message.recipient,
    message.subject,
    message.body,
    status,
    error ?? null,
    createdAt,
    status === 'sent' || status === 'logged' ? createdAt : null,
  )
  return { id, status, error }
}
