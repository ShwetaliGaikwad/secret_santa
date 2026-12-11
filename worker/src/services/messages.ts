import { and, count, desc, eq, isNull, sql } from 'drizzle-orm'
import { HTTPException } from 'hono/http-exception'
import type { Db } from '../db'
import { assignments, groupMembers, messages, notifications } from '../../../database/schema'

export type Thread = 'to-recipient' | 'from-santa'
export const MAX_THREAD_MESSAGES = 200

interface Resolved { giverId: string; receiverId: string; iAmGiver: boolean }

/**
 * Maps "my side of the conversation" onto the stored giver/receiver pair using the
 * server-side assignment. Clients never supply member ids, so nobody can address
 * a thread they are not part of.
 */
export async function resolveThread(db: Db, groupId: string, meId: string, thread: Thread): Promise<Resolved> {
  const iAmGiver = thread === 'to-recipient'
  const [a] = await db.select({ giverId: assignments.giverId, receiverId: assignments.receiverId }).from(assignments)
    .where(and(eq(assignments.groupId, groupId), iAmGiver ? eq(assignments.giverId, meId) : eq(assignments.receiverId, meId)))
  if (!a) throw new HTTPException(404, { message: 'No conversation yet.' })
  return { ...a, iAmGiver }
}

const shape = (m: typeof messages.$inferSelect, iAmGiver: boolean) => ({
  id: m.id, mine: (m.senderIsGiver === 1) === iAmGiver, body: m.body, reaction: m.reaction, createdAt: m.createdAt,
})

/** Returns the thread and marks the other side's messages as read. */
export async function readThread(db: Db, groupId: string, meId: string, thread: Thread) {
  const t = await resolveThread(db, groupId, meId, thread)
  const theirs = t.iAmGiver ? 0 : 1
  await db.update(messages).set({ readAt: new Date() }).where(and(
    eq(messages.groupId, groupId), eq(messages.giverId, t.giverId), eq(messages.receiverId, t.receiverId), eq(messages.senderIsGiver, theirs), isNull(messages.readAt)))
  const rows = await db.select().from(messages)
    .where(and(eq(messages.groupId, groupId), eq(messages.giverId, t.giverId), eq(messages.receiverId, t.receiverId)))
    .orderBy(desc(messages.createdAt)).limit(MAX_THREAD_MESSAGES)
  return rows.reverse().map((m) => shape(m, t.iAmGiver))
}

export async function sendMessage(db: Db, groupId: string, meId: string, thread: Thread, body: string) {
  const t = await resolveThread(db, groupId, meId, thread)
  return db.transaction(async (tx) => {
    const [{ n }] = await tx.select({ n: count() }).from(messages)
      .where(and(eq(messages.groupId, groupId), eq(messages.giverId, t.giverId), eq(messages.receiverId, t.receiverId)))
    if (n >= 1000) throw new HTTPException(429, { message: 'This conversation is full.' })
    const [row] = await tx.insert(messages).values({ groupId, giverId: t.giverId, receiverId: t.receiverId, senderIsGiver: t.iAmGiver ? 1 : 0, body }).returning()

    // Notify the other side without naming the sender; one unread notice per group avoids spam.
    const otherId = t.iAmGiver ? t.receiverId : t.giverId
    const [other] = await tx.select({ userId: groupMembers.userId, guestSessionId: groupMembers.guestSessionId }).from(groupMembers).where(eq(groupMembers.id, otherId))
    if (other && (other.userId || other.guestSessionId)) {
      const who = other.userId ? eq(notifications.userId, other.userId) : eq(notifications.guestSessionId, other.guestSessionId!)
      const [open] = await tx.select({ id: notifications.id }).from(notifications)
        .where(and(who, eq(notifications.type, 'new_message'), isNull(notifications.readAt), sql`${notifications.data}->>'groupId' = ${groupId}`)).limit(1)
      if (!open) {
        await tx.insert(notifications).values({
          userId: other.userId, guestSessionId: other.guestSessionId, type: 'new_message',
          title: t.iAmGiver ? 'A message from your Secret Santa' : 'A reply from your gift recipient',
          body: 'Open the group to read it.', data: { groupId, thread: t.iAmGiver ? 'from-santa' : 'to-recipient' },
        })
      }
    }
    return shape(row, t.iAmGiver)
  })
}

export async function react(db: Db, groupId: string, meId: string, thread: Thread, messageId: string, reaction: string | null) {
  const t = await resolveThread(db, groupId, meId, thread)
  // Reactions apply to the OTHER side's messages only.
  const theirs = t.iAmGiver ? 0 : 1
  const [row] = await db.update(messages).set({ reaction }).where(and(
    eq(messages.id, messageId), eq(messages.groupId, groupId), eq(messages.giverId, t.giverId), eq(messages.receiverId, t.receiverId), eq(messages.senderIsGiver, theirs))).returning({ id: messages.id })
  if (!row) throw new HTTPException(404, { message: 'Message not found.' })
}

/** Unread counts for both of my conversations; null when that side does not exist. */
export async function unreadSummary(db: Db, groupId: string, meId: string) {
  const count_ = async (giver: boolean) => {
    const [a] = await db.select({ g: assignments.giverId, r: assignments.receiverId }).from(assignments)
      .where(and(eq(assignments.groupId, groupId), giver ? eq(assignments.giverId, meId) : eq(assignments.receiverId, meId)))
    if (!a) return null
    const [{ n }] = await db.select({ n: count() }).from(messages).where(and(
      eq(messages.groupId, groupId), eq(messages.giverId, a.g), eq(messages.receiverId, a.r), eq(messages.senderIsGiver, giver ? 0 : 1), isNull(messages.readAt)))
    return n
  }
  return { 'to-recipient': await count_(true), 'from-santa': await count_(false) }
}

