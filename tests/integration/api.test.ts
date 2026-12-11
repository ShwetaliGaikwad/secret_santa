import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { Hono } from 'hono'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../../worker/src/db'
import type { AppEnv } from '../../worker/src/middleware/context'
import { errorHandler } from '../../worker/src/middleware/errors'
import { groupMembers, groups, guestSessions, user } from '../../database/schema'
import drawRoutes from '../../worker/src/routes/draw'
import eventRoutes from '../../worker/src/routes/events'
import groupRoutes from '../../worker/src/routes/groups'
import messageRoutes from '../../worker/src/routes/messages'
import notificationRoutes from '../../worker/src/routes/notifications'
import wishlistRoutes from '../../worker/src/routes/wishlist'

const migration = readdirSync('database/migrations').filter((f) => f.endsWith('.sql')).sort().map((f) => readFileSync(`database/migrations/${f}`, 'utf8')).join('--> statement-breakpoint')

let app: Hono<AppEnv>
let gid: string
let guestId: string

/** Real routes, real SQL; only authentication is faked via an `x-as` header (user:<id> or guest). */
const call = (as: string | null, method: string, path: string, body?: unknown) =>
  app.request(`/api${path}`, { method, headers: { ...(as ? { 'x-as': as } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) })
const json = async (r: Response) => (await r.json()) as Record<string, unknown>

beforeEach(async () => {
  const client = new PGlite()
  for (const s of migration.split('--> statement-breakpoint')) if (s.trim()) await client.exec(s)
  const db = drizzle(client) as unknown as Db
  const pg = db as unknown as ReturnType<typeof drizzle>
  const now = new Date()
  for (const id of ['org', 'u2', 'u3', 'outsider']) await pg.insert(user).values({ id, name: id, email: `${id}@example.com`, emailVerified: true, createdAt: now, updatedAt: now })
  const [gs] = await pg.insert(guestSessions).values({ tokenHash: 'h', displayName: 'Gus', expiresAt: new Date(Date.now() + 1e9) }).returning()
  guestId = gs.id
  const [g] = await pg.insert(groups).values({ organizerId: 'org', name: 'Secret', exchangeDate: '2030-12-24', status: 'open' }).returning()
  gid = g.id
  await pg.insert(groupMembers).values([
    { groupId: g.id, displayName: 'Org', userId: 'org', email: 'org@example.com', emailNormalized: 'org@example.com', status: 'joined' },
    { groupId: g.id, displayName: 'Two', userId: 'u2', email: 'two@example.com', emailNormalized: 'two@example.com', status: 'joined' },
    { groupId: g.id, displayName: 'Three', userId: 'u3', status: 'joined' },
    { groupId: g.id, displayName: 'Gus', guestSessionId: gs.id, status: 'guest' },
  ])

  app = new Hono<AppEnv>()
  app.use('*', async (c, next) => {
    c.set('db', db)
    const as = c.req.header('x-as')
    c.set('principal', !as ? null : as === 'guest' ? { kind: 'guest', guestSessionId: guestId } : { kind: 'user', userId: as })
    await next()
  })
  for (const r of [groupRoutes, drawRoutes, wishlistRoutes, messageRoutes, eventRoutes]) app.route('/api/groups', r)
  app.route('/api/notifications', notificationRoutes)
  app.onError(errorHandler)
})

describe('authentication and membership', () => {
  it('rejects anonymous callers everywhere', async () => {
    for (const [m, p] of [['GET', '/groups'], ['GET', `/groups/${gid}`], ['POST', `/groups/${gid}/draw`], ['GET', `/groups/${gid}/my-santa`], ['GET', '/notifications']] as const)
      expect((await call(null, m, p)).status, `${m} ${p}`).toBe(401)
  })
  it('hides the group from outsiders: identical 404 for missing and forbidden', async () => {
    const missing = '00000000-0000-4000-8000-000000000000'
    for (const p of ['', '/my-santa', '/wishlist', '/messages', '/my-santa/wishlist']) {
      const a = await call('outsider', 'GET', `/groups/${gid}${p}`); const b = await call('outsider', 'GET', `/groups/${missing}${p}`)
      expect([a.status, await a.json()]).toEqual([b.status, await b.json()])
      expect(a.status).toBe(404)
    }
    expect((await call('outsider', 'POST', `/groups/${gid}/draw`)).status).toBe(404)
    expect((await call('outsider', 'POST', `/groups/${gid}/remind`)).status).toBe(404)
  })
  it('treats malformed ids and bodies as client errors, not crashes', async () => {
    expect((await call('org', 'GET', '/groups/not-a-uuid')).status).toBe(404)
    expect((await call('org', 'POST', `/groups/${gid}/members`, '{bad json')).status).toBe(400)
    expect((await call('org', 'POST', `/groups/${gid}/members`, { name: '' })).status).toBe(400)
  })
})

describe('privacy of group data', () => {
  it('shows emails and exclusion rules only to the organizer', async () => {
    const asMember = await json(await call('u2', 'GET', `/groups/${gid}`))
    expect(JSON.stringify(asMember)).not.toContain('example.com')
    expect(asMember.exclusions).toEqual([])
    const asOrg = await json(await call('org', 'GET', `/groups/${gid}`))
    expect(JSON.stringify(asOrg)).toContain('two@example.com')
  })
  it('only the organizer can change members or run the draw', async () => {
    expect((await call('u2', 'POST', `/groups/${gid}/members`, { name: 'Sneaky' })).status).toBe(404)
    expect((await call('u2', 'POST', `/groups/${gid}/draw`)).status).toBe(404)
    expect((await call('guest' as never, 'POST', `/groups/${gid}/draw`)).status).toBe(401)
  })
})

describe('draw end to end over HTTP', () => {
  it('gives each member exactly their own receiver and leaks no assignments', async () => {
    const r = await call('org', 'POST', `/groups/${gid}/draw`)
    expect(r.status).toBe(200)
    expect(await json(r)).toEqual({ drawn: true, alreadyDrawn: false })
    const names = ['org', 'u2', 'u3', 'guest']
    const seen: string[] = []
    for (const who of names) {
      const res = await call(who, 'GET', `/groups/${gid}/my-santa`)
      expect(res.headers.get('cache-control')).toBe('no-store')
      const body = await json(res) as { drawn: boolean; receiver: { displayName: string } }
      expect(body.drawn).toBe(true)
      expect(Object.keys(body.receiver).sort()).toEqual(['avatar', 'displayName'])
      seen.push(body.receiver.displayName)
    }
    expect(new Set(seen).size).toBe(4) // everyone receives exactly one gift
    const detail = JSON.stringify(await json(await call('org', 'GET', `/groups/${gid}`)))
    expect(detail).not.toMatch(/assignment|giverId":"[^"]+","receiverId/i)
    expect(await json(await call('org', 'POST', `/groups/${gid}/draw`))).toEqual({ drawn: true, alreadyDrawn: true })
    expect((await call('org', 'POST', `/groups/${gid}/members`, { name: 'Late' })).status).toBe(409)
  })
  it('lets a guest member read only their own match and chat anonymously', async () => {
    await call('org', 'POST', `/groups/${gid}/draw`)
    expect((await call('guest', 'GET', `/groups/${gid}/my-santa`)).status).toBe(200)
    const send = await call('guest', 'POST', `/groups/${gid}/messages`, { thread: 'to-recipient', body: 'hello' })
    expect(send.status).toBe(201)
    expect(Object.keys(await json(send)).sort()).toEqual(['body', 'createdAt', 'id', 'mine', 'reaction'])
    expect((await call('guest', 'GET', `/groups/${gid}/messages/not-a-thread`)).status).toBe(404)
    expect((await call('guest', 'POST', `/groups/${gid}/messages`, { thread: 'to-recipient', body: 'x'.repeat(1001) })).status).toBe(400)
  })
})

describe('group creation', () => {
  it('creates a group for a signed-in user, adds them as organizer-member, and rejects guests', async () => {
    const body = { name: 'New', exchangeDate: '2030-12-25', minBudget: 100, maxBudget: 500, participants: [{ clientId: 'a', name: 'P1' }, { clientId: 'b', name: 'P2' }], exclusions: [{ giverClientId: 'a', receiverClientId: 'b' }] }
    expect((await call('guest', 'POST', '/groups', body)).status).toBe(401)
    const r = await call('outsider', 'POST', '/groups', body)
    expect(r.status).toBe(201)
    const { id } = await json(r) as { id: string }
    const d = await json(await call('outsider', 'GET', `/groups/${id}`)) as { participantCount: number; status: string; role: string }
    expect([d.participantCount, d.status, d.role]).toEqual([3, 'open', 'organizer'])
    expect((await call('outsider', 'POST', '/groups', { ...body, maxBudget: 1 })).status).toBe(400)
  })
})
