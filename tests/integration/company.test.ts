import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import { Hono } from 'hono'
import { getCookie } from 'hono/cookie'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../../worker/src/db'
import type { Env } from '../../worker/src/env'
import type { AppEnv } from '../../worker/src/middleware/context'
import { errorHandler } from '../../worker/src/middleware/errors'
import { assignments, auditLogs, groupMembers, wishlistItems, wishlists, guestSessions, invitations, user } from '../../database/schema'
import { computeDraw } from '../../worker/src/algorithms/matching'
import companyRoutes from '../../worker/src/routes/company'
import drawRoutes from '../../worker/src/routes/draw'
import invitationRoutes from '../../worker/src/routes/invitations'
import notesRoutes from '../../worker/src/routes/notes'
import wishlistRoutes from '../../worker/src/routes/wishlist'
import meRoutes from '../../worker/src/routes/me'
import { sha256Hex } from '../../worker/src/utils/tokens'

const migration = readdirSync('database/migrations').filter((f) => f.endsWith('.sql')).sort().map((f) => readFileSync(`database/migrations/${f}`, 'utf8')).join('--> statement-breakpoint')

// Placeholder names only: the real hidden pairs never appear in the repository.
const GA = 'Fixed Giver A', RA = 'Fixed Recipient A', GB = 'Fixed Giver B', RB = 'Fixed Recipient B'
const ENV = { ADMIN_SETUP_CODE: 'setup-code-1234567890', FIXED_ASSIGNMENT_1_GIVER: GA, FIXED_ASSIGNMENT_1_RECIPIENT: RA, FIXED_ASSIGNMENT_2_GIVER: GB, FIXED_ASSIGNMENT_2_RECIPIENT: RB } as unknown as Env
const NO_RULES = { ADMIN_SETUP_CODE: ENV.ADMIN_SETUP_CODE } as unknown as Env
const OTHERS = ['Asha', 'Bela', 'Chitra', 'Dev', 'Esha', 'Farid']

let app: Hono<AppEnv>
let db: Db
const cookies = new Map<string, string>() // label -> ssw_guest cookie

const call = (as: string | null, method: string, path: string, body?: unknown, env: Env = ENV, extra: Record<string, string> = {}) =>
  app.request(`/api${path}`, { method, headers: { ...(as ? { 'x-as': as } : {}), ...extra, ...(body !== undefined ? { 'content-type': 'application/json' } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }, env)
const json = async <T = any>(r: Response) => (await r.json()) as T // eslint-disable-line @typescript-eslint/no-explicit-any

async function claim() { expect((await call('admin', 'POST', '/company/admin/claim', { setupCode: ENV.ADMIN_SETUP_CODE })).status).toBe(200) }
async function addEmployees(names: string[]) {
  const res = await call('admin', 'POST', '/company/admin/employees/import', { dryRun: false, onDuplicate: 'skip', rows: names.map((name) => ({ Name: name })) })
  expect(res.status).toBe(200)
  const codes = (await json<{ codes: { id: string; name: string; code: string }[] }>(await call('admin', 'POST', '/company/admin/codes'))).codes
  return new Map(codes.map((c) => [c.name, c]))
}
const joinAs = async (label: string, id: string, code: string) => {
  const res = await call(null, 'POST', '/company/join', { employeeId: id, code })
  const m = /ssw_guest=([^;]+)/.exec(res.headers.get('set-cookie') ?? '')
  if (m) cookies.set(label, m[1])
  return res
}
const asGuest = (label: string) => ({ cookie: `ssw_guest=${cookies.get(label)}` })
async function openAndJoin(names: string[], who = names) {
  await claim()
  const codes = await addEmployees(names)
  await call('admin', 'PUT', '/company/admin/settings', { joinOpen: true })
  for (const n of who) expect((await joinAs(n, codes.get(n)!.id, codes.get(n)!.code)).status).toBe(200)
  await call('admin', 'PUT', '/company/admin/settings', { listComplete: true })
  return codes
}
const everyone = [GA, RA, GB, RB, ...OTHERS]
const gidNow = async () => (await json(await call('admin', 'GET', '/company/admin/overview'))).groupId as string
/** Everybody who has joined spins once, in a random order. Returns the first failing response, or a 200. */
const draw = async (env: Env = ENV) => {
  const gid = await gidNow()
  const labels = [...cookies.keys()].sort(() => Math.random() - 0.5)
  for (const l of labels) {
    const r = await call(null, 'POST', `/groups/${gid}/spin`, undefined, env, asGuest(l))
    if (r.status !== 200) return r
  }
  return new Response(JSON.stringify({ drawn: true }), { status: 200 })
}
const pairs = async () => {
  const rows = await db.select().from(assignments)
  const names = new Map((await db.select().from(groupMembers)).map((m) => [m.id, m.displayName]))
  return rows.map((a) => [names.get(a.giverId)!, names.get(a.receiverId)!] as const)
}

beforeEach(async () => {
  const client = new PGlite()
  for (const s of migration.split('--> statement-breakpoint')) if (s.trim()) await client.exec(s)
  db = drizzle(client) as unknown as Db
  const pg = db as unknown as ReturnType<typeof drizzle>
  const now = new Date()
  for (const id of ['admin', 'impostor', 'visitor']) await pg.insert(user).values({ id, name: id === 'impostor' ? 'The Real Administrator' : id, email: `${id}@example.com`, emailVerified: true, createdAt: now, updatedAt: now })
  cookies.clear()
  app = new Hono<AppEnv>()
  app.use('*', async (c, next) => {
    c.set('db', db)
    const as = c.req.header('x-as')
    let principal: AppEnv['Variables']['principal'] = as ? { kind: 'user', userId: as } : null
    const token = getCookie(c, 'ssw_guest')
    if (!principal && token) {
      const [g] = await pg.select({ id: guestSessions.id }).from(guestSessions).where(eq(guestSessions.tokenHash, await sha256Hex(token)))
      if (g) principal = { kind: 'guest', guestSessionId: g.id }
    }
    c.set('principal', principal)
    await next()
  })
  app.route('/api/company', companyRoutes)
  app.route('/api/groups', drawRoutes)
  app.route('/api/groups', notesRoutes)
  app.route('/api/groups', wishlistRoutes)
  app.route('/api/invitations', invitationRoutes)
  app.route('/api', meRoutes)
  app.onError(errorHandler)
})

describe('administrator access', () => {
  it('belongs to one account that proves a server-side setup code, never to a name', async () => {
    expect((await call('impostor', 'POST', '/company/admin/claim', { setupCode: 'wrong-code-wrong-code' })).status).toBe(403)
    expect((await call(null, 'POST', '/company/admin/claim', { setupCode: ENV.ADMIN_SETUP_CODE })).status).toBe(401)
    expect((await call('impostor', 'POST', '/company/admin/claim', { setupCode: ENV.ADMIN_SETUP_CODE }, NO_RULES)).status).toBe(200) // only the first holder of the code
    expect((await call('admin', 'POST', '/company/admin/claim', { setupCode: ENV.ADMIN_SETUP_CODE })).status).toBe(409)
    // "impostor" happens to be called The Real Administrator; "admin" is not. Authority follows the stored row only.
    expect((await call('impostor', 'GET', '/company/admin/overview')).status).toBe(200)
    expect((await call('admin', 'GET', '/company/admin/overview')).status).toBe(404)
    expect((await call('visitor', 'GET', '/company/admin/employees')).status).toBe(404)
    expect((await call(null, 'GET', '/company/admin/overview')).status).toBe(401)
    expect((await json(await call('impostor', 'GET', '/me'))).isAdmin).toBe(true)
    expect((await json(await call('visitor', 'GET', '/me'))).isAdmin).toBe(false)
  })
  it('stays closed when the server has no setup code', async () => {
    expect((await call('admin', 'POST', '/company/admin/claim', { setupCode: 'anything-at-all-123' }, {} as Env)).status).toBe(403)
  })
  it('protects every admin endpoint from non-admins', async () => {
    await claim()
    const eps: [string, string][] = [['GET', '/overview'], ['GET', '/employees'], ['POST', '/employees'], ['POST', '/codes'], ['PUT', '/settings'], ['POST', '/draw'], ['POST', '/draw/reset'], ['GET', '/draw/readiness'], ['POST', '/employees/import']]
    for (const [m, p] of eps) for (const who of ['visitor', 'impostor']) {
      const r = await call(who, m, `/company/admin${p}`, m === 'GET' ? undefined : {})
      expect(r.status, `${m} ${p} as ${who}`).toBe(404)
    }
  })
})

describe('employee directory', () => {
  it('starts empty, keeps spellings exactly, and blocks duplicate names', async () => {
    await claim()
    expect((await json(await call('admin', 'GET', '/company/admin/employees'))).employees).toHaveLength(0)
    const rows = [{ Name: 'Mary-Ann  O’Neil' }, { Name: 'Ravi Kumar' }, { Name: 'ravi kumar' }]
    const prev = (await json(await call('admin', 'POST', '/company/admin/employees/import', { dryRun: true, onDuplicate: 'skip', rows }))).preview
    expect(prev.map((p: { status: string }) => p.status)).toEqual(['new', 'new', 'duplicate'])
    await call('admin', 'POST', '/company/admin/employees/import', { dryRun: false, onDuplicate: 'skip', rows })
    const list = (await json(await call('admin', 'GET', '/company/admin/employees'))).employees
    expect(list.map((e: { name: string }) => e.name)).toContain('Mary-Ann  O’Neil'.trim())
    expect((await call('admin', 'POST', '/company/admin/employees', { name: 'RAVI KUMAR' })).status).toBe(409)
    expect((await json(await call('admin', 'GET', '/company/admin/employees?q=ravi'))).employees).toHaveLength(1)
  })
})

describe('joining without email', () => {
  it('needs the right name plus that person\'s own code, and never creates a duplicate', async () => {
    await claim()
    const codes = await addEmployees(['Asha', 'Bela', 'Chitra'])
    const asha = codes.get('Asha')!, bela = codes.get('Bela')!
    expect((await json(await call(null, 'GET', '/company/roster'))).open).toBe(false) // closed until the admin opens it
    expect((await joinAs('Asha', asha.id, asha.code)).status).toBe(403)
    await call('admin', 'PUT', '/company/admin/settings', { joinOpen: true })
    const roster = await json<{ people: { id: string; name: string }[] }>(await call(null, 'GET', '/company/roster'))
    expect(roster.people.map((p) => p.name)).toEqual(['Asha', 'Bela', 'Chitra'])
    expect(JSON.stringify(roster)).not.toMatch(/code|hash|email/i)
    expect((await joinAs('x', asha.id, bela.code)).status).toBe(401) // someone else's code
    expect((await joinAs('x', asha.id, 'WRONG-CODE1')).status).toBe(401)
    expect((await joinAs('Asha', asha.id, asha.code.toLowerCase().replace('-', ' '))).status).toBe(200) // case/dash tolerant
    expect((await joinAs('Asha2', asha.id, asha.code)).status).toBe(200) // same person on a second device
    const members = await db.select().from(groupMembers).where(eq(groupMembers.employeeId, asha.id))
    expect(members).toHaveLength(1)
    expect((await call(null, 'GET', '/me', undefined, ENV, asGuest('Asha'))).status).toBe(200)
    expect((await json(await call(null, 'GET', '/me', undefined, ENV, asGuest('Asha')))).kind).toBeNull() // first device was signed out
    expect((await json(await call(null, 'GET', '/me', undefined, ENV, asGuest('Asha2')))).kind).toBe('guest')
  })
  it('locks a name after repeated wrong codes, even when the right code follows', async () => {
    await claim()
    const codes = await addEmployees(['Asha'])
    const a = codes.get('Asha')!
    await call('admin', 'PUT', '/company/admin/settings', { joinOpen: true })
    for (let i = 0; i < 5; i++) expect((await joinAs('x', a.id, 'WRONG-CODE1')).status).toBe(401)
    expect((await joinAs('x', a.id, a.code)).status).toBe(401)
    const fresh = await json(await call('admin', 'POST', `/company/admin/employees/${a.id}/code`))
    expect((await joinAs('Asha', a.id, fresh.code)).status).toBe(200) // the admin re-issuing a code lifts the lock
  })
  it('does not accept the shared invitation link for the company event', async () => {
    await claim()
    const gid = (await json(await call('admin', 'GET', '/company/admin/overview'))).groupId
    await (db as unknown as ReturnType<typeof drizzle>).insert(invitations).values({ groupId: gid, createdBy: 'admin', tokenHash: await sha256Hex('open-sesame-token'), maxUses: 50, expiresAt: new Date(Date.now() + 86_400_000) })
    const res = await call(null, 'POST', '/invitations/accept', { token: 'open-sesame-token', displayName: 'Intruder', avatar: '🎅' })
    expect(res.status).toBe(400)
    expect(await db.select().from(groupMembers)).toHaveLength(0)
  })
})

describe('fixed assignments and the draw', () => {
  it('keeps both fixed pairs, randomises everyone else, and never self-assigns or repeats a recipient', async () => {
    await openAndJoin(everyone)
    const seen = new Set<string>()
    for (let run = 0; run < 25; run++) {
      expect((await draw()).status).toBe(200)
      const ps = await pairs()
      expect(ps).toHaveLength(everyone.length)
      expect(ps).toContainEqual([GA, RA]); expect(ps).toContainEqual([GB, RB])
      expect(ps).not.toContainEqual([RA, GA]); expect(ps).not.toContainEqual([RB, GB]) // never mirrored
      expect(ps.every(([g, r]) => g !== r)).toBe(true)
      expect(new Set(ps.map(([g]) => g)).size).toBe(everyone.length)
      expect(new Set(ps.map(([, r]) => r)).size).toBe(everyone.length)
      seen.add(ps.filter(([g]) => OTHERS.includes(g)).map(([g, r]) => `${g}>${r}`).sort().join('|'))
      expect((await call('admin', 'POST', '/company/admin/draw/reset', { confirm: 'RESET' })).status).toBe(204)
      expect(await db.select().from(assignments)).toHaveLength(0)
    }
    expect(seen.size).toBeGreaterThan(5) // the rest really is random
  })
  it('lets people spin before everyone has joined, and still ends with a valid match for all', async () => {
    const codes = await openAndJoin(everyone, everyone.filter((n) => n !== RB && n !== 'Farid'))
    expect((await draw()).status).toBe(200) // everyone who is here spins first
    const gid = await gidNow()
    expect((await json(await call('admin', 'GET', '/company/admin/draw/readiness'))).waiting).toBe(2)
    for (const n of [RB, 'Farid']) {
      expect((await joinAs(n, codes.get(n)!.id, codes.get(n)!.code)).status).toBe(200) // joins later, after spinning began
      expect((await call(null, 'POST', `/groups/${gid}/spin`, undefined, ENV, asGuest(n))).status).toBe(200)
    }
    const ps = await pairs()
    expect(ps).toHaveLength(everyone.length)
    expect(ps).toContainEqual([GA, RA]); expect(ps).toContainEqual([GB, RB])
    expect(ps.every(([g, r]) => g !== r)).toBe(true)
    expect(new Set(ps.map(([g]) => g)).size).toBe(everyone.length)
    expect(new Set(ps.map(([, r]) => r)).size).toBe(everyone.length)
    expect(ps).not.toContainEqual([RA, GA]); expect(ps).not.toContainEqual([RB, GB])
    // placeholders never count as joined
    expect((await json(await call('admin', 'GET', '/company/admin/overview'))).totals.joined).toBe(everyone.length)
  })
  it('counts people who have not joined as not joined, even after spinning begins', async () => {
    await openAndJoin(everyone, everyone.filter((n) => n !== 'Farid'))
    expect((await draw()).status).toBe(200)
    const ov = await json(await call('admin', 'GET', '/company/admin/overview'))
    expect(ov.totals.joined).toBe(everyone.length - 1)
    expect(ov.totals.notJoined).toBe(1)
    const ev = await json(await call(null, 'GET', '/company/event'))
    expect(ev.participants).toBe(everyone.length - 1)
  })
  it('refuses when the rules are not configured, or the list is not marked complete', async () => {
    await openAndJoin(everyone)
    expect((await draw(NO_RULES)).status).toBe(422)
    await call('admin', 'PUT', '/company/admin/settings', { listComplete: false })
    expect((await draw()).status).toBe(409)
    expect(await db.select().from(assignments)).toHaveLength(0)
  })
  it('has no organizer draw any more, and the ordinary organizer route cannot bypass the rules', async () => {
    await openAndJoin(everyone)
    expect((await call('admin', 'POST', '/company/admin/draw', { confirm: 'FINALIZE' })).status).toBe(409)
    const gid = (await json(await call('admin', 'GET', '/company/admin/overview'))).groupId
    expect((await call('admin', 'POST', `/groups/${gid}/draw`)).status).toBe(403)
    expect(await db.select().from(assignments)).toHaveLength(0)
  })
  it('shows each giver the wishlist of their own recipient only, kept current, with a clean answer before spinning', async () => {
    await openAndJoin(everyone)
    const gid = await gidNow()
    const as = (l: string, m: string, p: string, body?: unknown) => call(null, m, `/groups/${gid}${p}`, body, ENV, asGuest(l))
    // Everybody saves two gift ideas before anyone spins.
    for (const l of everyone) for (const t of [`${l} idea one`, `${l} idea two`]) expect((await as(l, 'POST', '/wishlist/items', { title: t })).status).toBe(201)
    // Before spinning there is no recipient and no wishlist to read.
    expect((await as(OTHERS[0], 'GET', '/my-santa/wishlist')).status).toBe(404)
    expect((await draw()).status).toBe(200)
    const pr = await pairs()
    expect(pr).toHaveLength(everyone.length)
    for (const [giver, receiver] of pr) {
      const view = await json(await as(giver, 'GET', '/my-santa/wishlist'))
      expect(view.items.map((i: { title: string }) => i.title)).toEqual([`${receiver} idea one`, `${receiver} idea two`])
      expect(JSON.stringify(view)).not.toContain(`${giver} idea`)
    }
    // An edit by the recipient shows up for their giver straight away.
    const [giver, receiver] = pr[0]
    const mine = (await json(await as(receiver, 'GET', '/wishlist'))).items[0]
    expect((await as(receiver, 'PUT', `/wishlist/items/${mine.id}`, { title: 'Updated idea' })).status).toBe(200)
    expect((await json(await as(giver, 'GET', '/my-santa/wishlist'))).items.map((i: { title: string }) => i.title)).toContain('Updated idea')
    // The giver cannot reach anyone else's list by changing ids, and signed-out visitors get nothing.
    const foreign = (await db.select().from(wishlistItems)).find((i) => !i.title.startsWith(receiver) && !i.title.startsWith(giver) && i.title.includes('idea'))!
    expect((await as(giver, 'PUT', `/my-santa/wishlist/${foreign.id}/reserve`, { reserved: true })).status).toBe(404)
    expect((await call(null, 'GET', `/groups/${gid}/my-santa/wishlist`)).status).toBeGreaterThanOrEqual(400)
  })
  it('lists every wishlist for the admin only, without who reserved what', async () => {
    await openAndJoin(everyone)
    const gid = await gidNow()
    await call(null, 'POST', `/groups/${gid}/wishlist/items`, { title: 'Blue scarf', category: 'Clothing' }, ENV, asGuest(OTHERS[0]))
    const res = await json(await call('admin', 'GET', '/company/admin/wishlists'))
    expect(res.wishlists).toHaveLength(everyone.length)
    const asha = res.wishlists.find((w: { name: string }) => w.name === OTHERS[0])
    expect(asha.items.map((i: { title: string }) => i.title)).toEqual(['Blue scarf'])
    expect(JSON.stringify(res)).not.toMatch(/reserv/i)
    expect(res.wishlists.find((w: { name: string }) => w.name === OTHERS[1]).items).toEqual([])
    expect((await call(null, 'GET', '/company/admin/wishlists')).status).toBeGreaterThanOrEqual(400)
    expect((await call(null, 'GET', '/company/admin/wishlists', undefined, ENV, asGuest(OTHERS[0]))).status).toBeGreaterThanOrEqual(400)
  })
  it('shows the admin only the matches that exist, and nobody else', async () => {
    await openAndJoin(everyone)
    const gid = await gidNow()
    expect((await json(await call('admin', 'GET', '/company/admin/assignments'))).assignments).toEqual([])
    await call(null, 'POST', `/groups/${gid}/spin`, undefined, ENV, asGuest(OTHERS[0]))
    const rows = (await json(await call('admin', 'GET', '/company/admin/assignments'))).assignments
    expect(rows).toHaveLength(1)
    expect(Object.keys(rows[0]).sort()).toEqual(['giver', 'receiver'])
    expect(rows[0].giver).toBe(OTHERS[0])
    expect((await call(null, 'GET', '/company/admin/assignments')).status).toBeGreaterThanOrEqual(400)
    expect((await call(null, 'GET', '/company/admin/assignments', undefined, ENV, asGuest(OTHERS[0]))).status).toBeGreaterThanOrEqual(400)
  })
  it('keeps a spin final: the same person always gets the same name, even with simultaneous spins', async () => {
    await openAndJoin(everyone)
    const gid = await gidNow()
    const rs = await Promise.all([1, 2, 3].map(() => call(null, 'POST', `/groups/${gid}/spin`, undefined, ENV, asGuest(OTHERS[0]))))
    expect(rs.every((r) => r.status === 200)).toBe(true)
    const names = (await Promise.all(rs.map((r) => json(r)))).map((x) => x.receiver.displayName)
    expect(new Set(names).size).toBe(1)
    expect(await db.select().from(assignments)).toHaveLength(1)
    const first = await pairs()
    for (let i = 0; i < 3; i++) expect((await json(await call(null, 'POST', `/groups/${gid}/spin`, undefined, ENV, asGuest(OTHERS[0])))).receiver.displayName).toBe(names[0])
    expect(await pairs()).toEqual(first)
  })
  it('handles everyone spinning at the same moment without a clash', async () => {
    await openAndJoin(everyone)
    const gid = await gidNow()
    const rs = await Promise.all(everyone.map((n) => call(null, 'POST', `/groups/${gid}/spin`, undefined, ENV, asGuest(n))))
    expect(rs.every((r) => r.status === 200)).toBe(true)
    const ps = await pairs()
    expect(ps).toHaveLength(everyone.length)
    expect(new Set(ps.map(([, r]) => r)).size).toBe(everyone.length)
    expect(ps).toContainEqual([GA, RA]); expect(ps).toContainEqual([GB, RB])
    expect((await call('admin', 'PUT', '/company/admin/settings', { listComplete: false })).status).toBe(409) // list locks once spinning starts
  })
  it('shows nothing before a person has spun, and an admin or outsider cannot spin for anyone', async () => {
    await openAndJoin(everyone)
    const gid = await gidNow()
    const before = await json(await call(null, 'GET', `/groups/${gid}/my-santa`, undefined, ENV, asGuest(OTHERS[1])))
    expect(before).toEqual({ drawn: false, receiver: null })
    expect((await call(null, 'POST', `/groups/${gid}/spin`)).status).toBe(401)
    expect((await call('visitor', 'POST', `/groups/${gid}/spin`)).status).toBe(404)
    expect(await db.select().from(assignments)).toHaveLength(0)
  })
})

describe('participant privacy', () => {
  it('shows each person only their own recipient, stable across refreshes and wheel replays', async () => {
    await openAndJoin(everyone)
    await draw()
    const gid = (await json(await call('admin', 'GET', '/company/admin/overview'))).groupId
    const truth = await pairs()
    for (const [giver, receiver] of truth) {
      const a = await json(await call(null, 'GET', `/groups/${gid}/my-santa`, undefined, ENV, asGuest(giver)))
      expect(a.receiver.displayName).toBe(receiver)
      expect(Object.keys(a).sort()).toEqual(['drawn', 'receiver'])
      for (let i = 0; i < 3; i++) expect((await json(await call(null, 'GET', `/groups/${gid}/my-santa`, undefined, ENV, asGuest(giver)))).receiver.displayName).toBe(receiver)
    }
    expect((await call(null, 'GET', `/groups/${gid}/my-santa`)).status).toBe(401)
    expect((await call('visitor', 'GET', `/groups/${gid}/my-santa`)).status).toBe(404)
    expect(await pairs()).toEqual(truth)
  })
  it('never puts the fixed names or pairing in any admin response', async () => {
    await openAndJoin(everyone)
    const bodies: string[] = []
    for (const [m, p, b] of [['GET', '/overview'], ['GET', '/employees'], ['GET', '/draw/readiness'], ['POST', '/draw', { confirm: 'FINALIZE' }], ['GET', '/overview']] as [string, string, unknown?][]) {
      bodies.push(await (await call('admin', m, `/company/admin${p}`, b)).text())
    }
    bodies.push(await (await call('admin', 'GET', '/me')).text(), await (await call(null, 'GET', '/company/roster')).text())
    const all = bodies.join('\n')
    expect(all).not.toMatch(/FIXED_ASSIGNMENT|fixed assignment/i)
    // names are legitimately in the directory; what must not exist is any pairing of the hidden names
    expect(all).not.toMatch(new RegExp(`${GA}[^]{0,80}${RA}|${GB}[^]{0,80}${RB}`))
  })

  it('keeps all four fixed people in the pool: each gives once and receives once, and the two others also get their own recipient', async () => {
    await openAndJoin(everyone)
    expect((await draw()).status).toBe(200)
    const ps = await pairs()
    for (const who of [GA, RA, GB, RB]) {
      expect(ps.filter(([g]) => g === who)).toHaveLength(1)
      expect(ps.filter(([, r]) => r === who)).toHaveLength(1)
    }
    // RA and RB are recipients of the fixed pairs, yet still give to somebody else of their own.
    expect(ps.find(([g]) => g === RA)![1]).not.toBe(RA)
    expect(ps.find(([g]) => g === RB)![1]).not.toBe(RB)
    // a fixed recipient is received only from the fixed giver
    expect(ps.filter(([, r]) => r === RA)).toEqual([[GA, RA]])
    expect(ps.filter(([, r]) => r === RB)).toEqual([[GB, RB]])
  })

  it('does not expose any assignment to the public or to a non-member', async () => {
    await openAndJoin(everyone)
    await draw()
    const gid = (await json(await call('admin', 'GET', '/company/admin/overview'))).groupId
    for (const path of ['/company/roster', `/groups/${gid}/my-santa`, `/groups/${gid}/assignments`, `/groups/${gid}/draw`]) {
      const text = await (await call(null, 'GET', path)).text()
      expect(text).not.toMatch(new RegExp(`${GA}[^]{0,80}${RA}|${GB}[^]{0,80}${RB}`))
    }
    expect((await call(null, 'GET', `/groups/${gid}/assignments`)).status).toBeGreaterThanOrEqual(400)
  })

  it('rejects impossible or invalid draws safely, without saving anything', () => {
    const ids = ['a', 'b', 'c', 'd', 'e']
    expect(computeDraw({ memberIds: ids, exclusions: [], forced: [{ giverId: 'a', receiverId: 'a' }] }).ok).toBe(false) // self
    expect(computeDraw({ memberIds: ids, exclusions: [], forced: [{ giverId: 'a', receiverId: 'b' }, { giverId: 'c', receiverId: 'b' }] }).ok).toBe(false) // duplicate recipient
    expect(computeDraw({ memberIds: ids, exclusions: [], forced: [{ giverId: 'a', receiverId: 'zzz' }] }).ok).toBe(false) // missing person
    expect(computeDraw({ memberIds: ['a', 'a', 'b'], exclusions: [] }).ok).toBe(false) // duplicate identity
    expect(computeDraw({ memberIds: ['a', 'b'], exclusions: [] }).ok).toBe(false) // too few
    expect(computeDraw({ memberIds: ids, exclusions: ids.flatMap((g) => ids.filter((r) => r !== g && g === 'a').map((r) => [g, r] as [string, string])) }).ok).toBe(false) // one giver blocked from everyone
  })

  it('has no sample participants anywhere in the app source', () => {
    const files: string[] = []
    const walk = (dir: string) => { for (const e of readdirSync(dir, { withFileTypes: true })) { const f = `${dir}/${e.name}`; if (e.isDirectory()) walk(f); else if (/\.(tsx?|json)$/.test(e.name)) files.push(f) } }
    walk('src'); walk('worker/src'); walk('database/schema')
    for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toMatch(/Sample (One|Two|Three|Four|[1-4])\b/)
  })

  it('serves the wheel names from the database to signed-in people only: empty before import, exact spellings after, stable on refresh, no assignments', async () => {
    await claim()
    expect((await call(null, 'GET', '/company/wheel')).status).toBe(401) // anonymous visitors never see the names
    const before = await call('admin', 'GET', '/company/wheel')
    expect(before.status).toBe(200)
    expect((await json(before)).names).toEqual([])
    const odd = ['Zoë  Ørsted', 'amol memane', 'Rati Choundawar']
    await addEmployees(odd)
    const a = await json(await call('admin', 'GET', '/company/wheel'))
    const b = await json(await call('admin', 'GET', '/company/wheel'))
    expect([...a.names].sort()).toEqual([...odd].sort()) // byte-for-byte: capitals, accents and spacing untouched
    expect(b).toEqual(a)
    expect(Object.keys(a)).toEqual(['names'])
    expect(before.headers.get('cache-control')).toBe('no-store')
  })

  it('shows the admin how many gift ideas each person has added, never the ideas themselves', async () => {
    await openAndJoin(everyone)
    const [m] = await db.select().from(groupMembers).where(eq(groupMembers.displayName, GA))
    const [w] = await db.insert(wishlists).values({ ownerMemberId: m.id, groupId: m.groupId }).returning()
    await db.insert(wishlistItems).values({ wishlistId: w.id, title: 'A very secret gift idea' })
    const list = await json<{ employees: { name: string; wishlistItems: number }[] }>(await call('admin', 'GET', '/company/admin/employees'))
    expect(list.employees.find((e) => e.name === GA)!.wishlistItems).toBe(1)
    expect(list.employees.find((e) => e.name === RA)!.wishlistItems).toBe(0)
    expect((await json(await call('admin', 'GET', '/company/admin/overview'))).totals.wishlistsStarted).toBe(1)
    expect(JSON.stringify(list)).not.toContain('secret gift idea')
  })
})

describe('notes, messages and gift preferences', () => {
  const guest = (label: string, method: string, path: string, body?: unknown) => call(null, method, path, body, ENV, asGuest(label))
  const gidOf = async () => (await json(await call('admin', 'GET', '/company/admin/overview'))).groupId as string
  const setup = async () => { await openAndJoin(everyone); return gidOf() }

  it('lets the admin see every name, and shows who has logged in and what they have submitted', async () => {
    const gid = await setup()
    await guest(OTHERS[0], 'POST', `/groups/${gid}/organizer-messages`, { kind: 'question', body: 'Is a gift card ok?' })
    const list = await json<{ employees: { name: string; loggedIn: boolean; lastLogin: string | null; accountCreated: boolean; messagesSent: number; hasPreferences: boolean; hasCode: boolean }[] }>(await call('admin', 'GET', '/company/admin/employees?sort=last-login'))
    expect(list.employees.map((e) => e.name).sort()).toEqual([...everyone].sort())
    const asha = list.employees.find((e) => e.name === OTHERS[0])!
    expect(asha).toMatchObject({ loggedIn: true, accountCreated: true, messagesSent: 1, hasPreferences: false, hasCode: true })
    expect(asha.lastLogin).toBeTruthy()
    expect(JSON.stringify(list)).not.toMatch(/hash|"code"/i) // issue state only, never a code or a hash
  })

  it('shows submitted messages to the admin only, and each participant only their own', async () => {
    const gid = await setup()
    expect((await guest(OTHERS[0], 'POST', `/groups/${gid}/organizer-messages`, { kind: 'feedback', body: 'Great idea!' })).status).toBe(201)
    expect((await guest(OTHERS[1], 'POST', `/groups/${gid}/organizer-messages`, { kind: 'request', body: 'Can we move the date?' })).status).toBe(201)
    const admin = await json<{ items: { name: string; body: string; read: boolean; status: string }[] }>(await call('admin', 'GET', '/company/admin/notes?type=messages'))
    expect(admin.items.map((i) => i.name).sort()).toEqual([OTHERS[0], OTHERS[1]])
    expect(admin.items.every((i) => !i.read && i.status === 'pending')).toBe(true)
    const mine = await json<{ messages: { body: string }[] }>(await guest(OTHERS[0], 'GET', `/groups/${gid}/organizer-messages`))
    expect(mine.messages.map((m) => m.body)).toEqual(['Great idea!'])
    expect(JSON.stringify(mine)).not.toContain('move the date')
    expect((await call('visitor', 'GET', `/groups/${gid}/organizer-messages`)).status).toBe(404) // not a member
    expect((await call('visitor', 'GET', '/company/admin/notes?type=messages')).status).toBe(404) // not the admin
    expect((await call(null, 'GET', `/groups/${gid}/organizer-messages`)).status).toBe(401)
  })

  it('lets the admin mark messages read and resolved and reply, and tells the participant', async () => {
    const gid = await setup()
    const sent = await json(await guest(OTHERS[0], 'POST', `/groups/${gid}/organizer-messages`, { kind: 'question', body: 'What is the budget?' }))
    const patch = await call('admin', 'PATCH', `/company/admin/notes/${sent.id}`, { response: 'See the event page.' })
    expect(patch.status).toBe(200)
    const after = await json(await guest(OTHERS[0], 'GET', `/groups/${gid}/organizer-messages`))
    expect(after.messages[0]).toMatchObject({ status: 'resolved', response: 'See the event page.' })
    expect(Object.keys(after.messages[0])).not.toContain('adminReadAt')
    const item = (await json(await call('admin', 'GET', '/company/admin/notes?type=messages&status=resolved'))).items[0]
    expect(item.read).toBe(true)
    expect((await call('admin', 'PATCH', `/company/admin/notes/${sent.id}`, {})).status).toBe(400)
  })

  it('keeps personal notes private: owner only, and the admin sees one only after it is shared', async () => {
    const gid = await setup()
    const mine = await json(await guest(OTHERS[0], 'POST', `/groups/${gid}/personal-notes`, { body: 'Buy wrapping paper for the secret recipient' }))
    await guest(OTHERS[1], 'POST', `/groups/${gid}/personal-notes`, { body: 'My other private reminder' })
    // not visible to the admin through any admin view
    const adminViews = [
      await (await call('admin', 'GET', '/company/admin/notes?type=messages')).text(),
      await (await call('admin', 'GET', '/company/admin/notes?type=shared-notes')).text(),
      await (await call('admin', 'GET', '/company/admin/notes?type=preferences')).text(),
      await (await call('admin', 'GET', '/company/admin/employees')).text(),
      await (await call('admin', 'GET', '/company/admin/notes/summary')).text(),
    ].join('\n')
    expect(adminViews).not.toMatch(/wrapping paper|private reminder/)
    // owner only: another participant cannot read, change, delete or share it (no IDOR)
    expect(JSON.stringify(await json(await guest(OTHERS[1], 'GET', `/groups/${gid}/personal-notes`)))).not.toContain('wrapping paper')
    expect((await guest(OTHERS[1], 'PUT', `/groups/${gid}/personal-notes/${mine.id}`, { body: 'hijack' })).status).toBe(404)
    expect((await guest(OTHERS[1], 'DELETE', `/groups/${gid}/personal-notes/${mine.id}`)).status).toBe(404)
    expect((await guest(OTHERS[1], 'POST', `/groups/${gid}/personal-notes/${mine.id}/share`)).status).toBe(404)
    expect((await Promise.resolve(guest(OTHERS[0], 'GET', `/groups/${gid}/personal-notes`)).then((r) => json(r))).notes[0].body).toContain('wrapping paper')
    // sharing sends a copy, only then does the admin see it
    expect((await guest(OTHERS[0], 'POST', `/groups/${gid}/personal-notes/${mine.id}/share`)).status).toBe(200)
    const shared = await json(await call('admin', 'GET', '/company/admin/notes?type=shared-notes'))
    expect(shared.items).toHaveLength(1)
    expect(shared.items[0]).toMatchObject({ name: OTHERS[0], kind: 'shared_note' })
    // the shared copy is a snapshot: editing or deleting the private note does not change it, and nothing else is exposed
    await guest(OTHERS[0], 'PUT', `/groups/${gid}/personal-notes/${mine.id}`, { body: 'Edited afterwards' })
    expect((await json(await call('admin', 'GET', '/company/admin/notes?type=shared-notes'))).items[0].body).toContain('wrapping paper')
    expect((await Promise.resolve(call('admin', 'GET', '/company/admin/notes?type=messages')).then((r) => json(r))).items).toHaveLength(0)
    expect((await guest(OTHERS[0], 'DELETE', `/groups/${gid}/personal-notes/${mine.id}`)).status).toBe(204)
    expect((await Promise.resolve(guest(OTHERS[0], 'GET', `/groups/${gid}/personal-notes`)).then((r) => json(r))).notes).toHaveLength(0)
  })

  it('gives a giver only their own recipient\'s shared preferences, and nobody else', async () => {
    const gid = await setup()
    await draw()
    const truth = await pairs()
    const prefs = (n: string) => ({ categories: `books-${n}`, hobbies: `hobby-${n}`, colours: 'green', preferences: 'no perfume', specialRequests: 'vegetarian treats', importantInfo: 'allergic to nuts', productLink: 'https://example.com/item', shareWithGiver: true })
    for (const n of everyone) expect((await guest(n, 'PUT', `/groups/${gid}/gift-preferences`, prefs(n))).status).toBe(200)
    for (const [giver, receiver] of truth) {
      const seen = await json(await guest(giver, 'GET', `/groups/${gid}/my-santa/preferences`))
      expect(seen).toMatchObject({ available: true, categories: `books-${receiver}`, hobbies: `hobby-${receiver}` })
      const text = JSON.stringify(seen)
      for (const n of everyone) if (n !== receiver) expect(text).not.toContain(`books-${n}`) // never anybody else's
      expect(text).not.toContain(giver) // never names the giver, and carries no ids or names at all
      expect(Object.keys(seen)).not.toContain('memberId')
    }
    // the recipient can switch sharing off: then the giver gets nothing at all
    const [g0, r0] = truth[0]
    await guest(r0, 'PUT', `/groups/${gid}/gift-preferences`, { ...prefs(r0), shareWithGiver: false })
    expect(await json(await guest(g0, 'GET', `/groups/${gid}/my-santa/preferences`))).toEqual({ available: false })
    // not signed in, or not a member: nothing
    expect((await call(null, 'GET', `/groups/${gid}/my-santa/preferences`)).status).toBe(401)
    expect((await call('visitor', 'GET', `/groups/${gid}/my-santa/preferences`)).status).toBe(404)
    // and the admin can review everything submitted for event management
    const review = await json(await call('admin', 'GET', '/company/admin/notes?type=preferences'))
    expect(review.items).toHaveLength(everyone.length)
  })

  it('rejects unsafe or oversized input and blocks the assignment from leaking through preference endpoints', async () => {
    const gid = await setup()
    expect((await guest(OTHERS[0], 'POST', `/groups/${gid}/organizer-messages`, { kind: 'question', body: '' })).status).toBe(400)
    expect((await guest(OTHERS[0], 'POST', `/groups/${gid}/organizer-messages`, { kind: 'hack', body: 'x' })).status).toBe(400)
    expect((await guest(OTHERS[0], 'POST', `/groups/${gid}/personal-notes`, { body: 'x'.repeat(2001) })).status).toBe(400)
    expect((await guest(OTHERS[0], 'PUT', `/groups/${gid}/gift-preferences`, { productLink: 'javascript:alert(1)' })).status).toBe(400)
    expect((await guest(OTHERS[0], 'GET', `/groups/${gid}/my-santa/preferences`)).status).toBe(404) // no draw yet: no match to reveal
  })

  it('records admin code and participant changes in the audit log without ever storing a code', async () => {
    await setup()
    const [first] = await db.select().from(groupMembers)
    expect(first).toBeTruthy()
    const emp = (await json<{ employees: { id: string; name: string }[] }>(await call('admin', 'GET', '/company/admin/employees'))).employees[0]
    const reset = await json<{ code: string }>(await call('admin', 'POST', `/company/admin/employees/${emp.id}/code`))
    expect(reset.code).toMatch(/^[A-Z0-9]{5}-[A-Z0-9]{5}$/)
    const logs = await db.select().from(auditLogs)
    expect(logs.some((l) => l.action === 'company.admin.post' && JSON.stringify(l.metadata).includes(`/employees/${emp.id}/code`))).toBe(true)
    expect(JSON.stringify(logs)).not.toContain(reset.code)
  })

  it('keeps access codes out of every public endpoint and serves the shared event link', async () => {
    const codes = await openAndJoin(everyone)
    const all = [...codes.values()].map((c) => c.code)
    const publicBodies = [await (await call(null, 'GET', '/company/roster')).text(), await (await call('admin', 'GET', '/company/wheel')).text(), await (await call(null, 'GET', '/company/event')).text()].join('\n')
    for (const code of all) expect(publicBodies).not.toContain(code)
    expect(publicBodies).not.toMatch(/accessCodeHash|access_code/i)
    const ev = await json(await call(null, 'GET', '/company/event'))
    expect(ev).toMatchObject({ exists: true, joinOpen: true, participants: everyone.length })
    expect(Object.keys(ev).sort()).toEqual(['currency', 'description', 'exchangeDate', 'exists', 'joinOpen', 'maxBudget', 'minBudget', 'name', 'participants'])
  })

  it('routes people to the right place: the admin flag comes from the server, never from a name', async () => {
    await openAndJoin(everyone)
    expect((await json(await call('admin', 'GET', '/me'))).isAdmin).toBe(true)
    expect((await json(await call('impostor', 'GET', '/me'))).isAdmin).toBe(false)
    expect((await json(await call(null, 'GET', '/me', undefined, ENV, asGuest(OTHERS[0])))).isAdmin).toBeFalsy()
  })
})
