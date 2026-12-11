import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { Hono } from 'hono'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../../worker/src/db'
import type { AppEnv } from '../../worker/src/middleware/context'
import { errorHandler } from '../../worker/src/middleware/errors'
import { assignments, drawSessions, groupMembers, groups, user } from '../../database/schema'
import shopRoutes from '../../worker/src/routes/shop'
import wishlistRoutes from '../../worker/src/routes/wishlist'
import { SHOP_BUDGETS, SHOP_CATEGORIES } from '../../worker/src/data/shop'
import { existsSync } from 'node:fs'

const migration = readdirSync('database/migrations').filter((f) => f.endsWith('.sql')).sort().map((f) => readFileSync(`database/migrations/${f}`, 'utf8')).join('--> statement-breakpoint')

let app: Hono<AppEnv>
let gid: string
const call = (as: string | null, method: string, path: string, body?: unknown) =>
  app.request(`/api${path}`, { method, headers: { ...(as ? { 'x-as': as } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) })
const items = async (qs = '') => ((await (await call('giver', 'GET', `/shop/gifts${qs}`)).json()) as { items: { id: string; slug: string; name: string; price: number; category: string; imageUrl: string; budget: string }[] }).items

beforeEach(async () => {
  const client = new PGlite()
  for (const s of migration.split('--> statement-breakpoint')) if (s.trim()) await client.exec(s)
  const db = drizzle(client) as unknown as Db
  const pg = db as unknown as ReturnType<typeof drizzle>
  const now = new Date()
  for (const id of ['giver', 'receiver', 'other']) await pg.insert(user).values({ id, name: id, email: `${id}@example.com`, emailVerified: true, createdAt: now, updatedAt: now })
  const [g] = await pg.insert(groups).values({ organizerId: 'giver', name: 'S', exchangeDate: '2030-12-24', status: 'draw_completed' }).returning()
  gid = g.id
  const [mg, mr] = await pg.insert(groupMembers).values([
    { groupId: g.id, displayName: 'Giver', userId: 'giver', status: 'joined' },
    { groupId: g.id, displayName: 'Receiver', userId: 'receiver', status: 'joined' },
  ]).returning()
  const [ds] = await pg.insert(drawSessions).values({ groupId: g.id, createdBy: 'giver', status: 'finalized' }).returning()
  await pg.insert(assignments).values({ drawSessionId: ds.id, groupId: g.id, giverId: mg.id, receiverId: mr.id })
  app = new Hono<AppEnv>()
  app.use('*', async (c, next) => { c.set('db', db); const as = c.req.header('x-as'); c.set('principal', as ? { kind: 'user', userId: as } : null); await next() })
  app.route('/api/shop', shopRoutes)
  app.route('/api/groups', wishlistRoutes)
  app.onError(errorHandler)
})

describe('seeded catalogue', () => {
  it('has a distinct, existing image for every gift and covers every category and budget', async () => {
    const all = await items()
    expect(all.length).toBeGreaterThanOrEqual(60)
    expect(new Set(all.map((g) => g.imageUrl)).size).toBe(all.length)
    for (const g of all) expect(existsSync(`public${g.imageUrl}`), g.imageUrl).toBe(true)
    for (const c of SHOP_CATEGORIES) { expect(all.some((g) => g.category === c.key), c.key).toBe(true); expect(existsSync(`public/gifts/_category-${c.key}.svg`)).toBe(true) }
    for (const b of SHOP_BUDGETS) expect(all.some((g) => g.budget === b.key), b.key).toBe(true)
  })
})

describe('filters', () => {
  it('budget buckets return only prices inside the bucket and partition the catalogue', async () => {
    const all = await items()
    let total = 0
    for (const b of SHOP_BUDGETS) {
      const got = await items(`?budget=${b.key}`)
      total += got.length
      expect(got.length).toBeGreaterThan(0)
      for (const g of got) { expect(g.price).toBeGreaterThanOrEqual(b.min); expect(g.price).toBeLessThan(b.max) }
    }
    expect(total).toBe(all.length)
  })
  it('combines category, search, interests and sorting', async () => {
    const tech = await items('?category=technology&sort=price_desc')
    expect(tech.every((g) => g.category === 'technology')).toBe(true)
    expect(tech.map((g) => g.price)).toEqual([...tech.map((g) => g.price)].sort((a, b) => b - a))
    const asc = await items('?sort=price_asc')
    expect(asc.map((g) => g.price)).toEqual([...asc.map((g) => g.price)].sort((a, b) => a - b))
    expect((await items('?q=headphones')).every((g) => /headphones/i.test(g.name))).toBe(true)
    expect((await items('?q=%25')).length).toBe(0) // wildcard characters are literal
    expect((await items('?interests=music&budget=200-500')).every((g) => g.price >= 200 && g.price < 500)).toBe(true)
    expect((await call('giver', 'GET', '/shop/gifts?budget=nope')).status).toBe(400)
  })
  it('honours an event budget window', async () => {
    const got = await items('?minPrice=500&maxPrice=1000')
    expect(got.length).toBeGreaterThan(0)
    for (const g of got) { expect(g.price).toBeGreaterThanOrEqual(500); expect(g.price).toBeLessThanOrEqual(1000) }
  })
})

describe('wishlist ownership and sharing consent', () => {
  it('saves per user, is idempotent, and one user never sees or removes another\'s gifts', async () => {
    const [a, b] = await items()
    expect((await call('giver', 'PUT', `/shop/favourites/${a.id}`)).status).toBe(204)
    expect((await call('giver', 'PUT', `/shop/favourites/${a.id}`)).status).toBe(204)
    await call('giver', 'PUT', `/shop/favourites/${b.id}`)
    const mine = (await (await call('giver', 'GET', '/shop/favourites')).json()) as { items: { id: string }[]; total: number }
    expect(mine.items).toHaveLength(2)
    expect(mine.total).toBe(a.price + b.price)
    const theirs = (await (await call('other', 'GET', '/shop/favourites')).json()) as { items: unknown[] }
    expect(theirs.items).toHaveLength(0)
    await call('other', 'DELETE', `/shop/favourites/${a.id}`) // cannot touch giver's row
    expect(((await (await call('giver', 'GET', '/shop/favourites')).json()) as { items: unknown[] }).items).toHaveLength(2)
    await call('giver', 'DELETE', `/shop/favourites/${a.id}`)
    expect(((await (await call('giver', 'GET', '/shop/favourites')).json()) as { items: unknown[] }).items).toHaveLength(1)
    expect((await call(null, 'GET', '/shop/favourites')).status).toBe(401)
  })
  it('shows a receiver\'s saved gifts to their giver only after they opt in', async () => {
    const [a] = await items()
    await call('receiver', 'PUT', `/shop/favourites/${a.id}`)
    const before = (await (await call('giver', 'GET', `/groups/${gid}/my-santa/wishlist`)).json()) as { shopGifts: unknown[]; shopShared: boolean }
    expect(before.shopShared).toBe(false)
    expect(before.shopGifts).toHaveLength(0)
    await call('receiver', 'PUT', '/shop/share', { share: true })
    const after = (await (await call('giver', 'GET', `/groups/${gid}/my-santa/wishlist`)).json()) as { shopGifts: { slug: string }[]; shopShared: boolean }
    expect(after.shopShared).toBe(true)
    expect(after.shopGifts.map((g) => g.slug)).toEqual([a.slug])
    // Revoking consent hides them again, and the response never names the giver.
    await call('receiver', 'PUT', '/shop/share', { share: false })
    const revoked = (await (await call('giver', 'GET', `/groups/${gid}/my-santa/wishlist`)).json()) as { shopGifts: unknown[] }
    expect(revoked.shopGifts).toHaveLength(0)
    expect(JSON.stringify(after)).not.toMatch(/giver/i)
  })
  it('only the assigned giver can read it: the receiver and others get nothing', async () => {
    expect((await call('receiver', 'GET', `/groups/${gid}/my-santa/wishlist`)).status).toBe(404) // receiver has no assignment as a giver
    expect((await call('other', 'GET', `/groups/${gid}/my-santa/wishlist`)).status).toBe(404)
  })
})
