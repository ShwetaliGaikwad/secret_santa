import { and, asc, desc, eq, gte, ilike, lt, or, sql, count, inArray } from 'drizzle-orm'
import { HTTPException } from 'hono/http-exception'
import type { Db } from '../db'
import { giftCatalogue, giftFavourites, profiles, user } from '../../../database/schema'
import { budgetKeyFor, FAVOURITES_MAX, SHOP_BUDGETS } from '../data/shop'

export interface ShopQuery {
  q?: string
  category?: string
  budget?: string
  interests: string[]
  sort: 'featured' | 'price_asc' | 'price_desc' | 'name'
  minPrice?: number
  maxPrice?: number
}

type Gift = typeof giftCatalogue.$inferSelect
export const present = (g: Gift, favourite: boolean) => ({
  id: g.id, slug: g.slug, name: g.name, description: g.description, category: g.category, interests: g.interests,
  price: g.price, budget: budgetKeyFor(g.price), imageUrl: g.imageUrl, productUrl: g.productUrl,
  // Always an estimate unless a merchant price has been checked.
  priceVerified: g.priceVerified, favourite,
})

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (m) => `\\${m}`)

export async function listGifts(db: Db, userId: string | null, q: ShopQuery) {
  const conds = [sql`${giftCatalogue.slug} is not null`]
  if (q.q?.trim()) { const like = `%${escapeLike(q.q.trim())}%`; conds.push(or(ilike(giftCatalogue.name, like), ilike(giftCatalogue.description, like))!) }
  if (q.category && q.category !== 'all') conds.push(eq(giftCatalogue.category, q.category))
  const b = SHOP_BUDGETS.find((x) => x.key === q.budget)
  if (b) { conds.push(gte(giftCatalogue.price, b.min), lt(giftCatalogue.price, b.max)) }
  if (q.minPrice !== undefined) conds.push(gte(giftCatalogue.price, q.minPrice))
  if (q.maxPrice !== undefined) conds.push(lt(giftCatalogue.price, q.maxPrice + 1))
  // Any-of interest match.
  if (q.interests.length) conds.push(sql`${giftCatalogue.interests} && ${sql.raw(`ARRAY[${q.interests.map((i) => `'${i.replace(/'/g, "''")}'`).join(',')}]::text[]`)}`)
  const order = q.sort === 'price_asc' ? [asc(giftCatalogue.price), asc(giftCatalogue.name)] : q.sort === 'price_desc' ? [desc(giftCatalogue.price), asc(giftCatalogue.name)] : q.sort === 'name' ? [asc(giftCatalogue.name)] : [asc(giftCatalogue.category), asc(giftCatalogue.name)]
  const rows = await db.select().from(giftCatalogue).where(and(...conds)).orderBy(...order)
  const favs = userId && rows.length ? new Set((await db.select({ g: giftFavourites.giftId }).from(giftFavourites).where(and(eq(giftFavourites.userId, userId), inArray(giftFavourites.giftId, rows.map((r) => r.id))))).map((f) => f.g)) : new Set<string>()
  return rows.map((r) => present(r, favs.has(r.id)))
}

export async function getGift(db: Db, userId: string | null, slug: string) {
  const [g] = await db.select().from(giftCatalogue).where(eq(giftCatalogue.slug, slug))
  if (!g) throw new HTTPException(404, { message: 'Gift not found.' })
  const fav = userId ? (await db.select({ id: giftFavourites.id }).from(giftFavourites).where(and(eq(giftFavourites.userId, userId), eq(giftFavourites.giftId, g.id)))).length > 0 : false
  return present(g, fav)
}

export async function listFavourites(db: Db, userId: string) {
  const rows = await db.select({ g: giftCatalogue }).from(giftFavourites).innerJoin(giftCatalogue, eq(giftCatalogue.id, giftFavourites.giftId)).where(eq(giftFavourites.userId, userId)).orderBy(desc(giftFavourites.createdAt))
  const items = rows.map((r) => present(r.g, true))
  return { items, total: items.reduce((n, i) => n + i.price, 0) }
}

export async function addFavourite(db: Db, userId: string, giftId: string) {
  const [g] = await db.select({ id: giftCatalogue.id }).from(giftCatalogue).where(eq(giftCatalogue.id, giftId))
  if (!g) throw new HTTPException(404, { message: 'Gift not found.' })
  await db.transaction(async (tx) => {
    // Lock the user row so concurrent adds cannot exceed the cap.
    await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for('update')
    const [{ n }] = await tx.select({ n: count() }).from(giftFavourites).where(eq(giftFavourites.userId, userId))
    const [already] = await tx.select({ id: giftFavourites.id }).from(giftFavourites).where(and(eq(giftFavourites.userId, userId), eq(giftFavourites.giftId, giftId)))
    if (already) return
    if (n >= FAVOURITES_MAX) throw new HTTPException(409, { message: `Your wishlist can hold up to ${FAVOURITES_MAX} gifts.` })
    await tx.insert(giftFavourites).values({ userId, giftId }).onConflictDoNothing()
  })
}

export async function removeFavourite(db: Db, userId: string, giftId: string) {
  await db.delete(giftFavourites).where(and(eq(giftFavourites.userId, userId), eq(giftFavourites.giftId, giftId)))
}

export async function getShare(db: Db, userId: string) {
  const [p] = await db.select({ s: profiles.shareWishlist }).from(profiles).where(eq(profiles.userId, userId))
  return p?.s ?? false
}

export async function setShare(db: Db, userId: string, share: boolean) {
  const [u] = await db.select({ name: user.name }).from(user).where(eq(user.id, userId))
  if (!u) throw new HTTPException(404, { message: 'Account not found.' })
  await db.insert(profiles).values({ userId, displayName: u.name || 'Santa friend', shareWishlist: share })
    .onConflictDoUpdate({ target: profiles.userId, set: { shareWishlist: share, updatedAt: new Date() } })
}

/** Shared shop gifts of a receiver, only when they consented. Never reveals who is asking. */
export async function sharedGiftsFor(db: Db, receiverUserId: string | null) {
  if (!receiverUserId || !(await getShare(db, receiverUserId))) return { shared: false, items: [] as ReturnType<typeof present>[] }
  return { shared: true, items: (await listFavourites(db, receiverUserId)).items }
}
