import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { AppEnv } from '../middleware/context'
import { requirePrincipal, requireUser } from '../middleware/context'
import { uuidParam } from '../validation'
import { getAccess } from '../utils/access'
import { parseId } from '../utils/http'
import { getMyAssignment, runDraw } from '../services/draw'
import { spinForMember } from '../services/spin'
import { fixedRulesFromEnv } from '../services/fixedAssignments'

const r = new Hono<AppEnv>()
r.use('*', requirePrincipal)

const notFound = () => new HTTPException(404, { message: 'Group not found.' })

/** Organizer-only. Safe to call repeatedly: a finished draw is never recomputed. */
r.post('/:id/draw', requireUser, async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const p = c.var.principal as { kind: 'user'; userId: string }
  const { alreadyDrawn } = await runDraw(c.var.db, id, p.userId)
  return c.json({ drawn: true, alreadyDrawn })
})

/** Any member sees only their own receiver. Organizers get no special access. */
r.get('/:id/my-santa', async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const access = await getAccess(c.var.db, id, c.var.principal!)
  if (!access) throw notFound()
  c.header('Cache-Control', 'no-store')
  // A match exists for this person as soon as they have spun (or after an organizer draw). Never anyone else's.
  const receiver = access.me ? await getMyAssignment(c.var.db, id, access.me.id) : null
  if (!receiver) return c.json({ drawn: false, receiver: null })
  return c.json({ drawn: true, receiver: { displayName: receiver.name, avatar: receiver.avatar } })
})

/**
 * The spin is the draw: the first spin fixes this person's receiver for good and returns it; any later call returns the
 * same one. Only the caller's own receiver is ever returned.
 */
r.post('/:id/spin', async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const access = await getAccess(c.var.db, id, c.var.principal!)
  if (!access) throw notFound()
  c.header('Cache-Control', 'no-store')
  if (!access.me) throw new HTTPException(404, { message: 'You are not a participant in this event.' })
  await spinForMember(c.var.db, id, access.me.id, fixedRulesFromEnv(c.env))
  const receiver = await getMyAssignment(c.var.db, id, access.me.id)
  if (!receiver) throw new HTTPException(500, { message: 'Something went wrong. Please try again.' })
  return c.json({ drawn: true, receiver: { displayName: receiver.name, avatar: receiver.avatar } })
})

export default r
