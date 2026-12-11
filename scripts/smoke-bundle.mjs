#!/usr/bin/env node
/**
 * Repeatable smoke test for the REAL generated Vercel function (api/index.js). Read-only by design.
 *
 *   npm run build && npm run smoke:bundle                         # faithful local harness around the bundle
 *   SMOKE_BASE_URL=https://<preview>.vercel.app npm run smoke:bundle   # same checks against a real deployment
 *
 * What the harness is: a Node HTTP server that hands each request to the bundle's `fetch` export exactly as the
 * Vercel Node runtime does (Request in, Response out), with /api/* rewritten to the single function like vercel.json.
 * What it is NOT: the Vercel platform itself (edge routing, cold starts, limits). Use SMOKE_BASE_URL for that.
 *
 * Safety: only GET requests and requests that must be rejected BEFORE any write (no auth / bad body / bad origin /
 * random UUIDs). It never sends a setup code or an access code and never reads or prints a secret.
 */
import http from 'node:http'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { builtinModules } from 'node:module'
import { randomBytes, randomUUID } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const results = []
const check = (name, ok, note = '') => { results.push({ name, ok: !!ok, note }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${note ? `  (${note})` : ''}`) }
const BASE_ORIGIN = 'https://santa.test'

let base = process.env.SMOKE_BASE_URL?.replace(/\/$/, '')
let server, tmp
if (!base) {
  if (!existsSync('api/index.js')) { console.error('api/index.js is missing. Run: npm run build'); process.exit(2) }
  for (const f of ['.env']) if (existsSync(f)) process.loadEnvFile(f)
  if (!process.env.DATABASE_URL) { console.error('DATABASE_URL is not set (only its presence is checked).'); process.exit(2) }

  // 1) Self-containment: the bundle may import Node built-ins only.
  const src = readFileSync('api/index.js', 'utf8')
  const specs = [...src.matchAll(/(?:^|\n)\s*import\s+(?:[^'"\n]*?from\s*)?["']([^"']+)["']/g)].map((m) => m[1])
  const bare = [...new Set(specs.filter((s) => !s.startsWith('node:') && !builtinModules.includes(s)))]
  check('bundle imports only Node built-ins (self-contained)', bare.length === 0, bare.length ? `non-builtin: ${bare.join(', ')}` : `${specs.length} built-in imports`)
  check('bundle includes Neon driver and ws WebSocket support', /neonConfig/.test(src) && /webSocketConstructor/.test(src) && /WebSocket/.test(src))
  check('bundle size is sane for a function', statSync('api/index.js').size < 50 * 1024 * 1024, `${(statSync('api/index.js').size / 1048576).toFixed(1)} MiB`)

  // 2) Run it from an EMPTY temp directory, so nothing from the project (source or node_modules) can be resolved.
  tmp = join(tmpdir(), `ssw-bundle-${randomBytes(4).toString('hex')}`); mkdirSync(tmp, { recursive: true })
  copyFileSync('api/index.js', join(tmp, 'index.mjs'))
  Object.assign(process.env, { VERCEL: '1', ENVIRONMENT: 'production', BETTER_AUTH_URL: BASE_ORIGIN, BETTER_AUTH_SECRET: randomBytes(32).toString('base64') })
  delete process.env.ADMIN_SETUP_CODE // the admin account can never be claimed during a smoke test
  let fn
  try { fn = (await import(pathToFileURL(join(tmp, 'index.mjs')).href)).default; check('bundle loads from an empty directory and exports { fetch }', typeof fn?.fetch === 'function') }
  catch (e) { check('bundle loads from an empty directory and exports { fetch }', false, String(e?.message).slice(0, 120)); process.exit(1) }
  server = http.createServer(async (req, res) => {
    try {
      const chunks = []; for await (const c of req) chunks.push(c)
      const hasBody = chunks.length && !['GET', 'HEAD'].includes(req.method)
      const r = await fn.fetch(new Request(`${BASE_ORIGIN}${req.url}`, { method: req.method, headers: req.headers, body: hasBody ? Buffer.concat(chunks) : undefined }))
      const headers = {}; r.headers.forEach((v, k) => { if (k !== 'set-cookie') headers[k] = v })
      res.writeHead(r.status, headers); const sc = r.headers.getSetCookie?.() ?? []; if (sc.length) res.setHeader('set-cookie', sc)
      res.end(Buffer.from(await r.arrayBuffer()))
    } catch { res.writeHead(500); res.end('harness error') }
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${server.address().port}`
}

const call = async (method, path, { body, origin, headers = {} } = {}) => {
  const r = await fetch(base + path, { method, redirect: 'manual', headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(origin ? { origin } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined })
  const text = await r.text(); let json = null; try { json = JSON.parse(text) } catch { /* not json */ }
  return { status: r.status, text, json, headers: r.headers }
}
const UUID = randomUUID()
const OK_ORIGIN = process.env.SMOKE_BASE_URL ?? BASE_ORIGIN

try {
  // ---- Public, read-only
  let r = await call('GET', '/api/health'); check('GET /api/health 200 {ok:true}', r.status === 200 && r.json?.ok === true)
  r = await call('GET', '/api/ready'); check('GET /api/ready 200: real database round-trip (select 1)', r.status === 200 && r.json?.ok === true, `HTTP ${r.status}`)
  r = await call('GET', '/api/company/event')
  const evOk = r.status === 200 && (r.json?.exists === false || (r.json?.exists === true && typeof r.json.name === 'string' && typeof r.json.exchangeDate === 'string' && typeof r.json.minBudget === 'number'))
  check('GET /api/company/event: configured event or clean "not set up" state', evOk, r.json?.exists ? 'event configured' : 'setup state')
  const evKeys = Object.keys(r.json ?? {})
  check('event response has no secrets, codes or assignments', !evKeys.some((k) => /code|hash|assign|giver|recipient|secret|email|adminUserId|groupId/i.test(k)), evKeys.join(','))
  r = await call('GET', '/api/company/wheel'); check('GET /api/company/wheel refuses anonymous visitors (names are for signed-in people only)', r.status === 401 && !/names/.test(r.text), `HTTP ${r.status}`)
  r = await call('GET', '/api/company/roster'); check('GET /api/company/roster: public join list has only id and name, never codes', r.status === 200 && Array.isArray(r.json?.people) && r.json.people.every((p) => Object.keys(p).sort().join() === 'id,name'), `${r.json?.people?.length ?? 0} people, joining ${r.json?.open ? 'open' : 'closed'}`)
  r = await call('GET', '/api/me'); check('GET /api/me without a session is anonymous (kind:null)', r.status === 200 && r.json?.kind === null)

  // ---- Authorization: every protected route refuses anonymous callers, with no data in the body
  const protectedRoutes = [
    ['GET', '/api/company/admin/overview'], ['GET', '/api/company/admin/employees'], ['GET', '/api/company/admin/notes?type=messages'],
    ['GET', '/api/company/admin/notes/summary'], ['PATCH', `/api/company/admin/notes/${UUID}`, {}], ['POST', '/api/company/admin/claim', { setupCode: 'x' }],
    ['GET', `/api/groups/${UUID}`], ['GET', `/api/groups/${UUID}/wishlist`], ['GET', `/api/groups/${UUID}/my-santa`], ['GET', `/api/groups/${UUID}/my-santa/preferences`],
    ['GET', `/api/groups/${UUID}/organizer-messages`], ['GET', `/api/groups/${UUID}/personal-notes`], ['GET', `/api/groups/${UUID}/gift-preferences`],
    ['POST', `/api/groups/${UUID}/draw`, {}],
  ]
  for (const [m, p, b] of protectedRoutes) {
    r = await call(m, p, { body: b, origin: b ? OK_ORIGIN : undefined })
    const denied = r.status === 401 || r.status === 404
    check(`${m} ${p.replace(UUID, ':id').replace(/\?.*/, '')} refuses anonymous (${r.status})`, denied && !/"(giver|recipient|assignments?|accessCode|code)"/i.test(r.text))
  }

  // ---- Participant authentication: bad input is rejected before touching any record
  r = await call('POST', '/api/company/join', { body: { employeeId: 'not-a-uuid', code: '1' }, origin: OK_ORIGIN }); check('POST /api/company/join rejects invalid body (400)', r.status === 400, `HTTP ${r.status}`)
  r = await call('POST', '/api/company/join', { body: { employeeId: UUID, code: 'definitely-wrong-code' }, origin: OK_ORIGIN })
  check('POST /api/company/join with an unknown employee fails closed and sets no session cookie', r.status >= 400 && r.status < 500 && !r.headers.get('set-cookie'), `HTTP ${r.status}`)
  r = await call('POST', '/api/company/join', { body: { employeeId: UUID, code: 'x'.repeat(12) }, origin: 'https://evil.example' }); check('cross-origin POST is blocked (CSRF guard)', r.status === 403, `HTTP ${r.status}`)
  r = await call('POST', '/api/company/join', { body: { employeeId: UUID, code: 'abcd' } }); check('POST without an Origin header is blocked', r.status === 403 || r.status === 400, `HTTP ${r.status}`)
  r = await call('POST', '/api/company/join', { body: { employeeId: UUID, code: 'x'.repeat(70_000) }, origin: OK_ORIGIN }); check('oversized body is rejected (413)', r.status === 413, `HTTP ${r.status}`)

  // ---- Admin authentication (Better Auth): an unknown account cannot sign in, nothing is created
  r = await call('POST', '/api/auth/sign-in/email', { body: { email: `nobody-${randomBytes(4).toString('hex')}@invalid.test`, password: 'Not-A-Real-Password-1!' }, origin: OK_ORIGIN })
  check('POST /api/auth/sign-in/email rejects an unknown account (4xx, no cookie)', r.status >= 400 && r.status < 500 && !r.headers.get('set-cookie'), `HTTP ${r.status}`)

  // ---- Headers / CORS / errors
  r = await call('GET', '/api/health', { headers: { origin: 'https://evil.example' } })
  check('no CORS grant for foreign origins', !r.headers.get('access-control-allow-origin'))
  const h = r.headers
  check('security headers present (nosniff, frame, referrer, no x-powered-by)', h.get('x-content-type-options') === 'nosniff' && !!h.get('x-frame-options') && !!h.get('referrer-policy') && !h.get('x-powered-by'))
  r = await call('GET', '/api/does-not-exist'); check('unknown route: generic 404, no stack or internals', r.status === 404 && r.text.length < 80)
  r = await call('GET', '/api/company/wheel', { headers: { 'x-forwarded-for': '203.0.113.9' } })

  // ---- Rate limiting (per instance; see docs)
  const burst = await Promise.all(Array.from({ length: 70 }, () => call('GET', '/api/company/roster', { headers: { 'x-forwarded-for': '198.51.100.77' } }))) // parallel, so a slow database cannot stretch it past the 60 s window
  const limited = burst.filter((x) => x.status === 429).length
  check('rate limiter answers 429 after the per-IP limit (client IP read from proxy headers)', limited > 0, `${limited} of 70 limited`)
} finally {
  server?.close(); if (tmp) rmSync(tmp, { recursive: true, force: true })
}
const failed = results.filter((x) => !x.ok)
console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
process.exit(failed.length ? 1 : 0)
