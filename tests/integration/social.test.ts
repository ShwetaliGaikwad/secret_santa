import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { HTTPException } from 'hono/http-exception'
import type { Db } from '../../worker/src/db'
import { assignments, auditLogs, groupMembers, groups, guestSessions, notifications, user } from '../../database/schema'
import { runDraw } from '../../worker/src/services/draw'
import { react, readThread, sendMessage, unreadSummary } from '../../worker/src/services/messages'
import { completeExchange, listNotifications, markRead, REMINDER_COOLDOWN_MS, sendReminders } from '../../worker/src/services/notifications'

const migration = readdirSync('database/migrations').filter((f) => f.endsWith('.sql')).sort().map((f) => readFileSync(`database/migrations/${f}`, 'utf8')).join('--> statement-breakpoint')
const status = async (fn: () => Promise<unknown>) => { try { await fn(); return 200 } catch (e) { return e instanceof HTTPException ? e.status : 500 } }

let db: Db & ReturnType<typeof drizzle>
let gid: string
let ms: { id: string; displayName: string; userId: string | null; guestSessionId: string | null }[]
let giverOf: Map<string, string> // receiverId -> giverId

beforeEach(async () => {
  const client = new PGlite()
  for (const s of migration.split('--> statement-breakpoint')) if (s.trim()) await client.exec(s)
  db = drizzle(client) as never
  const now = new Date()
  for (const id of ['org', 'u2', 'u3']) await db.insert(user).values({ id, name: id, email: `${id}@example.com`, emailVerified: true, createdAt: now, updatedAt: now })
  const [gs] = await db.insert(guestSessions).values({ tokenHash: 'h', displayName: 'Gus', expiresAt: new Date(Date.now() + 1e9) }).returning()
  const [g] = await db.insert(groups).values({ organizerId: 'org', name: 'T', exchangeDate: '2030-12-24', status: 'open' }).returning()
  gid = g.id
  ms = await db.insert(groupMembers).values([
    { groupId: g.id, displayName: 'Alice-Org', userId: 'org', status: 'joined' }, { groupId: g.id, displayName: 'Bobby-Two', userId: 'u2', status: 'joined' },
    { groupId: g.id, displayName: 'Carol-Three', userId: 'u3', status: 'joined' }, { groupId: g.id, displayName: 'Gus', guestSessionId: gs.id, status: 'guest' },
    { groupId: g.id, displayName: 'Pending', status: 'invited' },
  ]).returning()
  await runDraw(db, gid, 'org')
  giverOf = new Map((await db.select().from(assignments)).map((a) => [a.receiverId, a.giverId]))
})

const receiverOf = (giver: string) => [...giverOf].find(([, g]) => g === giver)![0]
const by = (id: string) => ms.find((m) => m.id === id)!

describe('anonymous messaging', () => {
  it('delivers both ways without ever exposing the sender or member ids', async () => {
    const santa = ms[0], target = by(receiverOf(santa.id))
    await sendMessage(db, gid, santa.id, 'to-recipient', 'Hi from your Santa')
    const seenByTarget = await readThread(db, gid, target.id, 'from-santa')
    expect(seenByTarget).toHaveLength(1)
    expect(seenByTarget[0]).toMatchObject({ mine: false, body: 'Hi from your Santa' })
    expect(Object.keys(seenByTarget[0]).sort()).toEqual(['body', 'createdAt', 'id', 'mine', 'reaction'])
    await sendMessage(db, gid, target.id, 'from-santa', 'Thanks!')
    const mine = await readThread(db, gid, santa.id, 'to-recipient')
    expect(mine.map((m) => [m.mine, m.body])).toEqual([[true, 'Hi from your Santa'], [false, 'Thanks!']])
  })
  it('refuses threads before the draw side exists and for people with no such role', async () => {
    const [m] = await db.insert(groupMembers).values({ groupId: gid, displayName: 'Late', status: 'invited' }).returning()
    expect(await status(() => sendMessage(db, gid, m.id, 'to-recipient', 'x'))).toBe(404)
    expect(await status(() => readThread(db, gid, m.id, 'from-santa'))).toBe(404)
  })
  it('notifies the other side once without naming the sender, until it is read', async () => {
    const santa = ms.find((m) => by(receiverOf(m.id)).userId)! // a giver whose receiver has an account
    const target = by(receiverOf(santa.id))
    await sendMessage(db, gid, santa.id, 'to-recipient', 'one'); await sendMessage(db, gid, santa.id, 'to-recipient', 'two')
    const n = (await db.select().from(notifications).where(eq(notifications.userId, target.userId!))).filter((x) => x.type === 'new_message')
    expect(n).toHaveLength(1)
    expect(JSON.stringify(n[0])).not.toContain(santa.displayName)
  })
  it('tracks unread counts and clears them on read', async () => {
    const santa = ms[0], target = by(receiverOf(santa.id))
    await sendMessage(db, gid, santa.id, 'to-recipient', 'a'); await sendMessage(db, gid, santa.id, 'to-recipient', 'b')
    expect((await unreadSummary(db, gid, target.id))['from-santa']).toBe(2)
    await readThread(db, gid, target.id, 'from-santa')
    expect((await unreadSummary(db, gid, target.id))['from-santa']).toBe(0)
  })
  it('allows reactions only on the other side\'s messages', async () => {
    const santa = ms[0], target = by(receiverOf(santa.id))
    const m = await sendMessage(db, gid, santa.id, 'to-recipient', 'gift hint')
    expect(await status(() => react(db, gid, santa.id, 'to-recipient', m.id, '❤️'))).toBe(404) // own message
    await react(db, gid, target.id, 'from-santa', m.id, '❤️')
    expect((await readThread(db, gid, santa.id, 'to-recipient'))[0].reaction).toBe('❤️')
  })
  it('does not let a third member touch someone else\'s message', async () => {
    const santa = ms[0], target = by(receiverOf(santa.id))
    const m = await sendMessage(db, gid, santa.id, 'to-recipient', 'private')
    const stranger = ms.find((x) => x.id !== santa.id && x.id !== target.id && x.userId)!
    for (const t of ['to-recipient', 'from-santa'] as const) {
      const seen = await readThread(db, gid, stranger.id, t).catch(() => [])
      expect(JSON.stringify(seen)).not.toContain('private')
    }
    expect(await status(() => react(db, gid, stranger.id, 'from-santa', m.id, '👍'))).toBe(404)
  })
})

describe('notifications', () => {
  it('lists only my own, counts unread, and ignores foreign ids when marking read', async () => {
    const mine = await listNotifications(db, { kind: 'user', userId: 'u2' })
    expect(mine.items.length).toBeGreaterThan(0) // draw_completed
    const theirs = await listNotifications(db, { kind: 'user', userId: 'u3' })
    await markRead(db, { kind: 'user', userId: 'u2' }, theirs.items.map((i) => i.id))
    expect((await listNotifications(db, { kind: 'user', userId: 'u3' })).unread).toBe(theirs.unread)
    await markRead(db, { kind: 'user', userId: 'u2' })
    expect((await listNotifications(db, { kind: 'user', userId: 'u2' })).unread).toBe(0)
  })
  it('guests receive their own notifications', async () => {
    const gus = ms.find((m) => m.guestSessionId)!
    const n = await listNotifications(db, { kind: 'guest', guestSessionId: gus.guestSessionId! })
    expect(n.items.some((i) => i.type === 'draw_completed')).toBe(true)
  })
})

describe('reminders and completion', () => {
  it('reminds reachable members once per 24h and only for the organizer', async () => {
    expect(await status(() => sendReminders(db, gid, 'u2'))).toBe(404)
    const r = await sendReminders(db, gid, 'org')
    expect(r.notified).toBe(3) // u2, u3, guest (not the organizer, not the pending placeholder)
    expect(await status(() => sendReminders(db, gid, 'org'))).toBe(429)
    const later = new Date(Date.now() + REMINDER_COOLDOWN_MS + 1000)
    expect((await sendReminders(db, gid, 'org', later)).notified).toBe(3)
    expect((await db.select().from(auditLogs)).filter((a) => a.action === 'reminder.sent')).toHaveLength(2)
  })
  it('completes the exchange once, organizer only, and keeps messaging and results intact', async () => {
    expect(await status(() => completeExchange(db, gid, 'u2'))).toBe(404)
    await completeExchange(db, gid, 'org'); await completeExchange(db, gid, 'org')
    expect((await db.select().from(groups))[0].status).toBe('completed')
    expect((await db.select().from(notifications)).filter((n) => n.type === 'event_completed')).toHaveLength(4)
    expect(await status(() => sendMessage(db, gid, ms[0].id, 'to-recipient', 'still works'))).toBe(200)
  })
})
