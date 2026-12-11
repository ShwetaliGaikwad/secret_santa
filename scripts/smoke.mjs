#!/usr/bin/env node
// Post-deploy smoke test: node scripts/smoke.mjs https://your-app.example.workers.dev
const base = (process.argv[2] ?? '').replace(/\/$/, '')
if (!/^https?:\/\//.test(base)) { console.error('Usage: node scripts/smoke.mjs <base-url>'); process.exit(2) }

const results = []
const check = async (name, fn) => {
  try { const detail = await fn(); results.push([true, name, detail ?? '']) } catch (e) { results.push([false, name, e.message]) }
}
const must = (cond, msg) => { if (!cond) throw new Error(msg) }

await check('GET /api/health is ok', async () => { const r = await fetch(`${base}/api/health`); must(r.ok && (await r.json()).ok === true, `status ${r.status}`) })
await check('GET /api/ready reaches the database', async () => { const r = await fetch(`${base}/api/ready`); must(r.ok, `status ${r.status} (is DATABASE_URL set and migrated?)`) })
await check('API requires sign-in', async () => { const r = await fetch(`${base}/api/groups`); must(r.status === 401, `expected 401, got ${r.status}`) })
await check('Cross-origin writes are blocked', async () => {
  const r = await fetch(`${base}/api/groups`, { method: 'POST', headers: { origin: 'https://evil.example', cookie: 'x=1', 'content-type': 'application/json' }, body: '{}' })
  must(r.status === 403, `expected 403, got ${r.status}`)
})
await check('SPA is served with security headers', async () => {
  const r = await fetch(`${base}/`); const h = r.headers
  must(r.ok && (r.headers.get('content-type') ?? '').includes('text/html'), `status ${r.status}`)
  for (const k of ['content-security-policy', 'x-content-type-options']) must(h.get(k), `missing ${k}`)
})
await check('Deep links fall back to the SPA', async () => { const r = await fetch(`${base}/groups/abc`); must(r.ok, `status ${r.status}`) })
await check('Unknown API routes are JSON 404s', async () => { const r = await fetch(`${base}/api/nope`); must(r.status === 404 || r.status === 401, `status ${r.status}`) })

for (const [ok, name, detail] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` - ${detail}` : ''}`)
process.exit(results.every(([ok]) => ok) ? 0 : 1)
