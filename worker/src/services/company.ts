import { and, asc, desc, eq, ilike, isNotNull, ne, sql } from 'drizzle-orm'
import { HTTPException } from 'hono/http-exception'
import type { Db } from '../db'
import { adminAccounts, assignments, auditLogs, companyEvent, employees, groupMembers, giftPreferences, groups, guestSessions, organizerMessages, wishlistItems, wishlists } from '../../../database/schema'
import { randomToken, sha256Hex, timingSafeEqual } from '../utils/tokens'

export const MAX_FAILED_ATTEMPTS = 5
export const LOCK_MINUTES = 15
export const GUEST_DAYS = 60
/** No 0/O/1/I/L, so a code read aloud or copied by hand is hard to get wrong. */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

/** 10 characters from a 31-letter alphabet is about 49 bits, and 5 wrong tries lock the person for 15 minutes. */
export function newAccessCode(length = 10): string {
  const out: string[] = []
  const buf = new Uint32Array(1)
  const limit = Math.floor(2 ** 32 / CODE_ALPHABET.length) * CODE_ALPHABET.length
  while (out.length < length) {
    crypto.getRandomValues(buf)
    if (buf[0] < limit) out.push(CODE_ALPHABET[buf[0] % CODE_ALPHABET.length])
  }
  return `${out.slice(0, 5).join('')}-${out.slice(5).join('')}`
}
/** Codes are compared without case, spaces or the dash. */
export const normalizeCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '')
const hashCode = (employeeId: string, code: string) => sha256Hex(`ssw-code:${employeeId}:${normalizeCode(code)}`)

export async function isAdmin(db: Db, userId: string): Promise<boolean> {
  const [a] = await db.select({ id: adminAccounts.userId }).from(adminAccounts).where(eq(adminAccounts.userId, userId)).limit(1)
  return !!a
}

/** One-time claim: the first account that proves it knows the setup code becomes the only administrator. */
export async function claimAdmin(db: Db, userId: string, setupCode: string, expected: string | undefined): Promise<void> {
  const generic = new HTTPException(403, { message: 'Administrator setup is not available.' })
  if (!expected || expected.length < 12) throw generic // not configured on the server
  const ok = timingSafeEqual(await sha256Hex(setupCode), await sha256Hex(expected))
  if (!ok) throw generic
  await db.transaction(async (tx) => {
    const inserted = await tx.insert(adminAccounts).values({ userId }).onConflictDoNothing().returning()
    if (!inserted.length) {
      const [mine] = await tx.select().from(adminAccounts).where(eq(adminAccounts.userId, userId))
      if (!mine) throw new HTTPException(409, { message: 'An administrator already exists.' })
      return
    }
    const [g] = await tx.insert(groups).values({
      organizerId: userId, name: 'Company Secret Santa', description: 'Private company gift exchange.', exchangeDate: `${new Date().getUTCFullYear()}-12-23`,
      currency: 'INR', minBudget: 0, maxBudget: 0, status: 'open',
    }).returning()
    await tx.insert(companyEvent).values({ groupId: g.id, adminUserId: userId })
    await tx.insert(auditLogs).values({ groupId: g.id, actorUserId: userId, action: 'company.admin_created', metadata: {} })
  })
}

export async function getEvent(db: Db) {
  const [e] = await db.select().from(companyEvent).limit(1)
  return e ?? null
}

export async function overview(db: Db, adminUserId: string) {
  const ev = await getEvent(db)
  if (!ev) throw new HTTPException(404, { message: 'Event not found.' })
  const [g] = await db.select().from(groups).where(eq(groups.id, ev.groupId))
  const [{ total, withCode }] = await db.select({ total: sql<number>`count(*)::int`, withCode: sql<number>`count(${employees.accessCodeHash})::int` }).from(employees).where(eq(employees.ownerId, adminUserId))
  const [{ joined }] = await db.select({ joined: sql<number>`count(*)::int` }).from(groupMembers).where(and(eq(groupMembers.groupId, ev.groupId), isNotNull(groupMembers.employeeId), ne(groupMembers.status, 'invited')))
  const [{ wishlistsStarted }] = await db.select({ wishlistsStarted: sql<number>`count(distinct ${wishlists.ownerMemberId})::int` }).from(wishlists)
    .innerJoin(wishlistItems, eq(wishlistItems.wishlistId, wishlists.id)).where(eq(wishlists.groupId, ev.groupId))
  return {
    event: { name: g.name, exchangeDate: g.exchangeDate, minBudget: g.minBudget, maxBudget: g.maxBudget, currency: g.currency, joinOpen: ev.joinOpen, listComplete: ev.listComplete, status: g.status },
    groupId: ev.groupId,
    totals: { employees: total, withAccessCode: withCode, joined, notJoined: Math.max(0, total - joined), wishlistsStarted },
  }
}

/** Migration 0006 adds the notes/preferences tables. Until it is applied the rest of the app must keep working. */
export async function notesTablesReady(db: Db): Promise<{ messages: boolean; preferences: boolean }> {
  const r = await db.execute(sql`select to_regclass('public.organizer_messages') is not null as messages, to_regclass('public.gift_preferences') is not null as preferences`)
  const row = (r.rows?.[0] ?? (r as unknown as Record<string, unknown>[])[0]) as { messages: boolean; preferences: boolean }
  return { messages: !!row?.messages, preferences: !!row?.preferences }
}

export type EmployeeSort = 'name' | 'status' | 'last-login'
export async function listEmployees(db: Db, ownerId: string, q: string | undefined, filter: 'all' | 'joined' | 'not-joined', sort: EmployeeSort = 'name') {
  const eventRow = await getEvent(db)
  const ready = await notesTablesReady(db)
  const rows = await db.select({
    id: employees.id, employeeCode: employees.employeeCode, name: employees.name, email: employees.email, department: employees.department,
    designation: employees.designation, location: employees.location, hasCode: sql<boolean>`${employees.accessCodeHash} is not null`,
    lockedUntil: employees.lockedUntil, memberId: groupMembers.id, memberStatus: groupMembers.status, lastLogin: guestSessions.createdAt,
    messagesSent: ready.messages ? sql<number>`coalesce((select count(*) from organizer_messages om where om.member_id = ${groupMembers.id}), 0)::int` : sql<number>`0::int`,
    hasPreferences: ready.preferences ? sql<boolean>`exists (select 1 from gift_preferences gp where gp.member_id = ${groupMembers.id})` : sql<boolean>`false`,
    // a count only: what is on anyone's wishlist is never shown here
    wishlistItems: sql<number>`coalesce((select count(*) from wishlist_items wi join wishlists w on w.id = wi.wishlist_id where w.owner_member_id = ${groupMembers.id}), 0)::int`,
  }).from(employees)
    .leftJoin(groupMembers, and(eq(groupMembers.employeeId, employees.id), eq(groupMembers.groupId, eventRow?.groupId ?? '00000000-0000-0000-0000-000000000000')))
    .leftJoin(guestSessions, eq(guestSessions.id, groupMembers.guestSessionId))
    .where(and(eq(employees.ownerId, ownerId), q ? ilike(employees.name, `%${q.replace(/[\\%_]/g, '\\$&')}%`) : undefined))
    .orderBy(asc(sql`lower(${employees.name})`))
  // Joining creates the guest session, so its creation time is the latest sign-in. Account holders (the admin) have no guest session.
  const list = rows.map(({ memberId, memberStatus, lockedUntil, lastLogin, ...e }) => ({ ...e, joined: !!memberId && memberStatus !== 'invited', accountCreated: !!memberId && memberStatus !== 'invited', loggedIn: !!lastLogin, lastLogin, locked: !!lockedUntil && lockedUntil > new Date() }))
  const shown = filter === 'all' ? list : list.filter((e) => (filter === 'joined') === e.joined)
  if (sort === 'status') shown.sort((a, b) => Number(b.joined) - Number(a.joined) || a.name.localeCompare(b.name))
  if (sort === 'last-login') shown.sort((a, b) => (b.lastLogin?.getTime() ?? 0) - (a.lastLogin?.getTime() ?? 0) || a.name.localeCompare(b.name))
  return shown
}

/** Issues a fresh code and returns it once. Only its hash is stored. Re-issuing also clears any lockout. */
export async function issueCode(db: Db, ownerId: string, employeeId: string): Promise<string> {
  const code = newAccessCode()
  const rows = await db.update(employees).set({ accessCodeHash: await hashCode(employeeId, code), failedAttempts: 0, lockedUntil: null, updatedAt: new Date() })
    .where(and(eq(employees.id, employeeId), eq(employees.ownerId, ownerId))).returning({ id: employees.id })
  if (!rows.length) throw new HTTPException(404, { message: 'Employee not found.' })
  return code
}

export async function issueMissingCodes(db: Db, ownerId: string): Promise<{ id: string; name: string; employeeCode: string; code: string }[]> {
  const pending = await db.select({ id: employees.id, name: employees.name, employeeCode: employees.employeeCode }).from(employees)
    .where(and(eq(employees.ownerId, ownerId), sql`${employees.accessCodeHash} is null`)).orderBy(asc(sql`lower(${employees.name})`))
  const out = []
  for (const e of pending) out.push({ ...e, code: await issueCode(db, ownerId, e.id) })
  return out
}

/** Names for the public wheel: the directory as stored in the database, in the exact spelling imported. */
export async function wheelNames(db: Db) {
  const ev = await getEvent(db)
  if (!ev) return { names: [] as string[] }
  const rows = await db.select({ name: employees.name }).from(employees).where(eq(employees.ownerId, ev.adminUserId)).orderBy(asc(sql`lower(${employees.name})`))
  return { names: rows.map((r) => r.name) }
}

/** What people see before they have proven who they are: only names of people who have a code. */
export async function publicRoster(db: Db) {
  const ev = await getEvent(db)
  if (!ev || !ev.joinOpen) return { open: false, people: [] as { id: string; name: string }[] }
  const rows = await db.select({ id: employees.id, name: employees.name }).from(employees)
    .where(and(eq(employees.ownerId, ev.adminUserId), isNotNull(employees.accessCodeHash))).orderBy(asc(sql`lower(${employees.name})`))
  return { open: true, people: rows }
}

/**
 * Employee sign-in without email: official name + individual access code.
 * Wrong codes are counted per employee (not only per IP), and 5 misses lock that person for 15 minutes.
 * Every failure gives the same answer, so nobody learns whether a name has a code or is locked.
 */
export async function joinWithCode(db: Db, employeeId: string, code: string): Promise<{ groupId: string; token: string }> {
  const fail = new HTTPException(401, { message: 'That name and access code do not match. Check them or ask the organizer.' })
  const ev = await getEvent(db)
  if (!ev || !ev.joinOpen) throw new HTTPException(403, { message: 'Joining is not open yet.' })
  const attempt = await hashCode(employeeId, code)
  const token = randomToken()
  const result = await db.transaction(async (tx) => {
    const [emp] = await tx.select().from(employees).where(and(eq(employees.id, employeeId), eq(employees.ownerId, ev.adminUserId))).for('update')
    if (!emp || !emp.accessCodeHash) return { ok: false as const }
    if (emp.lockedUntil && emp.lockedUntil > new Date()) return { ok: false as const }
    if (!timingSafeEqual(attempt, emp.accessCodeHash)) {
      const failed = emp.failedAttempts + 1
      await tx.update(employees).set(failed >= MAX_FAILED_ATTEMPTS
        ? { failedAttempts: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) } : { failedAttempts: failed }).where(eq(employees.id, emp.id))
      return { ok: false as const }
    }
    await tx.update(employees).set({ failedAttempts: 0, lockedUntil: null }).where(eq(employees.id, emp.id))
    const [g] = await tx.select().from(groups).where(eq(groups.id, ev.groupId)).for('update')
    if (!g) return { ok: false as const }
    const [gs] = await tx.insert(guestSessions).values({ tokenHash: await sha256Hex(token), displayName: emp.name, expiresAt: new Date(Date.now() + GUEST_DAYS * 86_400_000) }).returning()
    const [existing] = await tx.select().from(groupMembers).where(and(eq(groupMembers.groupId, ev.groupId), eq(groupMembers.employeeId, emp.id)))
    if (existing) {
      // Same person, new device: the old browser session stops working. Never a second member.
      if (existing.userId) throw new HTTPException(409, { message: 'This person signs in with the administrator account.' })
      if (existing.guestSessionId) await tx.delete(guestSessions).where(eq(guestSessions.id, existing.guestSessionId))
      await tx.update(groupMembers).set({ guestSessionId: gs.id, status: 'guest' }).where(eq(groupMembers.id, existing.id))
    } else {
      if (g.status !== 'open' && g.status !== 'draft') throw new HTTPException(409, { message: 'The draw has already happened, so new people can no longer join.' })
      await tx.insert(groupMembers).values({ groupId: ev.groupId, guestSessionId: gs.id, employeeId: emp.id, displayName: emp.name, status: 'guest' })
    }
    return { ok: true as const, groupId: ev.groupId }
  })
  if (!result.ok) throw fail
  return { groupId: result.groupId, token }
}


/** Public, non-sensitive event facts for the shared landing page. */
export async function publicEvent(db: Db) {
  const ev = await getEvent(db)
  if (!ev) return { exists: false as const }
  const [g] = await db.select().from(groups).where(eq(groups.id, ev.groupId))
  const [{ joined }] = await db.select({ joined: sql<number>`count(*)::int` }).from(groupMembers).where(and(eq(groupMembers.groupId, ev.groupId), isNotNull(groupMembers.employeeId), ne(groupMembers.status, 'invited')))
  return { exists: true as const, name: g.name, description: g.description ?? '', exchangeDate: g.exchangeDate, minBudget: g.minBudget, maxBudget: g.maxBudget, currency: g.currency, joinOpen: ev.joinOpen, participants: joined }
}

export type NoteType = 'messages' | 'shared-notes' | 'preferences'
/**
 * Everything the organizer may review. Personal notes are NOT read here: only the copies a participant chose to
 * send (kind shared_note) exist in organizer_messages, so unshared notes are unreachable from any admin query.
 */
export async function adminNotes(db: Db, groupId: string, opts: { type: NoteType; status?: 'pending' | 'resolved'; unread?: boolean; q?: string }) {
  const like = opts.q ? `%${opts.q.replace(/[\\%_]/g, '\\$&')}%` : null
  const ready = await notesTablesReady(db)
  if (!ready.messages || !ready.preferences) return { type: opts.type, items: [] as never[], unavailable: true as const }
  if (opts.type === 'preferences') {
    const rows = await db.select({
      memberId: groupMembers.id, name: groupMembers.displayName, categories: giftPreferences.categories, hobbies: giftPreferences.hobbies, colours: giftPreferences.colours,
      preferences: giftPreferences.preferences, specialRequests: giftPreferences.specialRequests, importantInfo: giftPreferences.importantInfo,
      productLink: giftPreferences.productLink, shareWithGiver: giftPreferences.shareWithGiver, updatedAt: giftPreferences.updatedAt,
    }).from(giftPreferences).innerJoin(groupMembers, eq(groupMembers.id, giftPreferences.memberId))
      .where(and(eq(groupMembers.groupId, groupId), like ? ilike(groupMembers.displayName, like) : undefined)).orderBy(desc(giftPreferences.updatedAt))
    return { type: opts.type, items: rows }
  }
  const kindFilter = opts.type === 'shared-notes' ? sql`${organizerMessages.kind} = 'shared_note'` : sql`${organizerMessages.kind} <> 'shared_note'`
  const rows = await db.select({
    id: organizerMessages.id, name: groupMembers.displayName, kind: organizerMessages.kind, body: organizerMessages.body, status: organizerMessages.status,
    read: sql<boolean>`${organizerMessages.adminReadAt} is not null`, response: organizerMessages.response, respondedAt: organizerMessages.respondedAt, createdAt: organizerMessages.createdAt,
  }).from(organizerMessages).innerJoin(groupMembers, eq(groupMembers.id, organizerMessages.memberId))
    .where(and(eq(organizerMessages.groupId, groupId), kindFilter, opts.status ? eq(organizerMessages.status, opts.status) : undefined,
      opts.unread ? sql`${organizerMessages.adminReadAt} is null` : undefined,
      like ? sql`(${groupMembers.displayName} ilike ${like} or ${organizerMessages.body} ilike ${like})` : undefined)).orderBy(desc(organizerMessages.createdAt))
  return { type: opts.type, items: rows }
}

export async function adminUpdateNote(db: Db, groupId: string, noteId: string, patch: { read?: boolean; status?: 'pending' | 'resolved'; response?: string }) {
  const set: Partial<typeof organizerMessages.$inferInsert> = {}
  if (patch.read !== undefined) set.adminReadAt = patch.read ? new Date() : null
  if (patch.status) set.status = patch.status
  if (patch.response !== undefined && patch.response !== '') { set.response = patch.response; set.respondedAt = new Date(); set.adminReadAt = set.adminReadAt ?? new Date(); if (!patch.status) set.status = 'resolved' }
  if (!Object.keys(set).length) throw new HTTPException(400, { message: 'Nothing to update.' })
  const [row] = await db.update(organizerMessages).set(set).where(and(eq(organizerMessages.id, noteId), eq(organizerMessages.groupId, groupId))).returning()
  if (!row) throw new HTTPException(404, { message: 'Message not found.' })
  return row
}

/** True once anybody has spun: from then on the employee list is locked, because every spin depends on the full list. */
export async function spinsStarted(db: Db, groupId: string): Promise<boolean> {
  const [a] = await db.select({ id: assignments.id }).from(assignments).where(eq(assignments.groupId, groupId)).limit(1)
  return !!a
}
