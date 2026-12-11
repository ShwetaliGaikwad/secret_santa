import { createMiddleware } from 'hono/factory'
import { HTTPException } from 'hono/http-exception'
import type { AppEnv } from './context'

/** In-memory fixed-window limiter. Best-effort per isolate; see docs for Cloudflare rate limiting rules. */
const buckets = new Map<string, { count: number; reset: number }>()
export function checkRate(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const b = buckets.get(key)
  if (!b || b.reset <= now) {
    if (buckets.size > 5000) for (const [k, v] of buckets) if (v.reset <= now) buckets.delete(k)
    buckets.set(key, { count: 1, reset: now + windowMs })
    return true
  }
  b.count++
  return b.count <= limit
}
export const resetRateLimits = () => buckets.clear()

export const rateLimit = (name: string, limit: number, windowMs = 60_000) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const ip = c.req.header('cf-connecting-ip') ?? c.req.header('x-real-ip') ?? c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local'
    if (!checkRate(`${name}:${ip}`, limit, windowMs)) {
      c.header('Retry-After', String(Math.ceil(windowMs / 1000)))
      throw new HTTPException(429, { message: 'Too many requests. Please slow down.' })
    }
    await next()
  })

/** Cookie-authenticated mutations must come from our own origin (defence in depth beside SameSite=Lax). */
export function originAllowed(method: string, origin: string | undefined, hasCookie: boolean, appOrigin: string, extra: string[] = []): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return true
  if (!origin) return !hasCookie
  return origin === appOrigin || extra.includes(origin)
}
export const csrfGuard = createMiddleware<AppEnv>(async (c, next) => {
  let appOrigin: string
  try { appOrigin = new URL(c.env.BETTER_AUTH_URL).origin } catch { return next() } // unconfigured: withContext answers 503
  const dev = c.env.ENVIRONMENT !== 'production' ? ['http://localhost:5173', 'http://127.0.0.1:5173'] : []
  if (!originAllowed(c.req.method, c.req.header('origin'), !!c.req.header('cookie'), appOrigin, dev)) {
    throw new HTTPException(403, { message: 'Cross-origin request blocked.' })
  }
  await next()
})
