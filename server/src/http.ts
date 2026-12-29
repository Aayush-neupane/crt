import type { Context } from 'hono'
import type { ZodType } from 'zod'

export class AppError extends Error {
  status: number
  code: string
  fields?: Record<string, string>

  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message)
    this.name = 'AppError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

export const badRequest = (message: string, code = 'BAD_REQUEST', fields?: Record<string, string>) =>
  new AppError(400, code, message, fields)
export const unauthorized = (message = 'Please sign in to continue.', code = 'UNAUTHORIZED') =>
  new AppError(401, code, message)
export const forbidden = (message = 'You do not have permission to do that.', code = 'FORBIDDEN') =>
  new AppError(403, code, message)
export const notFound = (message = 'Not found.', code = 'NOT_FOUND') => new AppError(404, code, message)
export const conflict = (message: string, code = 'CONFLICT') => new AppError(409, code, message)

export async function parseBody<T>(c: Context, schema: ZodType<T>): Promise<T> {
  let raw: unknown
  try {
    raw = await c.req.json()
  } catch {
    throw badRequest('Request body must be valid JSON.', 'INVALID_JSON')
  }
  const result = schema.safeParse(raw)
  if (!result.success) {
    const fields: Record<string, string> = {}
    for (const issue of result.error.issues) {
      const key = issue.path.map(String).join('.') || '_root'
      if (!fields[key]) fields[key] = issue.message
    }
    throw new AppError(400, 'VALIDATION_ERROR', 'Please check the highlighted fields.', fields)
  }
  return result.data
}

export function parseQuery<T>(c: Context, schema: ZodType<T>): T {
  const raw = c.req.query()
  const result = schema.safeParse(raw)
  if (!result.success) {
    throw badRequest('Invalid query parameters.', 'VALIDATION_ERROR')
  }
  return result.data
}
