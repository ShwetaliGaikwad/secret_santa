import { Hono } from 'hono'
import { setCookie } from 'hono/cookie'
import { HTTPException } from 'hono/http-exception'
import { createMiddleware } from 'hono/factory'
import { and, eq, ne } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { z } from 'zod'
import type { AppEnv } from '../middleware/context'
import { GUEST_COOKIE, requirePrincipal, requireUser } from '../middleware/context'
import { isProd } from '../env'
import { assignments, auditLogs, companyEvent, employees, groupMembers, groups, wishlistItems, wishlists } from '../../../database/schema'
import { adminNoteUpdateSchema, employeeImportSchema, employeePatchSchema, employeeSchema, uuidParam } from '../validation'
import { parseBody, parseId, normEmail } from '../utils/http'
import { codeAllocator, commitImport, previewImport } from '../services/employees'
import { claimAdmin, GUEST_DAYS, getEvent, isAdmin, issueCode, issueMissingCodes, joinWithCode, listEmployees, overview, publicEvent, publicRoster, wheelNames, spinsStarted, adminNotes, adminUpdateNote, type EmployeeSort, type NoteType } from '../services/company'
import { notifyReply } from '../services/notes'
import { fixedRulesFromEnv, resolveFixedPairs } from '../services/fixedAssignments'
import { resetDraw } from '../services/draw'
import { spinProgress } from '../services/spin'

const r = new Hono<AppEnv>()
const adminId = (c: { var: { principal: unknown } }) => (c.var.principal as { userId: string }).userId

/** Server-side authority: a signed-in account that has a row in admin_accounts. Names and client flags are never consulted. */
const requireAdmin = createMiddleware<AppEnv>(async (c, next) => {
  const p = c.var.principal
  if (p?.kind !== 'user' || !(await isAdmin(c.var.db, p.userId))) throw new HTTPException(404, { message: 'Not found.' }) // 404: do not advertise the admin area
  c.header('Cache-Control', 'no-store')
  await next()
})

// ---------- Public: employees joining through the shared link ----------
r.get('/event', async (c) => { c.header('Cache-Control', 'no-store'); return c.json(await publicEvent(c.var.db)) })
/** Names of everyone on the wheel: only for signed-in participants and the admin, never the open internet. */
r.get('/wheel', requirePrincipal, async (c) => { c.header('Cache-Control', 'no-store'); return c.json(await wheelNames(c.var.db)) })
r.get('/roster', async (c) => { c.header('Cache-Control', 'no-store'); return c.json(await publicRoster(c.var.db)) })

r.post('/join', async (c) => {
  const body = await parseBody(c, z.object({ employeeId: z.uuid(), code: z.string().min(4).max(40) }))
  const { groupId, token } = await joinWithCode(c.var.db, body.employeeId, body.code)
  setCookie(c, GUEST_COOKIE, token, { httpOnly: true, secure: isProd(c.env), sameSite: 'Lax', path: '/api', maxAge: GUEST_DAYS * 86_400 })
  c.header('Cache-Control', 'no-store')
  return c.json({ groupId })
})

// ---------- Administrator ----------
r.post('/admin/claim', requireUser, async (c) => {
  const body = await parseBody(c, z.object({ setupCode: z.string().min(1).max(200) }))
  await claimAdmin(c.var.db, adminId(c), body.setupCode, c.env.ADMIN_SETUP_CODE)
  return c.json({ admin: true })
})

const admin = new Hono<AppEnv>()
admin.use('*', requireUser, requireAdmin)
/** Every successful administrator change is recorded: who, which request path (it carries the record id). Bodies (and so access codes) are never stored. */
admin.use('*', async (c, next) => {
  await next()
  if (c.req.method === 'GET' || c.res.status >= 400) return
  const ev = await getEvent(c.var.db)
  await c.var.db.insert(auditLogs).values({ groupId: ev?.groupId ?? null, actorUserId: adminId(c), action: `company.admin.${c.req.method.toLowerCase()}`, metadata: { path: c.req.path } })
})

admin.get('/overview', async (c) => c.json(await overview(c.var.db, adminId(c))))

admin.get('/employees', async (c) => {
  const f = c.req.query('filter')
  const filter = f === 'joined' || f === 'not-joined' ? f : 'all'
  const so = c.req.query('sort')
  const sort: EmployeeSort = so === 'status' || so === 'last-login' ? so : 'name'
  return c.json({ employees: await listEmployees(c.var.db, adminId(c), c.req.query('q')?.slice(0, 80) || undefined, filter, sort) })
})

admin.post('/employees', async (c) => {
  const body = await parseBody(c, employeeSchema)
  const db = c.var.db, owner = adminId(c)
  await assertNotLocked(db)
  const taken = new Set((await db.select({ code: employees.employeeCode }).from(employees).where(eq(employees.ownerId, owner))).map((x) => x.code.toLowerCase()))
  const code = body.employeeCode || codeAllocator(taken)()
  try {
    const [row] = await db.insert(employees).values({ ...body, employeeCode: code, ownerId: owner, emailNormalized: normEmail(body.email), email: body.email ?? null }).returning({ id: employees.id })
    return c.json({ id: row.id }, 201)
  } catch (e) { throw duplicate(e) }
})

admin.patch('/employees/:id', async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const body = await parseBody(c, employeePatchSchema)
  const db = c.var.db, owner = adminId(c)
  const set: Record<string, unknown> = { ...body, updatedAt: new Date() }
  if ('email' in body) { set.emailNormalized = normEmail(body.email); set.email = body.email ?? null }
  if (body.employeeCode === '') delete set.employeeCode
  try {
    await db.transaction(async (tx) => {
      const rows = await tx.update(employees).set(set).where(and(eq(employees.id, id), eq(employees.ownerId, owner))).returning({ name: employees.name })
      if (!rows.length) throw new HTTPException(404, { message: 'Employee not found.' })
      await tx.update(groupMembers).set({ displayName: rows[0].name }).where(eq(groupMembers.employeeId, id))
    })
  } catch (e) { throw duplicate(e) }
  return c.body(null, 204)
})

admin.delete('/employees/:id', async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const db = c.var.db
  await assertNotLocked(db, 'remove people from')
  const [m] = await db.select({ id: groupMembers.id }).from(groupMembers).where(eq(groupMembers.employeeId, id)).limit(1)
  if (m) throw new HTTPException(409, { message: 'This person has already joined. Remove them from participants first.' })
  const rows = await db.delete(employees).where(and(eq(employees.id, id), eq(employees.ownerId, adminId(c)))).returning({ id: employees.id })
  if (!rows.length) throw new HTTPException(404, { message: 'Employee not found.' })
  return c.body(null, 204)
})

/** Import: send dryRun=true first to preview, then commit. CSV and Excel are both parsed in the browser into rows. */
admin.post('/employees/import', async (c) => {
  const body = await parseBody(c, employeeImportSchema)
  const db = c.var.db, owner = adminId(c)
  if (!body.dryRun) await assertNotLocked(db)
  const preview = await previewImport(db, owner, body.rows, body.onDuplicate)
  if (body.dryRun) return c.json({ preview })
  try { return c.json(await commitImport(db, owner, preview)) } catch (e) { throw duplicate(e) }
})

/** Shown once. Only hashes are stored, so a lost code is replaced, never recovered. */
admin.post('/employees/:id/code', async (c) => c.json({ code: await issueCode(c.var.db, adminId(c), parseId(c.req.param('id'), uuidParam)) }))
admin.post('/codes', async (c) => c.json({ codes: await issueMissingCodes(c.var.db, adminId(c)) }))

admin.put('/settings', async (c) => {
  const body = await parseBody(c, z.object({
    joinOpen: z.boolean().optional(), listComplete: z.boolean().optional(),
    name: z.string().trim().min(1).max(80).optional(), exchangeDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    minBudget: z.number().int().min(0).max(1_000_000).optional(), maxBudget: z.number().int().min(0).max(1_000_000).optional(),
  }).refine((v) => v.minBudget === undefined || v.maxBudget === undefined || v.maxBudget >= v.minBudget, 'Maximum budget must be at least the minimum.'))
  const db = c.var.db
  const ev = await getEvent(db)
  if (!ev) throw new HTTPException(404, { message: 'Event not found.' })
  if (body.listComplete === false && await spinsStarted(db, ev.groupId)) throw new HTTPException(409, { message: 'Spinning has started. Reset the draw before reopening the employee list.' })
  await db.transaction(async (tx) => {
    const flags = { ...(body.joinOpen !== undefined ? { joinOpen: body.joinOpen } : {}), ...(body.listComplete !== undefined ? { listComplete: body.listComplete } : {}) }
    if (Object.keys(flags).length) await tx.update(companyEvent).set(flags).where(eq(companyEvent.id, ev.id))
    const rest = { ...body }
    delete rest.joinOpen; delete rest.listComplete
    if (Object.keys(rest).length) {
      const cur = (await tx.select().from(groups).where(eq(groups.id, ev.groupId)))[0]
      const min = rest.minBudget ?? cur.minBudget, max = rest.maxBudget ?? cur.maxBudget
      if (max < min) throw new HTTPException(400, { message: 'Maximum budget must be at least the minimum.' })
      await tx.update(groups).set({ ...rest, updatedAt: new Date() }).where(eq(groups.id, ev.groupId))
    }
    await tx.insert(auditLogs).values({ groupId: ev.groupId, actorUserId: adminId(c), action: 'company.settings_changed', metadata: { fields: Object.keys(body) } })
  })
  return c.body(null, 204)
})

admin.get('/notes', async (c) => {
  const ev = await getEvent(c.var.db)
  if (!ev) throw new HTTPException(404, { message: 'Event not found.' })
  const t = c.req.query('type'), st = c.req.query('status')
  const type: NoteType = t === 'shared-notes' || t === 'preferences' ? t : 'messages'
  return c.json(await adminNotes(c.var.db, ev.groupId, { type, status: st === 'pending' || st === 'resolved' ? st : undefined, unread: c.req.query('unread') === '1', q: c.req.query('q')?.slice(0, 80) || undefined }))
})
admin.get('/notes/summary', async (c) => {
  const ev = await getEvent(c.var.db)
  if (!ev) throw new HTTPException(404, { message: 'Event not found.' })
  const [m, n, p] = await Promise.all([adminNotes(c.var.db, ev.groupId, { type: 'messages' }), adminNotes(c.var.db, ev.groupId, { type: 'shared-notes' }), adminNotes(c.var.db, ev.groupId, { type: 'preferences' })])
  const unread = (x: { items: unknown[] }) => (x.items as { read: boolean }[]).filter((i) => !i.read).length
  return c.json({ messages: m.items.length, unreadMessages: unread(m), sharedNotes: n.items.length, unreadSharedNotes: unread(n), preferences: p.items.length })
})
admin.patch('/notes/:id', async (c) => {
  const ev = await getEvent(c.var.db)
  if (!ev) throw new HTTPException(404, { message: 'Event not found.' })
  const id = parseId(c.req.param('id'), uuidParam)
  const row = await adminUpdateNote(c.var.db, ev.groupId, id, await parseBody(c, adminNoteUpdateSchema))
  if (row.response && row.respondedAt) await notifyReply(c.var.db, row.memberId)
  return c.json({ id: row.id, status: row.status })
})

/** The administrator is also a gift-giver, so she takes part under her own directory entry, signed in with her account. */
admin.post('/participate', async (c) => {
  const body = await parseBody(c, z.object({ employeeId: z.uuid() }))
  const db = c.var.db, owner = adminId(c)
  const ev = await getEvent(db)
  if (!ev) throw new HTTPException(404, { message: 'Event not found.' })
  await assertNotLocked(db, 'add people to')
  const [emp] = await db.select().from(employees).where(and(eq(employees.id, body.employeeId), eq(employees.ownerId, owner)))
  if (!emp) throw new HTTPException(404, { message: 'Employee not found.' })
  const [already] = await db.select({ id: groupMembers.id }).from(groupMembers).where(and(eq(groupMembers.groupId, ev.groupId), eq(groupMembers.userId, owner)))
  if (already) throw new HTTPException(409, { message: 'You are already taking part.' })
  try {
    await db.insert(groupMembers).values({ groupId: ev.groupId, userId: owner, employeeId: emp.id, displayName: emp.name, status: 'joined' })
  } catch (e) { throw duplicate(e, 'That person has already joined.') }
  return c.json({ groupId: ev.groupId }, 201)
})

admin.delete('/participants/:employeeId', async (c) => {
  const id = parseId(c.req.param('employeeId'), uuidParam)
  const db = c.var.db
  await assertNotLocked(db, 'remove people from')
  await db.delete(groupMembers).where(eq(groupMembers.employeeId, id))
  return c.body(null, 204)
})

/** Progress only: counts, never who got whom. The spin is the draw, so there is nothing for the organizer to finalize. */
admin.get('/draw/readiness', async (c) => {
  const db = c.var.db
  const ev = await getEvent(db)
  if (!ev) throw new HTTPException(404, { message: 'Event not found.' })
  const dir = await db.select({ id: employees.id, name: employees.name }).from(employees).where(eq(employees.ownerId, ev.adminUserId))
  const rules = fixedRulesFromEnv(c.env)
  const configured = !!rules && resolveFixedPairs(rules, dir, dir.map((e) => ({ id: e.id, displayName: e.name }))) !== null
  const { total, joined, spun } = await spinProgress(db, ev.groupId, ev.adminUserId)
  return c.json({ mode: 'spin', drawn: spun > 0, listComplete: ev.listComplete, participants: joined, total, waiting: Math.max(0, total - joined), spun, configurationValid: configured, enoughParticipants: total >= 3, ready: ev.listComplete && configured && total >= 3 })
})

/** Admin only (the whole admin router is guarded). Empty until someone has spun; read-only, never changes a match. */
admin.get('/assignments', async (c) => {
  const db = c.var.db
  const ev = await getEvent(db)
  if (!ev) throw new HTTPException(404, { message: 'Event not found.' })
  const giver = alias(groupMembers, 'giver'), receiver = alias(groupMembers, 'receiver')
  const rows = await db.select({ giver: giver.displayName, receiver: receiver.displayName }).from(assignments)
    .innerJoin(giver, eq(giver.id, assignments.giverId)).innerJoin(receiver, eq(receiver.id, assignments.receiverId))
    .where(eq(assignments.groupId, ev.groupId))
  rows.sort((a, b) => a.giver.localeCompare(b.giver))
  return c.json({ assignments: rows })
})

/** Admin only, read-only: every member's saved wishlist. Who reserved an item is never included. */
admin.get('/wishlists', async (c) => {
  const db = c.var.db
  const ev = await getEvent(db)
  if (!ev) throw new HTTPException(404, { message: 'Event not found.' })
  const members = await db.select({ id: groupMembers.id, name: groupMembers.displayName }).from(groupMembers).where(and(eq(groupMembers.groupId, ev.groupId), ne(groupMembers.status, 'invited')))
  const rows = await db.select({ owner: wishlists.ownerMemberId, title: wishlistItems.title, description: wishlistItems.description, category: wishlistItems.category, priority: wishlistItems.priority, estimatedPrice: wishlistItems.estimatedPrice, url: wishlistItems.url })
    .from(wishlistItems).innerJoin(wishlists, eq(wishlists.id, wishlistItems.wishlistId)).where(eq(wishlists.groupId, ev.groupId)).orderBy(wishlistItems.createdAt)
  const out = members.map((m) => ({ name: m.name, items: rows.filter((r) => r.owner === m.id).map((r) => ({ title: r.title, description: r.description, category: r.category, priority: r.priority, estimatedPrice: r.estimatedPrice, url: r.url })) }))
  out.sort((a, b) => a.name.localeCompare(b.name))
  return c.json({ wishlists: out })
})

const confirmSchema = (word: string) => z.object({ confirm: z.literal(word, { error: `Type ${word} to confirm.` }) })

/** There is no organizer draw any more: each person's spin fixes their own match. */
admin.post('/draw', async () => { throw new HTTPException(409, { message: 'There is no organizer draw. Each person spins the wheel and their match is final.' }) })

admin.post('/draw/reset', async (c) => {
  await parseBody(c, confirmSchema('RESET'))
  const ev = await getEvent(c.var.db)
  if (!ev) throw new HTTPException(404, { message: 'Event not found.' })
  await resetDraw(c.var.db, ev.groupId, adminId(c))
  return c.body(null, 204)
})

r.route('/admin', admin)

async function assertNotLocked(db: AppEnv['Variables']['db'], verb = 'change the list for') {
  const ev = await getEvent(db)
  if (!ev) return
  if (await spinsStarted(db, ev.groupId)) throw new HTTPException(409, { message: `Spinning has started, so you cannot ${verb} this event. Reset the draw first.` })
}
function duplicate(e: unknown, message = 'That name, employee ID or email is already in the directory.'): unknown {
  const text = String((e as { message?: string; cause?: { message?: string; code?: string } })?.message ?? '') + String((e as { cause?: { message?: string; code?: string } })?.cause?.message ?? '')
  const code = (e as { code?: string; cause?: { code?: string } })?.code ?? (e as { cause?: { code?: string } })?.cause?.code
  return code === '23505' || /duplicate key|unique/i.test(text) ? new HTTPException(409, { message }) : e
}
export default r
