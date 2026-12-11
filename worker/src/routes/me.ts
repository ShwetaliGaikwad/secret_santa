import { Hono } from 'hono'
import { deleteCookie } from 'hono/cookie'
import { and, eq } from 'drizzle-orm'
import type { AppEnv } from '../middleware/context'
import { GUEST_COOKIE, requireUser } from '../middleware/context'
import { guestSessions, profiles, user } from '../../../database/schema'
import { profileSchema } from '../validation'
import { parseBody } from '../utils/http'
import { isAdmin } from '../services/company'

const r = new Hono<AppEnv>()

r.get('/me', async (c) => {
  const p = c.var.principal
  if (!p) return c.json({ kind: null })
  if (p.kind === 'guest') {
    const [g] = await c.var.db.select({ displayName: guestSessions.displayName }).from(guestSessions).where(eq(guestSessions.id, p.guestSessionId))
    return c.json({ kind: 'guest', displayName: g?.displayName ?? 'Guest' })
  }
  const [u] = await c.var.db.select({ id: user.id, name: user.name, email: user.email }).from(user).where(eq(user.id, p.userId))
  const [prof] = await c.var.db.select().from(profiles).where(eq(profiles.userId, p.userId))
  return c.json({ kind: 'user', isAdmin: await isAdmin(c.var.db, p.userId), name: u?.name, email: u?.email, profile: prof ? { displayName: prof.displayName, avatar: prof.avatar, interests: prof.interests } : null })
})

r.put('/profile', requireUser, async (c) => {
  const body = await parseBody(c, profileSchema)
  const userId = (c.var.principal as { userId: string }).userId
  await c.var.db.insert(profiles).values({ userId, ...body }).onConflictDoUpdate({ target: profiles.userId, set: { ...body, updatedAt: new Date() } })
  return c.body(null, 204)
})

r.post('/guest/logout', async (c) => {
  const p = c.var.principal
  if (p?.kind === 'guest') await c.var.db.delete(guestSessions).where(and(eq(guestSessions.id, p.guestSessionId)))
  deleteCookie(c, GUEST_COOKIE, { path: '/api' })
  return c.body(null, 204)
})

export default r
