import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { setCookie } from 'hono/cookie'
import { and, count, eq, gt, isNull, lt, sql } from 'drizzle-orm'
import type { AppEnv } from '../middleware/context'
import { GUEST_COOKIE } from '../middleware/context'
import { companyEvent, guestSessions, groupMembers, groups, invitations, notifications, profiles, user } from '../../../database/schema'
import { acceptInvitationSchema, MIN_PARTICIPANTS } from '../validation'
import { parseBody } from '../utils/http'
import { randomToken, sha256Hex } from '../utils/tokens'
import { isProd } from '../env'

const GUEST_DAYS = 60
const r = new Hono<AppEnv>()

/** Join a group with a secret invitation token, as a signed-in user or as a guest (no account). */
r.post('/accept', async (c) => {
  const body = await parseBody(c, acceptInvitationSchema)
  const tokenHash = await sha256Hex(body.token)
  const p = c.var.principal
  const generic = new HTTPException(400, { message: 'This invitation is invalid or has expired.' })
  const db = c.var.db

  let newGuestToken: string | null = null
  const result = await db.transaction(async (tx) => {
    // Atomic claim: concurrent accepts cannot exceed maxUses.
    const [inv] = await tx.update(invitations).set({ useCount: sql`${invitations.useCount} + 1` })
      .where(and(eq(invitations.tokenHash, tokenHash), isNull(invitations.revokedAt), gt(invitations.expiresAt, new Date()), lt(invitations.useCount, invitations.maxUses)))
      .returning()
    if (!inv) throw generic
    const [g] = await tx.select().from(groups).where(eq(groups.id, inv.groupId)).for('update')
    // Before the draw anyone can join. After it, only a pre-created placeholder may be claimed
    // (that person already has an assignment); brand-new members would break the draw.
    const open = g?.status === 'draft' || g?.status === 'open'
    const claimAfterDraw = !!inv.memberId && (g?.status === 'draw_completed' || g?.status === 'completed')
    if (!g || !(open || claimAfterDraw)) throw generic
    // The company event is joined only through the official name list and an access code.
    const [company] = await tx.select({ id: companyEvent.id }).from(companyEvent).where(eq(companyEvent.groupId, g.id))
    if (company) throw generic

    let displayName = body.displayName
    let avatar = body.avatar
    let userId: string | null = null
    let guestSessionId: string | null = null

    if (p?.kind === 'user') {
      userId = p.userId
      const [prof] = await tx.select().from(profiles).where(eq(profiles.userId, p.userId))
      const [u] = await tx.select().from(user).where(eq(user.id, p.userId))
      displayName = displayName ?? prof?.displayName ?? u?.name
      avatar = avatar ?? prof?.avatar
      const [dupe] = await tx.select({ id: groupMembers.id }).from(groupMembers).where(and(eq(groupMembers.groupId, g.id), eq(groupMembers.userId, p.userId)))
      if (dupe) throw new HTTPException(409, { message: 'You are already in this group.' })
    } else {
      if (!displayName) throw new HTTPException(400, { message: 'Please choose a display name.' })
      if (p?.kind === 'guest') guestSessionId = p.guestSessionId
      else {
        newGuestToken = randomToken(32)
        const [gs] = await tx.insert(guestSessions).values({ tokenHash: await sha256Hex(newGuestToken), displayName, expiresAt: new Date(Date.now() + GUEST_DAYS * 86_400_000) }).returning()
        guestSessionId = gs.id
      }
      const [dupe] = await tx.select({ id: groupMembers.id }).from(groupMembers).where(and(eq(groupMembers.groupId, g.id), eq(groupMembers.guestSessionId, guestSessionId!)))
      if (dupe) throw new HTTPException(409, { message: 'You are already in this group.' })
    }
    const status = userId ? 'joined' : 'guest'

    try {
      if (inv.memberId) {
        // Claim the pre-created placeholder; WHERE guard makes the claim race-safe.
        const [m] = await tx.update(groupMembers).set({ userId, guestSessionId, status })
          .where(and(eq(groupMembers.id, inv.memberId), isNull(groupMembers.userId), isNull(groupMembers.guestSessionId))).returning()
        if (!m) throw generic
      } else {
        await tx.insert(groupMembers).values({ groupId: g.id, userId, guestSessionId, displayName: displayName!, avatar: avatar ?? '🎅', status })
      }
    } catch (e) {
      if (e instanceof HTTPException) throw e
      if (/unique|duplicate/i.test(String((e as Error)?.message)) || JSON.stringify(e).includes('23505')) throw new HTTPException(409, { message: 'That name is already taken in this group.' })
      throw e
    }
    const [{ n }] = await tx.select({ n: count() }).from(groupMembers).where(eq(groupMembers.groupId, g.id))
    if (g.status === 'draft' && n >= MIN_PARTICIPANTS) await tx.update(groups).set({ status: 'open', updatedAt: new Date() }).where(eq(groups.id, g.id))
    await tx.insert(notifications).values({ userId: g.organizerId, type: 'participant_joined', title: 'Someone joined your group', body: `${displayName} joined ${g.name}.`, data: { groupId: g.id } })
    return { groupId: g.id }
  })

  if (newGuestToken) {
    setCookie(c, GUEST_COOKIE, newGuestToken, { httpOnly: true, secure: isProd(c.env), sameSite: 'Lax', path: '/api', maxAge: GUEST_DAYS * 86_400 })
  }
  return c.json({ groupId: result.groupId })
})

export default r
