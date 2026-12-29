import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from './auth'
import { AppError } from './http'

interface Bucket {
  timestamps: number[]
}

export function rateLimit(opts: { windowMs: number; max: number; prefix: string }): MiddlewareHandler<AppEnv> {
  const buckets = new Map<string, Bucket>()
  let lastSweep = Date.now()

  return async (c, next) => {
    const now = Date.now()
    if (now - lastSweep > opts.windowMs) {
      for (const [key, bucket] of buckets) {
        if (bucket.timestamps.every((t) => now - t > opts.windowMs)) buckets.delete(key)
      }
      lastSweep = now
    }
    const forwarded = c.req.header('x-forwarded-for')?.split(',')[0]?.trim()
    const ip = forwarded || c.req.header('x-real-ip') || 'local'
    const key = `${opts.prefix}:${ip}`
    const bucket = buckets.get(key) ?? { timestamps: [] }
    bucket.timestamps = bucket.timestamps.filter((t) => now - t < opts.windowMs)
    if (bucket.timestamps.length >= opts.max) {
      const retryAfter = Math.ceil((opts.windowMs - (now - bucket.timestamps[0])) / 1000)
      c.header('Retry-After', String(Math.max(1, retryAfter)))
      throw new AppError(429, 'RATE_LIMITED', 'Too many requests. Please try again in a moment.')
    }
    bucket.timestamps.push(now)
    buckets.set(key, bucket)
    await next()
  }
}
