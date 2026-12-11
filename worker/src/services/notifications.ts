import { and, count, desc, eq, inArray, isNull } from 'drizzle-orm'
import { HTTPException } from 'hono/http-exception'
import type { Db } from '../db'
import { auditLogs, groupMembers, groups, notifications } from '../../../database/schema'
import type { Principal } from '../utils/access'

const owner = (p: Principal) => (p.kind === 'user' ? eq(notifications.userId, p.userId) : eq(notifications.guestSessionId, p.guestSessionId))

export async function listNotifications(db: Db, p: Principal) {
  const rows = await db.select().from(notifications).where(owner(p)).orderBy(desc(notifications.createdAt)).limit(50)
  const [{ n }] = await db.select({ n: count() }).from(notifications).where(and(owner(p), isNull(notifications.readAt)))
  return { unread: n, items: rows.map((r) => ({ id: r.id, type: r.type, title: r.title, body: r.body, groupId: typeof r.data.groupId === 'string' ? r.data.groupId : null, read: !!r.readAt, createdAt: r.createdAt })) }
}

export async function unreadCount(db: Db, p: Principal) {
  const [{ n }] = await db.select({ n: count() }).from(notifications).where(and(owner(p), isNull(notifications.readAt)))
  return n
}

/** Marks only the caller's own notifications; foreign ids are silently ignored. */
export async function markRead(db: Db, p: Principal, ids?: string[]) {
  const where = ids?.length ? and(owner(p), isNull(notifications.readAt), inArray(notifications.id, ids)) : and(owner(p), isNull(notifications.readAt))
  await db.update(notifications).set({ readAt: new Date() }).where(where)
}

export const REMINDER_COOLDOWN_MS = 24 * 3_600_000

/** In-app reminder to members who have an account or guest session. No email is sent. */
export async function sendReminders(db: Db, groupId: string, organizerId: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const [g] = await tx.select().from(groups).where(eq(groups.id, groupId)).for('update')
    if (!g || g.organizerId !== organizerId) throw new HTTPException(404, { message: 'Group not found.' })
    if (g.status === 'cancelled' || g.status === 'completed') throw new HTTPException(409, { message: 'This group is finished.' })
    const [last] = await tx.select({ at: auditLogs.createdAt }).from(auditLogs).where(and(eq(auditLogs.groupId, groupId), eq(auditLogs.action, 'reminder.sent'))).orderBy(desc(auditLogs.createdAt)).limit(1)
    if (last && now.getTime() - last.at.getTime() < REMINDER_COOLDOWN_MS) throw new HTTPException(429, { message: 'A reminder was already sent in the last 24 hours.' })

    const members = await tx.select().from(groupMembers).where(eq(groupMembers.groupId, groupId))
    const reachable = members.filter((m) => (m.userId || m.guestSessionId) && m.userId !== organizerId)
    const drawn = g.status === 'draw_completed'
    if (reachable.length) {
      await tx.insert(notifications).values(reachable.map((m) => ({
        userId: m.userId, guestSessionId: m.guestSessionId, type: 'exchange_reminder' as const,
        title: drawn ? `Reminder: ${g.name} gift exchange` : `Reminder: join ${g.name}`,
        body: drawn ? `The exchange is on ${g.exchangeDate}. Check your match and wishlist.` : `The exchange is on ${g.exchangeDate}.`, data: { groupId },
      })))
    }
    await tx.insert(auditLogs).values({ groupId, actorUserId: organizerId, action: 'reminder.sent', metadata: { notified: reachable.length } })
    return { notified: reachable.length, notReachable: members.length - reachable.length - (members.some((m) => m.userId === organizerId) ? 1 : 0) }
  })
}

export async function completeExchange(db: Db, groupId: string, organizerId: string) {
  await db.transaction(async (tx) => {
    const [g] = await tx.select().from(groups).where(eq(groups.id, groupId)).for('update')
    if (!g || g.organizerId !== organizerId) throw new HTTPException(404, { message: 'Group not found.' })
    if (g.status === 'completed') return
    if (g.status !== 'draw_completed') throw new HTTPException(409, { message: 'Run the draw before completing the exchange.' })
    await tx.update(groups).set({ status: 'completed', updatedAt: new Date() }).where(eq(groups.id, groupId))
    const members = await tx.select().from(groupMembers).where(eq(groupMembers.groupId, groupId))
    const who = members.filter((m) => m.userId || m.guestSessionId)
    if (who.length) await tx.insert(notifications).values(who.map((m) => ({ userId: m.userId, guestSessionId: m.guestSessionId, type: 'event_completed' as const, title: `${g.name} is complete`, body: 'Thanks for spreading the joy!', data: { groupId } })))
    await tx.insert(auditLogs).values({ groupId, actorUserId: organizerId, action: 'exchange.completed', metadata: {} })
  })
}

