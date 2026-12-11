import { and, count, desc, eq } from 'drizzle-orm'
import { HTTPException } from 'hono/http-exception'
import type { Db } from '../db'
import { assignments, giftPreferences, notifications, organizerMessages, personalNotes, groupMembers } from '../../../database/schema'
import { NOTES_MAX } from '../validation'

/** What a participant may see about their own submission. Admin-only fields (read state) are left out. */
const mineView = (m: typeof organizerMessages.$inferSelect) => ({ id: m.id, kind: m.kind, body: m.body, status: m.status, response: m.response, respondedAt: m.respondedAt, createdAt: m.createdAt })

export async function listMyMessages(db: Db, memberId: string) {
  const rows = await db.select().from(organizerMessages).where(eq(organizerMessages.memberId, memberId)).orderBy(desc(organizerMessages.createdAt))
  return rows.map(mineView)
}

export async function sendMessage(db: Db, groupId: string, memberId: string, kind: string, body: string) {
  const [{ n }] = await db.select({ n: count() }).from(organizerMessages).where(eq(organizerMessages.memberId, memberId))
  if (n >= 200) throw new HTTPException(429, { message: 'You have sent a lot of messages. Please wait for a reply.' })
  const [row] = await db.insert(organizerMessages).values({ groupId, memberId, kind, body }).returning()
  return mineView(row)
}

// ---------- Personal notes: private to the owner ----------
const noteView = (n: typeof personalNotes.$inferSelect) => ({ id: n.id, body: n.body, shared: !!n.sharedAt, sharedAt: n.sharedAt, updatedAt: n.updatedAt, createdAt: n.createdAt })

export async function listNotes(db: Db, memberId: string) {
  return (await db.select().from(personalNotes).where(eq(personalNotes.memberId, memberId)).orderBy(desc(personalNotes.updatedAt))).map(noteView)
}
export async function addNote(db: Db, memberId: string, body: string) {
  const [{ n }] = await db.select({ n: count() }).from(personalNotes).where(eq(personalNotes.memberId, memberId))
  if (n >= NOTES_MAX) throw new HTTPException(409, { message: `You can keep up to ${NOTES_MAX} notes.` })
  const [row] = await db.insert(personalNotes).values({ memberId, body }).returning()
  return noteView(row)
}
/** Ownership is part of the WHERE clause: another member's id simply finds nothing (no IDOR). */
export async function updateNote(db: Db, memberId: string, noteId: string, body: string) {
  const [row] = await db.update(personalNotes).set({ body, updatedAt: new Date() }).where(and(eq(personalNotes.id, noteId), eq(personalNotes.memberId, memberId))).returning()
  if (!row) throw new HTTPException(404, { message: 'Note not found.' })
  return noteView(row)
}
export async function deleteNote(db: Db, memberId: string, noteId: string) {
  const rows = await db.delete(personalNotes).where(and(eq(personalNotes.id, noteId), eq(personalNotes.memberId, memberId))).returning({ id: personalNotes.id })
  if (!rows.length) throw new HTTPException(404, { message: 'Note not found.' })
}
/** Sharing sends a one-time COPY to the organizer. The note itself stays private and later edits are not shared. */
export async function shareNote(db: Db, groupId: string, memberId: string, noteId: string) {
  return db.transaction(async (tx) => {
    const [note] = await tx.select().from(personalNotes).where(and(eq(personalNotes.id, noteId), eq(personalNotes.memberId, memberId)))
    if (!note) throw new HTTPException(404, { message: 'Note not found.' })
    await tx.insert(organizerMessages).values({ groupId, memberId, kind: 'shared_note', body: note.body })
    const [row] = await tx.update(personalNotes).set({ sharedAt: new Date() }).where(eq(personalNotes.id, noteId)).returning()
    return noteView(row)
  })
}

// ---------- Gift preferences ----------
const prefView = (p: typeof giftPreferences.$inferSelect | undefined) => ({
  categories: p?.categories ?? '', hobbies: p?.hobbies ?? '', colours: p?.colours ?? '', preferences: p?.preferences ?? '',
  specialRequests: p?.specialRequests ?? '', importantInfo: p?.importantInfo ?? '', productLink: p?.productLink ?? null,
  shareWithGiver: p?.shareWithGiver ?? true, saved: !!p, updatedAt: p?.updatedAt ?? null,
})
export async function getMyPreferences(db: Db, memberId: string) {
  const [p] = await db.select().from(giftPreferences).where(eq(giftPreferences.memberId, memberId))
  return prefView(p)
}
export async function savePreferences(db: Db, memberId: string, input: Omit<typeof giftPreferences.$inferInsert, 'id' | 'memberId' | 'updatedAt'>) {
  const [p] = await db.insert(giftPreferences).values({ ...input, memberId }).onConflictDoUpdate({ target: giftPreferences.memberId, set: { ...input, updatedAt: new Date() } }).returning()
  return prefView(p)
}

/**
 * The giver's recipient preferences, resolved from the stored assignment. It returns the preference fields only:
 * never an id, a name or anything that identifies the giver, and nothing at all unless the recipient allowed sharing.
 */
export async function recipientPreferences(db: Db, groupId: string, giverMemberId: string) {
  const [a] = await db.select({ receiverId: assignments.receiverId }).from(assignments).where(and(eq(assignments.groupId, groupId), eq(assignments.giverId, giverMemberId)))
  if (!a) throw new HTTPException(404, { message: 'No match yet.' })
  const [p] = await db.select().from(giftPreferences).where(eq(giftPreferences.memberId, a.receiverId))
  if (!p || !p.shareWithGiver) return { available: false as const }
  const v = prefView(p)
  return { available: true as const, categories: v.categories, hobbies: v.hobbies, colours: v.colours, preferences: v.preferences, specialRequests: v.specialRequests, importantInfo: v.importantInfo, productLink: v.productLink }
}

/** Tells a participant their organizer replied. Goes to the member's own account or guest session only. */
export async function notifyReply(db: Db, memberId: string) {
  const [m] = await db.select({ userId: groupMembers.userId, guestSessionId: groupMembers.guestSessionId }).from(groupMembers).where(eq(groupMembers.id, memberId))
  if (!m) return
  await db.insert(notifications).values({ userId: m.userId, guestSessionId: m.guestSessionId, type: 'new_message', title: 'The organizer replied to your message', body: 'Open Messages to the organizer to read it.', data: {} })
}
