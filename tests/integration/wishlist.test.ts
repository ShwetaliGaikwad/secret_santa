import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { HTTPException } from 'hono/http-exception'
import type { Db } from '../../worker/src/db'
import { groupMembers, groups, user } from '../../database/schema'
import { runDraw } from '../../worker/src/services/draw'
import { addItem, deleteItem, listForGiver, listMine, setReserved, updateItem } from '../../worker/src/services/wishlist'
import { wishlistItemSchema } from '../../worker/src/validation'

const migration = readdirSync('database/migrations').filter((f) => f.endsWith('.sql')).sort().map((f) => readFileSync(`database/migrations/${f}`, 'utf8')).join('--> statement-breakpoint')
const item = (title: string) => wishlistItemSchema.parse({ title })
const status = async (fn: () => Promise<unknown>) => { try { await fn(); return 200 } catch (e) { return e instanceof HTTPException ? e.status : 500 } }

let db: Db & ReturnType<typeof drizzle>
let gid: string
let ms: { id: string; displayName: string }[]

beforeEach(async () => {
  const client = new PGlite()
  for (const s of migration.split('--> statement-breakpoint')) if (s.trim()) await client.exec(s)
  db = drizzle(client) as never
  const now = new Date()
  await db.insert(user).values({ id: 'org', name: 'O', email: 'o@example.com', emailVerified: true, createdAt: now, updatedAt: now })
  const [g] = await db.insert(groups).values({ organizerId: 'org', name: 'T', exchangeDate: '2030-12-24', status: 'open' }).returning()
  gid = g.id
  ms = await db.insert(groupMembers).values(['A', 'B', 'C', 'D'].map((n, i) => ({ groupId: g.id, displayName: n, userId: i === 0 ? 'org' : null, status: 'joined' as const }))).returning()
})

describe('wishlist', () => {
  it('lets a member manage their own items without exposing reservation data', async () => {
    const a = await addItem(db, ms[0].id, gid, item('Scarf'))
    expect(await listMine(db, ms[0].id, gid)).toHaveLength(1)
    expect((await updateItem(db, ms[0].id, gid, a.id, { ...item('Scarf'), priority: 'high' })).priority).toBe('high')
    expect(Object.keys(a)).not.toContain('reservedByMemberId')
    await deleteItem(db, ms[0].id, gid, a.id)
    expect(await listMine(db, ms[0].id, gid)).toHaveLength(0)
  })
  it("cannot touch another member's items", async () => {
    const b = await addItem(db, ms[1].id, gid, item('Book'))
    expect(await status(() => updateItem(db, ms[0].id, gid, b.id, item('Hacked')))).toBe(404)
    expect(await status(() => deleteItem(db, ms[0].id, gid, b.id))).toBe(404)
    expect(await listMine(db, ms[1].id, gid)).toHaveLength(1)
  })
  it('enforces the item cap and a single list per member under concurrency', async () => {
    await Promise.all(Array.from({ length: 52 }, (_, i) => addItem(db, ms[2].id, gid, item(`i${i}`)).catch(() => null)))
    expect(await listMine(db, ms[2].id, gid)).toHaveLength(50)
  })
  it('only the assigned giver sees the receiver list, and can reserve privately', async () => {
    for (const m of ms) await addItem(db, m.id, gid, item(`wish-${m.displayName}`))
    expect(await status(() => listForGiver(db, gid, ms[0].id))).toBe(404) // before the draw
    await runDraw(db, gid, 'org')
    for (const giver of ms) {
      const seen = await listForGiver(db, gid, giver.id)
      expect(seen).toHaveLength(1)
      expect(seen[0].title).not.toBe(`wish-${giver.displayName}`) // never your own list
    }
    const seen = await listForGiver(db, gid, ms[0].id)
    await setReserved(db, gid, ms[0].id, seen[0].id, true)
    expect((await listForGiver(db, gid, ms[0].id))[0].reserved).toBe(true)
    // Owner view of that item shows nothing about the reservation.
    const owner = ms.find((m) => `wish-${m.displayName}` === seen[0].title)!
    expect(JSON.stringify(await listMine(db, owner.id, gid))).not.toMatch(/reserv/i)
    // A giver who is not assigned to this receiver cannot reserve its items.
    const other = ms.find((m) => m.id !== ms[0].id && m.id !== owner.id)!
    expect(await status(() => setReserved(db, gid, other.id, seen[0].id, true))).toBe(404)
  })
})

describe('wishlistItemSchema', () => {
  it('only accepts http(s) links', () => {
    expect(wishlistItemSchema.safeParse({ title: 'x', url: 'javascript:alert(1)' }).success).toBe(false)
    expect(wishlistItemSchema.safeParse({ title: 'x', url: 'https://example.com/a' }).success).toBe(true)
    expect(wishlistItemSchema.parse({ title: 'x', url: '' }).url).toBeNull()
  })
})
