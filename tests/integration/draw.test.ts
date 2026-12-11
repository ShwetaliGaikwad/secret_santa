import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { HTTPException } from 'hono/http-exception'
import type { Db } from '../../worker/src/db'
import { assignments, drawSessions, exclusions, groupMembers, groups, notifications, user } from '../../database/schema'
import { getMyAssignment, runDraw } from '../../worker/src/services/draw'

// Real Postgres semantics (in-process WASM) running the real generated migration.
// vitest runs from the repo root; apply every migration in order.
const migration = readdirSync('database/migrations').filter((f) => f.endsWith('.sql')).sort().map((f) => readFileSync(`database/migrations/${f}`, 'utf8')).join('--> statement-breakpoint')

async function fresh() {
  const client = new PGlite()
  for (const stmt of migration.split('--> statement-breakpoint')) if (stmt.trim()) await client.exec(stmt)
  const pg = drizzle(client)
  return pg as unknown as Db & typeof pg
}

async function seed(db: Awaited<ReturnType<typeof fresh>>, names: string[], rules: [number, number][] = []) {
  const now = new Date()
  await db.insert(user).values({ id: 'org', name: 'Organizer', email: 'o@example.com', emailVerified: true, createdAt: now, updatedAt: now })
  const [g] = await db.insert(groups).values({ organizerId: 'org', name: 'Test', exchangeDate: '2030-12-24', status: 'open' }).returning()
  const ms = await db.insert(groupMembers).values(names.map((n, i) => ({ groupId: g.id, displayName: n, userId: i === 0 ? 'org' : null, status: i === 0 ? 'joined' as const : 'invited' as const }))).returning()
  if (rules.length) await db.insert(exclusions).values(rules.map(([a, b]) => ({ groupId: g.id, giverId: ms[a].id, receiverId: ms[b].id })))
  return { g, ms }
}

let db: Awaited<ReturnType<typeof fresh>>
beforeEach(async () => { db = await fresh() })

const status = async (fn: () => Promise<unknown>) => { try { await fn(); return 200 } catch (e) { return e instanceof HTTPException ? e.status : 500 } }

describe('runDraw', () => {
  it('creates one valid assignment per member and completes the group', async () => {
    const { g, ms } = await seed(db, ['A', 'B', 'C', 'D', 'E'], [[0, 1], [1, 0]])
    expect(await runDraw(db, g.id, 'org')).toEqual({ alreadyDrawn: false })
    const rows = await db.select().from(assignments).where(eq(assignments.groupId, g.id))
    expect(rows).toHaveLength(5)
    expect(new Set(rows.map((r) => r.giverId)).size).toBe(5)
    expect(new Set(rows.map((r) => r.receiverId)).size).toBe(5)
    for (const r of rows) expect(r.giverId).not.toBe(r.receiverId)
    expect(rows.find((r) => r.giverId === ms[0].id)!.receiverId).not.toBe(ms[1].id)
    expect(rows.find((r) => r.giverId === ms[1].id)!.receiverId).not.toBe(ms[0].id)
    expect((await db.select().from(groups).where(eq(groups.id, g.id)))[0].status).toBe('draw_completed')
  })

  it('is idempotent: repeated draws never change stored results', async () => {
    const { g } = await seed(db, ['A', 'B', 'C', 'D'])
    await runDraw(db, g.id, 'org')
    const before = (await db.select().from(assignments)).map((r) => `${r.giverId}>${r.receiverId}`).sort()
    for (let i = 0; i < 5; i++) expect(await runDraw(db, g.id, 'org')).toEqual({ alreadyDrawn: true })
    expect((await db.select().from(assignments)).map((r) => `${r.giverId}>${r.receiverId}`).sort()).toEqual(before)
    expect(await db.select().from(drawSessions)).toHaveLength(1)
  })

  it('concurrent requests produce exactly one draw', async () => {
    const { g } = await seed(db, ['A', 'B', 'C', 'D', 'E', 'F'])
    const results = await Promise.all(Array.from({ length: 6 }, () => runDraw(db, g.id, 'org')))
    expect(results.filter((r) => !r.alreadyDrawn)).toHaveLength(1)
    expect(await db.select().from(drawSessions)).toHaveLength(1)
    expect(await db.select().from(assignments)).toHaveLength(6)
  })

  it('rejects impossible rules with 422 and writes nothing', async () => {
    const { g } = await seed(db, ['A', 'B', 'C'], [[0, 1], [0, 2]])
    expect(await status(() => runDraw(db, g.id, 'org'))).toBe(422)
    expect(await db.select().from(assignments)).toHaveLength(0)
    expect(await db.select().from(drawSessions)).toHaveLength(0)
    expect((await db.select().from(groups))[0].status).toBe('open')
  })

  it('requires at least three participants', async () => {
    const { g } = await seed(db, ['A', 'B'])
    expect(await status(() => runDraw(db, g.id, 'org'))).toBe(409)
  })

  it('only the organizer can draw; others get 404', async () => {
    const { g } = await seed(db, ['A', 'B', 'C'])
    expect(await status(() => runDraw(db, g.id, 'someone-else'))).toBe(404)
    expect(await db.select().from(drawSessions)).toHaveLength(0)
  })

  it('notifies joined members without revealing assignments', async () => {
    const { g } = await seed(db, ['A', 'B', 'C'])
    await runDraw(db, g.id, 'org')
    const ns = await db.select().from(notifications)
    expect(ns).toHaveLength(1)
    expect(ns[0].type).toBe('draw_completed')
    const names = (await db.select().from(groupMembers)).map((m) => m.displayName)
    for (const n of names.filter((x) => x !== 'A')) expect(JSON.stringify(ns[0])).not.toContain(`gifting ${n}`)
  })
})

describe('getMyAssignment', () => {
  it('returns only the member\'s own receiver, consistent across calls', async () => {
    const { g, ms } = await seed(db, ['A', 'B', 'C', 'D'])
    expect(await getMyAssignment(db, g.id, ms[0].id)).toBeNull()
    await runDraw(db, g.id, 'org')
    const all = await db.select().from(assignments)
    for (const m of ms) {
      const mine = await getMyAssignment(db, g.id, m.id)
      const expected = ms.find((x) => x.id === all.find((a) => a.giverId === m.id)!.receiverId)!
      expect(mine?.name).toBe(expected.displayName)
      expect(await getMyAssignment(db, g.id, m.id)).toEqual(mine)
    }
  })
})

describe('database integrity', () => {
  it('rejects self-assignment and second draw sessions at the schema level', async () => {
    const { g, ms } = await seed(db, ['A', 'B', 'C'])
    const [s] = await db.insert(drawSessions).values({ groupId: g.id, status: 'finalized', createdBy: 'org' }).returning()
    await expect(db.insert(assignments).values({ drawSessionId: s.id, groupId: g.id, giverId: ms[0].id, receiverId: ms[0].id })).rejects.toThrow()
    await expect(db.insert(drawSessions).values({ groupId: g.id, createdBy: 'org' })).rejects.toThrow()
  })
})
