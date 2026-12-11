import { createMiddleware } from 'hono/factory'
import { HTTPException } from 'hono/http-exception'
import { getCookie } from 'hono/cookie'
import { and, eq, gt } from 'drizzle-orm'
import { configProblem, type Env } from '../env'
import { createDb, type Db } from '../db'
import { createAuth } from '../auth'
import { guestSessions } from '../../../database/schema'
import { sha256Hex } from '../utils/tokens'
import type { Principal } from '../utils/access'

export const GUEST_COOKIE = 'ssw_guest'

export type AppEnv = {
  Bindings: Env
  Variables: { db: Db; auth: ReturnType<typeof createAuth>; principal: Principal | null }
}

/** Per-request DB pool + auth instance; pool is closed after the response is sent. */
export const withContext = createMiddleware<AppEnv>(async (c, next) => {
  const problem = configProblem(c.env)
  if (problem) {
    console.error('[config]', problem) // names the problem, never a value
    throw new HTTPException(503, { message: 'Server is not configured.' })
  }
  const { db, close } = createDb(c.env.DATABASE_URL)
  c.set('db', db)
  c.set('auth', createAuth(c.env, db))
  try {
    await next()
  } finally {
    c.executionCtx.waitUntil(close())
  }
})

/** Resolves the caller from the Better Auth session or a hashed guest-session cookie. */
export const resolvePrincipal = createMiddleware<AppEnv>(async (c, next) => {
  let principal: Principal | null = null
  const session = await c.var.auth.api.getSession({ headers: c.req.raw.headers })
  if (session?.user) {
    principal = { kind: 'user', userId: session.user.id }
  } else {
    const token = getCookie(c, GUEST_COOKIE)
    if (token) {
      const hash = await sha256Hex(token)
      const [g] = await c.var.db.select({ id: guestSessions.id }).from(guestSessions)
        .where(and(eq(guestSessions.tokenHash, hash), gt(guestSessions.expiresAt, new Date()))).limit(1)
      if (g) principal = { kind: 'guest', guestSessionId: g.id }
    }
  }
  c.set('principal', principal)
  await next()
})

export const requirePrincipal = createMiddleware<AppEnv>(async (c, next) => {
  if (!c.var.principal) throw new HTTPException(401, { message: 'Please sign in.' })
  await next()
})

export const requireUser = createMiddleware<AppEnv>(async (c, next) => {
  if (c.var.principal?.kind !== 'user') throw new HTTPException(401, { message: 'Please sign in with an account.' })
  await next()
})
