import { and, count, eq } from 'drizzle-orm'
import { HTTPException } from 'hono/http-exception'
import type { z } from 'zod'
import type { Db } from '../db'
import { assignments, groupMembers, wishlistItems, wishlists } from '../../../database/schema'
import { sharedGiftsFor } from './shop'
import { WISHLIST_MAX_ITEMS, type wishlistItemSchema } from '../validation'

type ItemInput = z.infer<typeof wishlistItemSchema>
type Item = typeof wishlistItems.$inferSelect

/** Owner-facing shape. Reservation data is deliberately absent: it would spoil the surprise. */
const ownerView = (i: Item) => ({ id: i.id, title: i.title, description: i.description, url: i.url, estimatedPrice: i.estimatedPrice, priority: i.priority, category: i.category })

async function listIdFor(db: Db, memberId: string, groupId: string): Promise<string> {
  await db.insert(wishlists).values({ ownerMemberId: memberId, groupId }).onConflictDoNothing()
  const [w] = await db.select({ id: wishlists.id }).from(wishlists).where(and(eq(wishlists.ownerMemberId, memberId), eq(wishlists.groupId, groupId)))
  return w.id
}

export async function listMine(db: Db, memberId: string, groupId: string) {
  const id = await listIdFor(db, memberId, groupId)
  const items = await db.select().from(wishlistItems).where(eq(wishlistItems.wishlistId, id)).orderBy(wishlistItems.createdAt)
  return items.map(ownerView)
}

export async function addItem(db: Db, memberId: string, groupId: string, input: ItemInput) {
  const listId = await listIdFor(db, memberId, groupId)
  return db.transaction(async (tx) => {
    // Serialize concurrent adds for the same list so the cap holds.
    await tx.select({ id: wishlists.id }).from(wishlists).where(eq(wishlists.id, listId)).for('update')
    const [{ n }] = await tx.select({ n: count() }).from(wishlistItems).where(eq(wishlistItems.wishlistId, listId))
    if (n >= WISHLIST_MAX_ITEMS) throw new HTTPException(409, { message: `A wishlist can hold up to ${WISHLIST_MAX_ITEMS} items.` })
    const [row] = await tx.insert(wishlistItems).values({ wishlistId: listId, ...input }).returning()
    return ownerView(row)
  })
}

export async function updateItem(db: Db, memberId: string, groupId: string, itemId: string, input: ItemInput) {
  const listId = await listIdFor(db, memberId, groupId)
  const [row] = await db.update(wishlistItems).set({ ...input, updatedAt: new Date() }).where(and(eq(wishlistItems.id, itemId), eq(wishlistItems.wishlistId, listId))).returning()
  if (!row) throw new HTTPException(404, { message: 'Item not found.' })
  return ownerView(row)
}

export async function deleteItem(db: Db, memberId: string, groupId: string, itemId: string) {
  const listId = await listIdFor(db, memberId, groupId)
  const gone = await db.delete(wishlistItems).where(and(eq(wishlistItems.id, itemId), eq(wishlistItems.wishlistId, listId))).returning({ id: wishlistItems.id })
  if (!gone.length) throw new HTTPException(404, { message: 'Item not found.' })
}

/** The giver's receiver, resolved from the stored assignment. Null when no draw exists for this member. */
async function receiverOf(db: Db, groupId: string, giverId: string): Promise<string | null> {
  const [a] = await db.select({ receiverId: assignments.receiverId }).from(assignments).where(and(eq(assignments.groupId, groupId), eq(assignments.giverId, giverId)))
  return a?.receiverId ?? null
}

export async function listForGiver(db: Db, groupId: string, giverId: string) {
  const receiverId = await receiverOf(db, groupId, giverId)
  if (!receiverId) throw new HTTPException(404, { message: 'No match yet.' })
  const listId = await listIdFor(db, receiverId, groupId)
  const items = await db.select().from(wishlistItems).where(eq(wishlistItems.wishlistId, listId)).orderBy(wishlistItems.createdAt)
  return items.map((i) => ({ ...ownerView(i), reserved: i.reservedByMemberId !== null }))
}

/** Everything the giver may see about their receiver: the group wishlist plus shop gifts the receiver chose to share. */
export async function giverView(db: Db, groupId: string, giverId: string) {
  const items = await listForGiver(db, groupId, giverId)
  const receiverId = (await receiverOf(db, groupId, giverId))!
  const [rm] = await db.select({ userId: groupMembers.userId }).from(groupMembers).where(and(eq(groupMembers.id, receiverId), eq(groupMembers.groupId, groupId)))
  // Shop gifts appear only if the receiver switched sharing on. Which giver is asking is never recorded or returned.
  const shop = await sharedGiftsFor(db, rm?.userId ?? null)
  return { items, shopGifts: shop.items, shopShared: shop.shared }
}

export async function setReserved(db: Db, groupId: string, giverId: string, itemId: string, reserved: boolean) {
  const receiverId = await receiverOf(db, groupId, giverId)
  if (!receiverId) throw new HTTPException(404, { message: 'No match yet.' })
  const listId = await listIdFor(db, receiverId, groupId)
  const [row] = await db.update(wishlistItems).set({ reservedByMemberId: reserved ? giverId : null, updatedAt: new Date() })
    .where(and(eq(wishlistItems.id, itemId), eq(wishlistItems.wishlistId, listId))).returning({ id: wishlistItems.id })
  if (!row) throw new HTTPException(404, { message: 'Item not found.' })
}
