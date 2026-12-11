import { and, eq, inArray, sql } from 'drizzle-orm'
import { employees } from '../../../database/schema'
import type { Db } from '../db'
import { employeeSchema } from '../validation'
import { normEmail } from '../utils/http'

/** Hands out EMP-0001, EMP-0002 ... skipping codes that are already taken. */
export function codeAllocator(taken: Set<string>): () => string {
  let n = 0
  return () => {
    let code: string
    do { n++; code = `EMP-${String(n).padStart(4, '0')}` } while (taken.has(code.toLowerCase()))
    taken.add(code.toLowerCase())
    return code
  }
}

export type RowStatus = 'new' | 'update' | 'duplicate' | 'invalid'
export interface PreviewRow {
  line: number
  status: RowStatus
  reason?: string
  data?: ReturnType<typeof employeeSchema.parse>
}

const ALIASES: Record<string, string> = {
  employeeid: 'employeeCode', empid: 'employeeCode', id: 'employeeCode', employeecode: 'employeeCode', code: 'employeeCode',
  name: 'name', fullname: 'name', employeename: 'name',
  email: 'email', emailaddress: 'email', mail: 'email',
  department: 'department', dept: 'department',
  designation: 'designation', title: 'designation', role: 'designation', jobtitle: 'designation',
  location: 'location', city: 'location', office: 'location',
  optin: 'optedIn', optedin: 'optedIn', participate: 'optedIn', participating: 'optedIn',
}
const TRUE = new Set(['yes', 'y', 'true', '1', 'opt-in', 'optin', 'in'])

/** Maps loosely-named spreadsheet headers onto the schema fields. Unknown columns are ignored. */
export function normalizeRow(raw: Record<string, string>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(raw)) {
    const key = ALIASES[k.toLowerCase().replace(/[^a-z]/g, '')]
    if (!key) continue
    out[key] = key === 'optedIn' ? TRUE.has(String(v).trim().toLowerCase()) : String(v).trim()
  }
  return out
}

/** Validates rows and classifies each against the existing directory and against earlier rows in the file. */
export async function previewImport(db: Db, ownerId: string, rows: Record<string, string>[], onDuplicate: 'skip' | 'update'): Promise<PreviewRow[]> {
  const existing = await db.select({ code: employees.employeeCode, email: employees.emailNormalized, name: employees.name }).from(employees).where(eq(employees.ownerId, ownerId))
  const codes = new Set(existing.map((e) => e.code.toLowerCase()))
  const names = new Set(existing.map((e) => e.name.toLowerCase()))
  const seenNames = new Set<string>()
  const nextCode = codeAllocator(new Set(codes))
  const emails = new Set(existing.map((e) => e.email).filter(Boolean) as string[])
  const seenCodes = new Set<string>()
  const seenEmails = new Set<string>()
  return rows.map((raw, i) => {
    const line = i + 1
    const parsed = employeeSchema.safeParse(normalizeRow(raw))
    if (!parsed.success) return { line, status: 'invalid', reason: parsed.error.issues[0]?.message ?? 'Invalid row.' }
    const d = parsed.data
    const nameKey = d.name.toLowerCase()
    if (seenNames.has(nameKey)) return { line, status: 'duplicate', reason: 'Repeated name in this file.', data: d }
    const nameTaken = names.has(nameKey) && (d.employeeCode === '' || !codes.has(d.employeeCode.toLowerCase()))
    if (nameTaken) return { line, status: 'duplicate', reason: 'This name is already in the directory.', data: d }
    seenNames.add(nameKey)
    if (d.employeeCode === '') d.employeeCode = nextCode()
    const code = d.employeeCode.toLowerCase()
    const email = normEmail(d.email)
    if (seenCodes.has(code)) return { line, status: 'duplicate', reason: 'Repeated Employee ID in this file.', data: d }
    if (email && seenEmails.has(email)) return { line, status: 'duplicate', reason: 'Repeated email in this file.', data: d }
    seenCodes.add(code); if (email) seenEmails.add(email)
    if (codes.has(code)) return onDuplicate === 'update'
      ? { line, status: 'update', reason: 'Employee ID exists; it will be updated.', data: d }
      : { line, status: 'duplicate', reason: 'Employee ID already exists.', data: d }
    if (email && emails.has(email)) return { line, status: 'duplicate', reason: 'Email already belongs to another employee.', data: d }
    return { line, status: 'new', data: d }
  })
}

export async function commitImport(db: Db, ownerId: string, preview: PreviewRow[]) {
  const fresh = preview.filter((p) => p.status === 'new' && p.data)
  const updates = preview.filter((p) => p.status === 'update' && p.data)
  await db.transaction(async (tx) => {
    if (fresh.length) {
      await tx.insert(employees).values(fresh.map((p) => ({ ...p.data!, ownerId, emailNormalized: normEmail(p.data!.email) })))
    }
    for (const p of updates) {
      const d = p.data!
      await tx.update(employees).set({ name: d.name, email: d.email ?? null, emailNormalized: normEmail(d.email), department: d.department, designation: d.designation, location: d.location, optedIn: d.optedIn, updatedAt: new Date() })
        .where(and(eq(employees.ownerId, ownerId), sql`lower(${employees.employeeCode}) = ${d.employeeCode.toLowerCase()}`))
    }
  })
  return { created: fresh.length, updated: updates.length }
}

const csvCell = (v: string) => {
  // Neutralise spreadsheet formula injection, then quote.
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}
export const CSV_HEADERS = ['Employee ID', 'Name', 'Email', 'Department', 'Designation', 'Location', 'Opt-in'] as const
export function toCsv(rows: (typeof employees.$inferSelect)[]) {
  const lines = [CSV_HEADERS.join(',')]
  for (const e of rows) lines.push([e.employeeCode, e.name, e.email ?? '', e.department, e.designation, e.location, e.optedIn ? 'Yes' : 'No'].map(csvCell).join(','))
  return lines.join('\r\n') + '\r\n'
}
export const TEMPLATE_CSV = `${CSV_HEADERS.join(',')}\r\n`

export { inArray }
