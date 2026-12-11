import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { and, count, eq, inArray, or, sql } from 'drizzle-orm'
import type { AppEnv } from '../middleware/context'
import { requirePrincipal, requireUser } from '../middleware/context'
import { auditLogs, exclusions, groupMembers, groups, invitations, profiles, user } from '../../../database/schema'
import { addMemberSchema, createGroupSchema, createInvitationSchema, exclusionSchema, MIN_PARTICIPANTS, uuidParam } from '../validation'
import { getAccess, type Principal } from '../utils/access'
import { normEmail, parseBody, parseId } from '../utils/http'
import { randomToken, sha256Hex } from '../utils/tokens'
import type { Tx } from '../db'

const r = new Hono<AppEnv>()
r.use('*', requirePrincipal)

const EDITABLE = ['draft', 'open'] as const
const isEditable = (s: string) => (EDITABLE as readonly string[]).includes(s)
const notFound = () => new HTTPException(404, { message: 'Group not found.' })
const statusFor = (n: number) => (n >= MIN_PARTICIPANTS ? 'open' : 'draft')

async function syncStatus(tx: Tx, groupId: string) {
  const [{ n }] = await tx.select({ n: count() }).from(groupMembers).where(eq(groupMembers.groupId, groupId))
  await tx.update(groups).set({ status: statusFor(n), updatedAt: new Date() }).where(and(eq(groups.id, groupId), inArray(groups.status, [...EDITABLE])))
}

/** Locks the group row and verifies the caller is its organizer and it is still editable. */
async function lockOrganizerGroup(tx: Tx, groupId: string, principal: Principal) {
  const [g] = await tx.select().from(groups).where(eq(groups.id, groupId)).for('update')
  if (!g || principal.kind !== 'user' || g.organizerId !== principal.userId) throw notFound()
  if (!isEditable(g.status)) throw new HTTPException(409, { message: 'This group is locked and can no longer be changed.' })
  return g
}

const summary = (g: typeof groups.$inferSelect, participantCount: number, invitedCount: number, role: string) => ({
  id: g.id, name: g.name, description: g.description, exchangeDate: g.exchangeDate, location: g.location,
  minBudget: g.minBudget, maxBudget: g.maxBudget, currency: g.currency, giftPreferences: g.giftPreferences,
  status: g.status, participantCount, invitedCount: role === 'organizer' ? invitedCount : 0, role,
})

r.get('/', async (c) => {
  const db = c.var.db
  const p = c.var.principal!
  const identity = p.kind === 'user' ? eq(groupMembers.userId, p.userId) : eq(groupMembers.guestSessionId, p.guestSessionId)
  const mine = await db.select({ groupId: groupMembers.groupId }).from(groupMembers).where(identity)
  const ids = mine.map((m) => m.groupId)
  const where = p.kind === 'user' ? (ids.length ? or(eq(groups.organizerId, p.userId), inArray(groups.id, ids)) : eq(groups.organizerId, p.userId)) : ids.length ? inArray(groups.id, ids) : sql`false`
  const rows = await db.select().from(groups).where(where).orderBy(groups.exchangeDate)
  if (!rows.length) return c.json({ groups: [] })
  const stats = await db.select({
    groupId: groupMembers.groupId,
    total: count(),
    invited: sql<number>`count(*) filter (where ${groupMembers.status} = 'invited')`.mapWith(Number),
  }).from(groupMembers).where(inArray(groupMembers.groupId, rows.map((g) => g.id))).groupBy(groupMembers.groupId)
  const byId = new Map(stats.map((s) => [s.groupId, s]))
  return c.json({
    groups: rows.map((g) => summary(g, byId.get(g.id)?.total ?? 0, byId.get(g.id)?.invited ?? 0, p.kind === 'user' && g.organizerId === p.userId ? 'organizer' : 'member')),
  })
})

r.post('/', requireUser, async (c) => {
  const body = await parseBody(c, createGroupSchema)
  const p = c.var.principal as Extract<Principal, { kind: 'user' }>
  if (body.exchangeDate < new Date().toISOString().slice(0, 10)) throw new HTTPException(400, { message: 'Exchange date cannot be in the past.' })
  const lower = body.participants.map((x) => x.name.toLowerCase())
  const emails = body.participants.map((x) => normEmail(x.email)).filter(Boolean)
  const clientIds = body.participants.map((x) => x.clientId)
  if (new Set(lower).size !== lower.length || new Set(emails).size !== emails.length || new Set(clientIds).size !== clientIds.length || clientIds.includes('organizer')) {
    throw new HTTPException(409, { message: 'Participants must have unique names and emails.' })
  }
  const db = c.var.db
  const [prof] = await db.select().from(profiles).where(eq(profiles.userId, p.userId)).limit(1)
  const [u] = await db.select().from(user).where(eq(user.id, p.userId)).limit(1)
  const organizerName = prof?.displayName ?? u?.name ?? 'Organizer'
  if (lower.includes(organizerName.toLowerCase())) throw new HTTPException(409, { message: 'A participant already uses your name. Pick a different name.' })

  const created = await db.transaction(async (tx) => {
    const [g] = await tx.insert(groups).values({
      organizerId: p.userId, name: body.name, description: body.description, exchangeDate: body.exchangeDate, location: body.location,
      minBudget: body.minBudget, maxBudget: body.maxBudget, currency: body.currency, giftPreferences: body.giftPreferences,
      status: statusFor(body.participants.length + 1),
    }).returning()
    const idMap = new Map<string, string>()
    const [org] = await tx.insert(groupMembers).values({ groupId: g.id, userId: p.userId, displayName: organizerName, avatar: prof?.avatar ?? '🎅', status: 'joined' }).returning()
    idMap.set('organizer', org.id)
    for (const x of body.participants) {
      const [m] = await tx.insert(groupMembers).values({ groupId: g.id, displayName: x.name, email: x.email, emailNormalized: normEmail(x.email), avatar: x.avatar, status: 'invited' }).returning()
      idMap.set(x.clientId, m.id)
    }
    const seen = new Set<string>()
    for (const e of body.exclusions) {
      const giver = idMap.get(e.giverClientId); const receiver = idMap.get(e.receiverClientId)
      if (!giver || !receiver || giver === receiver) throw new HTTPException(400, { message: 'Invalid exclusion.' })
      const key = `${giver}:${receiver}`
      if (seen.has(key)) continue
      seen.add(key)
      await tx.insert(exclusions).values({ groupId: g.id, giverId: giver, receiverId: receiver })
    }
    await tx.insert(auditLogs).values({ groupId: g.id, actorUserId: p.userId, action: 'group.created', metadata: { participants: body.participants.length + 1 } })
    return g
  })
  return c.json({ id: created.id }, 201)
})

r.get('/:id', async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const access = await getAccess(c.var.db, id, c.var.principal!)
  if (!access) throw notFound()
  const { group, role, me } = access
  const members = await c.var.db.select().from(groupMembers).where(eq(groupMembers.groupId, id)).orderBy(groupMembers.createdAt)
  const organizer = role === 'organizer'
  const ex = organizer ? await c.var.db.select().from(exclusions).where(eq(exclusions.groupId, id)) : []
  return c.json({
    ...summary(group, members.length, members.filter((m) => m.status === 'invited').length, role),
    myMemberId: me?.id ?? null,
    // Emails and exclusion rules are organizer-only; assignments are never part of this response.
    members: members.map((m) => ({ id: m.id, displayName: m.displayName, avatar: m.avatar, status: m.status, isOrganizer: m.userId === group.organizerId, ...(organizer ? { email: m.email } : {}) })),
    exclusions: ex.map((e) => ({ giverId: e.giverId, receiverId: e.receiverId })),
  })
})

r.delete('/:id', requireUser, async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  await c.var.db.transaction(async (tx) => {
    const g = await lockOrganizerGroup(tx, id, c.var.principal!)
    await tx.insert(auditLogs).values({ groupId: null, actorUserId: (c.var.principal as { userId: string }).userId, action: 'group.deleted', metadata: { groupId: g.id } })
    await tx.delete(groups).where(eq(groups.id, id))
  })
  return c.body(null, 204)
})

r.post('/:id/members', requireUser, async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const body = await parseBody(c, addMemberSchema)
  const email = normEmail(body.email)
  try {
    const member = await c.var.db.transaction(async (tx) => {
      await lockOrganizerGroup(tx, id, c.var.principal!)
      const [m] = await tx.insert(groupMembers).values({ groupId: id, displayName: body.name, email: body.email, emailNormalized: email, avatar: body.avatar, status: 'invited' }).returning()
      await syncStatus(tx, id)
      return m
    })
    return c.json({ id: member.id }, 201)
  } catch (e) {
    if (e instanceof HTTPException) throw e
    if (JSON.stringify(e).includes('23505') || /unique|duplicate/i.test(String((e as Error)?.message))) throw new HTTPException(409, { message: 'That participant is already in the group.' })
    throw e
  }
})

r.delete('/:id/members/:memberId', requireUser, async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const memberId = parseId(c.req.param('memberId'), uuidParam)
  await c.var.db.transaction(async (tx) => {
    const g = await lockOrganizerGroup(tx, id, c.var.principal!)
    const [m] = await tx.select().from(groupMembers).where(and(eq(groupMembers.id, memberId), eq(groupMembers.groupId, id)))
    if (!m) throw new HTTPException(404, { message: 'Member not found.' })
    if (m.userId === g.organizerId) throw new HTTPException(409, { message: 'The organizer cannot be removed.' })
    await tx.delete(groupMembers).where(eq(groupMembers.id, memberId))
    await syncStatus(tx, id)
  })
  return c.body(null, 204)
})

r.put('/:id/exclusions', requireUser, async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const body = await parseBody(c, exclusionSchema)
  if (body.giverId === body.receiverId) throw new HTTPException(400, { message: 'A person cannot be excluded from themselves.' })
  await c.var.db.transaction(async (tx) => {
    await lockOrganizerGroup(tx, id, c.var.principal!)
    const ms = await tx.select({ id: groupMembers.id }).from(groupMembers).where(and(eq(groupMembers.groupId, id), inArray(groupMembers.id, [body.giverId, body.receiverId])))
    if (ms.length !== 2) throw new HTTPException(400, { message: 'Both people must be in this group.' })
    if (body.excluded) await tx.insert(exclusions).values({ groupId: id, giverId: body.giverId, receiverId: body.receiverId }).onConflictDoNothing()
    else await tx.delete(exclusions).where(and(eq(exclusions.giverId, body.giverId), eq(exclusions.receiverId, body.receiverId)))
  })
  return c.body(null, 204)
})

r.get('/:id/invitations', requireUser, async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const access = await getAccess(c.var.db, id, c.var.principal!)
  if (!access || access.role !== 'organizer') throw notFound()
  const rows = await c.var.db.select().from(invitations).where(eq(invitations.groupId, id)).orderBy(invitations.createdAt)
  // Token hashes are never returned.
  return c.json({ invitations: rows.map((i) => ({ id: i.id, memberId: i.memberId, maxUses: i.maxUses, useCount: i.useCount, expiresAt: i.expiresAt, revoked: !!i.revokedAt })) })
})

r.post('/:id/invitations', requireUser, async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const body = await parseBody(c, createInvitationSchema)
  const p = c.var.principal as Extract<Principal, { kind: 'user' }>
  const token = randomToken(32)
  const expiresAt = new Date(Date.now() + body.expiresInDays * 86_400_000)
  await c.var.db.transaction(async (tx) => {
    await lockOrganizerGroup(tx, id, p)
    if (body.memberId) {
      const [m] = await tx.select().from(groupMembers).where(and(eq(groupMembers.id, body.memberId), eq(groupMembers.groupId, id)))
      if (!m) throw new HTTPException(404, { message: 'Member not found.' })
      if (m.userId || m.guestSessionId) throw new HTTPException(409, { message: 'That person has already joined.' })
    }
    await tx.insert(invitations).values({ groupId: id, memberId: body.memberId ?? null, tokenHash: await sha256Hex(token), createdBy: p.userId, maxUses: body.memberId ? 1 : body.maxUses, expiresAt })
  })
  // The raw token exists only in this response; only its hash is stored.
  return c.json({ token, path: `/join#t=${token}`, expiresAt }, 201)
})

r.post('/:id/invitations/:invId/revoke', requireUser, async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const invId = parseId(c.req.param('invId'), uuidParam)
  const access = await getAccess(c.var.db, id, c.var.principal!)
  if (!access || access.role !== 'organizer') throw notFound()
  await c.var.db.update(invitations).set({ revokedAt: new Date() }).where(and(eq(invitations.id, invId), eq(invitations.groupId, id)))
  return c.body(null, 204)
})

export default r
