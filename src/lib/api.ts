import type { Role, VerticalId, WorkspaceState } from './types'

export interface AuthUser {
  id: string
  name: string
  email: string
}

export interface OrganizationMeta {
  id: string
  name: string
  verticalId: VerticalId
  isDemo: boolean
}

export interface SessionInfo {
  user: AuthUser | null
  organization: OrganizationMeta | null
  role: Role | null
  isDemo: boolean
  isAdmin?: boolean
}

export interface WorkspacePayload {
  snapshot: WorkspaceState
  organization?: OrganizationMeta | null
  role?: Role | null
  isDemo?: boolean
  [key: string]: unknown
}

export interface TeamMember {
  id: string
  name: string
  email: string
  role: Role
  joinedAt: string
  invitePending?: boolean
}

export interface PaymentIntent {
  id: string
  reference: string
  amount: number
  method: 'fonepay' | 'esewa' | 'khalti'
  status: string
  qr?: string
  expiresAt?: string
}

export class ApiError extends Error {
  status: number
  code: string
  fields?: Record<string, string>

  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal } = options
  let response: Response
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    })
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check your connection and try again.')
  }
  const text = await response.text()
  let payload: any = null
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = null
    }
  }
  if (!response.ok) {
    const error = payload?.error
    throw new ApiError(
      response.status,
      error?.code ?? 'REQUEST_FAILED',
      error?.message ?? `Request failed (${response.status}).`,
      error?.fields,
    )
  }
  return (payload?.data ?? null) as T
}

export const apiGet = <T>(path: string) => apiRequest<T>(path, { method: 'GET' })
export const apiPost = <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'POST', body: body ?? {} })
export const apiPatch = <T>(path: string, body: unknown) => apiRequest<T>(path, { method: 'PATCH', body })
export const apiDelete = <T>(path: string) => apiRequest<T>(path, { method: 'DELETE' })

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error) return err.message
  return 'Something went wrong.'
}
