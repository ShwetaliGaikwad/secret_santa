// Seeds the LOCAL in-process database through the real API: an admin, 12 test employees, codes, everyone joined.
// Test data only. Run after `npm run dev:local` on a fresh .local-db. Never point this at production.
import { writeFileSync, readFileSync } from 'node:fs'
const API = 'http://localhost:8787', ORIGIN = 'http://localhost:5173'
const setup = readFileSync('.dev.vars', 'utf8').match(/^ADMIN_SETUP_CODE=(.*)$/m)?.[1]
const ADMIN = { name: 'Local Admin', email: 'admin@local.test', password: 'LocalAdmin#2026' }
const jar = (r, c = '') => { const add = (r.headers.getSetCookie?.() ?? []).map((s) => s.split(';')[0]); const m = new Map(c.split('; ').filter(Boolean).map((x) => [x.split('=')[0], x])); add.forEach((x) => m.set(x.split('=')[0], x)); return [...m.values()].join('; ') }
const call = async (method, path, body, cookie = '') => { const r = await fetch(API + path, { method, headers: { 'content-type': 'application/json', origin: ORIGIN, cookie, 'x-forwarded-for': `10.0.0.${Math.floor(Math.random() * 250) + 1}` }, body: body ? JSON.stringify(body) : undefined }); const t = await r.text(); let j; try { j = JSON.parse(t) } catch { j = t } if (!r.ok) throw new Error(`${method} ${path} -> ${r.status} ${t.slice(0, 160)}`); return { j, cookie: jar(r, cookie) } }
if ((await (await fetch(`${API}/api/company/event`)).json()).exists) { console.log('Demo data already exists. Delete the .local-db folder to start over.'); process.exit(0) }
let { cookie } = await call('POST', '/api/auth/sign-up/email', ADMIN)
await call('POST', '/api/company/admin/claim', { setupCode: setup }, cookie)
import { existsSync } from 'node:fs'
// Real directory (names + ids) from .local-names.json if present, otherwise 12 test people. Local database only.
const dir = existsSync('.local-names.json') ? JSON.parse(readFileSync('.local-names.json', 'utf8')) : Array.from({ length: 12 }, (_, i) => ({ 'Employee ID': `T${String(i + 1).padStart(3, '0')}`, Name: `Test Person ${String(i + 1).padStart(2, '0')}` }))
await call('POST', '/api/company/admin/employees/import', { dryRun: false, onDuplicate: 'skip', rows: dir.map((d, i) => ({ 'Employee ID': d['Employee ID'] || `L${String(i + 1).padStart(3, '0')}`, Name: d.Name })) }, cookie)
const codes = (await call('POST', '/api/company/admin/codes', undefined, cookie)).j.codes
await call('PUT', '/api/company/admin/settings', { joinOpen: true, name: 'Company Secret Santa', exchangeDate: '2026-12-23', minBudget: 300, maxBudget: 500 }, cookie)
const roster = (await (await fetch(`${API}/api/company/roster`)).json()).people
const lines = []
for (const p of roster) { const c = codes.find((x) => x.employeeId === p.id || x.id === p.id || x.name === p.name)?.code; if (!c) continue; await call('POST', '/api/company/join', { employeeId: p.id, code: c }); lines.push(`${p.name}  code: ${c}`) }
await call('PUT', '/api/company/admin/settings', { listComplete: true }, cookie)
const out = [`ADMIN  email: ${ADMIN.email}  password: ${ADMIN.password}  setup code (only needed once): ${setup}`, '', ...lines].join('\n')
writeFileSync('.local-demo-credentials.txt', out); console.log(out)
