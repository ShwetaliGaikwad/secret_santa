import { and, eq, isNotNull, isNull } from 'drizzle-orm'
import { HTTPException } from 'hono/http-exception'
import type { Db } from '../db'
import { assignments, auditLogs, companyEvent, drawSessions, employees, exclusions, groupMembers, groups, messages, notifications, wishlistItems, wishlists } from '../../../database/schema'
import { computeDraw, validateDraw } from '../algorithms/matching'
import { MIN_PARTICIPANTS } from '../validation'
import { resolveFixedPairs, type FixedRule } from './fixedAssignments'

export const DRAW_ALGORITHM = 'bipartite-random-v1'

/**
 * Runs the draw exactly once per group.
 *
 * - The group row is locked FOR UPDATE, so concurrent requests serialize; the
 *   loser sees the finished draw and returns `alreadyDrawn: true` without touching it.
 * - The unique index on draw_sessions(group_id) is a second line of defence.
 * - Nothing in the return value reveals who was matched with whom.
 */
export interface DrawOptions {
  /** Server-side fixed rules (from secrets). Only consulted for the company event; never returned or logged. */
  fixedRules?: FixedRule[]
  /** Set only by the administrator route after it has verified the admin and the typed confirmation. */
  companyAuthorized?: boolean
}

const CONFIG_ERROR = 'Required draw configuration could not be validated.'

export async function runDraw(db: Db, groupId: string, organizerId: string, opts: DrawOptions = {}): Promise<{ alreadyDrawn: boolean }> {
  return db.transaction(async (tx) => {
    const [g] = await tx.select().from(groups).where(eq(groups.id, groupId)).for('update')
    if (!g || g.organizerId !== organizerId) throw new HTTPException(404, { message: 'Group not found.' })

    const [existing] = await tx.select({ id: drawSessions.id }).from(drawSessions).where(eq(drawSessions.groupId, groupId))
    if (existing || g.status === 'draw_completed' || g.status === 'completed') return { alreadyDrawn: true }
    if (g.status === 'cancelled') throw new HTTPException(409, { message: 'This group was cancelled.' })

    const members = await tx.select().from(groupMembers).where(eq(groupMembers.groupId, groupId))
    // The company event can only be drawn through the administrator path, where the fixed rules are applied.
    const [company] = await tx.select().from(companyEvent).where(eq(companyEvent.groupId, groupId))
    let forced: { giverId: string; receiverId: string }[] = []
    if (company) {
      if (!opts.companyAuthorized) throw new HTTPException(403, { message: 'Use the administrator dashboard to run this draw.' })
      if (!company.listComplete) throw new HTTPException(409, { message: 'Mark the employee list as complete before drawing.' })
      const dir = await tx.select({ id: employees.id, name: employees.name }).from(employees).where(eq(employees.ownerId, company.adminUserId))
      // Nobody can be left out: every person on the employee list must have joined before the draw is final.
      const joined = new Set(members.map((m) => m.employeeId).filter(Boolean))
      const waiting = dir.filter((e) => !joined.has(e.id)).length
      if (waiting > 0) throw new HTTPException(409, { message: `${waiting} ${waiting === 1 ? 'person has' : 'people have'} not joined yet. Everyone on the employee list must join before the draw.` })
      const pairs = members.every((m) => m.employeeId) ? resolveFixedPairs(opts.fixedRules ?? [], dir, members) : null
      if (!pairs) throw new HTTPException(422, { message: CONFIG_ERROR })
      forced = pairs
    }
    if (members.length < MIN_PARTICIPANTS) throw new HTTPException(409, { message: `Add at least ${MIN_PARTICIPANTS} participants before drawing.` })
    const rules = await tx.select().from(exclusions).where(eq(exclusions.groupId, groupId))

    const input = { memberIds: members.map((m) => m.id), exclusions: rules.map((e) => [e.giverId, e.receiverId] as const), forced, noMirror: forced }
    const result = computeDraw(input)
    if (!result.ok && company) throw new HTTPException(422, { message: result.reason === 'invalid_fixed' ? CONFIG_ERROR : 'A valid draw is not possible with the current participants and rules.' })
    if (!result.ok) {
      const names = result.blockedGiverIds.map((id) => members.find((m) => m.id === id)?.displayName).filter(Boolean).join(', ')
      throw new HTTPException(422, { message: `These rules make a valid draw impossible${names ? ` (check the rules for ${names})` : ''}. Remove some exclusions and try again.` })
    }
    if (!validateDraw(input, result.pairs)) throw new HTTPException(500, { message: 'Draw validation failed.' })

    const now = new Date()
    const [session] = await tx.insert(drawSessions).values({ groupId, status: 'finalized', algorithm: DRAW_ALGORITHM, createdBy: organizerId, finalizedAt: now }).returning()
    await tx.insert(assignments).values(result.pairs.map((p) => ({ drawSessionId: session.id, groupId, giverId: p.giverId, receiverId: p.receiverId })))
    await tx.update(groups).set({ status: 'draw_completed', updatedAt: now }).where(eq(groups.id, groupId))

    const toNotify = members.filter((m) => m.userId || m.guestSessionId)
    if (toNotify.length) {
      await tx.insert(notifications).values(toNotify.map((m) => ({
        userId: m.userId, guestSessionId: m.guestSessionId, type: 'draw_completed' as const,
        title: 'Your Secret Santa match is ready', body: `The draw for ${g.name} is done. Open it to reveal who you are gifting.`, data: { groupId },
      })))
    }
    await tx.insert(auditLogs).values({ groupId, actorUserId: organizerId, action: 'draw.completed', metadata: { participants: members.length } })
    return { alreadyDrawn: false }
  })
}

/** The single receiver a member is gifting to; never anyone else's assignment. */
export async function getMyAssignment(db: Db, groupId: string, memberId: string) {
  const [row] = await db.select({ name: groupMembers.displayName, avatar: groupMembers.avatar })
    .from(assignments)
    .innerJoin(groupMembers, eq(groupMembers.id, assignments.receiverId))
    .where(and(eq(assignments.groupId, groupId), eq(assignments.giverId, memberId)))
  return row ?? null
}

/**
 * Authorized reset: removes the finalized draw so it can be run again. Everything derived from the old assignments
 * (private threads, reservations) goes with it. Only called from the administrator route after typed confirmation.
 */
export async function resetDraw(db: Db, groupId: string, adminUserId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [g] = await tx.select().from(groups).where(eq(groups.id, groupId)).for('update')
    if (!g || g.organizerId !== adminUserId) throw new HTTPException(404, { message: 'Group not found.' })
    await tx.delete(drawSessions).where(eq(drawSessions.groupId, groupId)) // assignments cascade
    await tx.delete(messages).where(eq(messages.groupId, groupId))
    const lists = await tx.select({ id: wishlists.id }).from(wishlists).where(eq(wishlists.groupId, groupId))
    for (const l of lists) await tx.update(wishlistItems).set({ reservedByMemberId: null }).where(eq(wishlistItems.wishlistId, l.id))
    // Placeholders made for not-yet-joined people when spinning began go away too; real members stay.
    await tx.delete(groupMembers).where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.status, 'invited'), isNull(groupMembers.userId), isNull(groupMembers.guestSessionId), isNotNull(groupMembers.employeeId)))
    await tx.update(groups).set({ status: 'open', updatedAt: new Date() }).where(eq(groups.id, groupId))
    await tx.insert(auditLogs).values({ groupId, actorUserId: adminUserId, action: 'draw.reset', metadata: {} })
  })
}
