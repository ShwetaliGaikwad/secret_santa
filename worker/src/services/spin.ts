import { and, eq, inArray, sql } from 'drizzle-orm'
import { HTTPException } from 'hono/http-exception'
import type { Db } from '../db'
import { assignments, auditLogs, companyEvent, drawSessions, employees, groupMembers, groups } from '../../../database/schema'
import { computeDraw, validateDraw } from '../algorithms/matching'
import { resolveFixedPairs, type FixedRule } from './fixedAssignments'

export const SPIN_ALGORITHM = 'spin-incremental-v1'
const CONFIG_ERROR = 'Required draw configuration could not be validated.'

/**
 * The spin IS the draw. When a person spins for the first time, the server picks their receiver and stores it for good.
 *
 * - Each pick comes from one complete valid matching that already contains everything fixed so far (the two private
 *   fixed pairs plus every earlier spin). So a valid match always exists for everyone who has not spun yet.
 * - Nobody gets themselves or someone already picked, and the fixed pairs are never mirrored.
 * - The group row is locked FOR UPDATE, so two spins at once are handled one after the other.
 * - A second spin returns the stored result and never changes it.
 * - Nothing here returns or logs anyone's name except the spinner's own receiver, and only to the spinner.
 *
 * Everyone on the employee list is a possible receiver from the start, so the first time anybody spins the list of
 * "not joined yet" people is added to the group as placeholders (status invited, no session). Joining later attaches
 * a session to the placeholder. Placeholders count as NOT joined everywhere.
 */
export async function spinForMember(db: Db, groupId: string, memberId: string, fixedRules: FixedRule[] | null): Promise<{ receiverId: string; alreadySpun: boolean }> {
  return db.transaction(async (tx) => {
    const [g] = await tx.select().from(groups).where(eq(groups.id, groupId)).for('update')
    if (!g) throw new HTTPException(404, { message: 'Group not found.' })
    const [company] = await tx.select().from(companyEvent).where(eq(companyEvent.groupId, groupId))
    if (!company) throw new HTTPException(404, { message: 'Group not found.' })
    if (g.status !== 'open') throw new HTTPException(409, { message: 'This event is closed.' })

    const [me] = await tx.select().from(groupMembers).where(and(eq(groupMembers.id, memberId), eq(groupMembers.groupId, groupId)))
    if (!me || !me.employeeId) throw new HTTPException(404, { message: 'You are not a participant in this event.' })

    const [done] = await tx.select({ receiverId: assignments.receiverId }).from(assignments).where(and(eq(assignments.groupId, groupId), eq(assignments.giverId, memberId)))
    if (done) return { receiverId: done.receiverId, alreadySpun: true }

    if (!company.listComplete) throw new HTTPException(409, { message: 'The organizer has not finished the employee list yet.' })
    if (!fixedRules) throw new HTTPException(422, { message: CONFIG_ERROR })

    // Everyone on the employee list becomes a possible receiver, joined or not.
    const dir = await tx.select({ id: employees.id, name: employees.name }).from(employees).where(eq(employees.ownerId, company.adminUserId))
    const have = new Set((await tx.select({ e: groupMembers.employeeId }).from(groupMembers).where(eq(groupMembers.groupId, groupId))).map((m) => m.e))
    const missing = dir.filter((e) => !have.has(e.id))
    if (missing.length) await tx.insert(groupMembers).values(missing.map((e) => ({ groupId, employeeId: e.id, displayName: e.name, status: 'invited' as const }))).onConflictDoNothing()

    const members = await tx.select().from(groupMembers).where(eq(groupMembers.groupId, groupId))
    if (members.length < 3 || members.some((m) => !m.employeeId)) throw new HTTPException(422, { message: CONFIG_ERROR })
    const fixed = resolveFixedPairs(fixedRules, dir, members)
    if (!fixed) throw new HTTPException(422, { message: CONFIG_ERROR })

    // A draw session holds the assignments. It is created by the first spin.
    let [session] = await tx.select().from(drawSessions).where(eq(drawSessions.groupId, groupId))
    if (!session) {
      ;[session] = await tx.insert(drawSessions).values({ groupId, status: 'finalized', algorithm: SPIN_ALGORITHM, createdBy: g.organizerId, finalizedAt: new Date() }).returning()
    }
    const existing = await tx.select({ giverId: assignments.giverId, receiverId: assignments.receiverId }).from(assignments).where(eq(assignments.groupId, groupId))

    const forcedByGiver = new Map<string, string>()
    for (const p of existing) forcedByGiver.set(p.giverId, p.receiverId)
    for (const p of fixed) {
      const prior = forcedByGiver.get(p.giverId)
      if (prior && prior !== p.receiverId) throw new HTTPException(409, { message: 'The private configuration changed after spinning began. Ask the organizer.' })
      forcedByGiver.set(p.giverId, p.receiverId)
    }
    const forced = [...forcedByGiver].map(([giverId, receiverId]) => ({ giverId, receiverId }))
    const input = { memberIds: members.map((m) => m.id), exclusions: [] as (readonly [string, string])[], forced, noMirror: fixed }
    const result = computeDraw(input)
    if (!result.ok) throw new HTTPException(422, { message: result.reason === 'invalid_fixed' ? CONFIG_ERROR : 'A valid match is not possible right now. Ask the organizer.' })
    if (!validateDraw(input, result.pairs)) throw new HTTPException(500, { message: 'Draw validation failed.' })
    const mine = result.pairs.find((p) => p.giverId === memberId)
    if (!mine) throw new HTTPException(500, { message: 'Draw validation failed.' })

    await tx.insert(assignments).values({ drawSessionId: session.id, groupId, giverId: memberId, receiverId: mine.receiverId })
    await tx.insert(auditLogs).values({ groupId, actorUserId: null, action: 'spin.assigned', metadata: {} })
    return { receiverId: mine.receiverId, alreadySpun: false }
  })
}

/** Counts only: how many people have spun, how many have joined, how many are on the list. Never who got whom. */
export async function spinProgress(db: Db, groupId: string, adminUserId: string) {
  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(employees).where(eq(employees.ownerId, adminUserId))
  const [{ joined }] = await db.select({ joined: sql<number>`count(*)::int` }).from(groupMembers).where(and(eq(groupMembers.groupId, groupId), inArray(groupMembers.status, ['joined', 'guest'])))
  const [{ spun }] = await db.select({ spun: sql<number>`count(*)::int` }).from(assignments).where(eq(assignments.groupId, groupId))
  return { total, joined, spun }
}
