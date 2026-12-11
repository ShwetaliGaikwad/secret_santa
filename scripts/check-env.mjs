#!/usr/bin/env node
/**
 * Environment + leak check. Prints NAMES and PASS/FAIL only, never a value.
 *   node scripts/check-env.mjs [--file .env] [--file .vercel/.env.production.local]   (files are read, not modified)
 * To check a Vercel project's variables without exposing them: `vercel env ls` lists names only.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const REQUIRED = ['DATABASE_URL', 'BETTER_AUTH_SECRET', 'BETTER_AUTH_URL', 'ADMIN_SETUP_CODE', 'FIXED_ASSIGNMENT_1_GIVER', 'FIXED_ASSIGNMENT_1_RECIPIENT', 'FIXED_ASSIGNMENT_2_GIVER', 'FIXED_ASSIGNMENT_2_RECIPIENT']
const files = process.argv.flatMap((a, i, all) => (a === '--file' ? [all[i + 1]] : []))
const env = { ...process.env }
for (const f of files) {
  if (!existsSync(f)) { console.log(`file not found: ${f}`); continue }
  for (const line of readFileSync(f, 'utf8').split(/\r?\n/)) { const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/); if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '') }
}
let bad = 0
const report = (ok, msg) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`) }

console.log(`Sources checked: process environment${files.length ? ` + ${files.join(', ')}` : ''}`)
for (const k of REQUIRED) report(!!env[k], `${k} is ${env[k] ? 'present' : 'MISSING'}`)

const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p] })
const targets = [...(existsSync('dist') ? walk('dist') : []), ...(existsSync('api/index.js') ? ['api/index.js'] : [])]
const clientFiles = targets.filter((f) => f.startsWith('dist'))
const text = new Map(targets.map((f) => [f, readFileSync(f, 'utf8')]))

report(clientFiles.length > 0, `frontend build output found (${clientFiles.length} files)`)
for (const k of REQUIRED.filter((x) => x.startsWith('FIXED_') || x === 'ADMIN_SETUP_CODE' || x === 'BETTER_AUTH_SECRET' || x === 'DATABASE_URL')) {
  // better-auth's client ships a generic env reader that merely NAMES BETTER_AUTH_SECRET; ignore that library pattern only.
  const hit = clientFiles.filter((f) => text.get(f).replace(/get BETTER_AUTH_SECRET\(\)\{return [\w$]+\(`BETTER_AUTH_SECRET`\)\}/g, '').includes(k))
  report(hit.length === 0, `variable name ${k} does not appear in any client file`)
}
report(!clientFiles.some((f) => /VITE_[A-Z_]*(SECRET|KEY|TOKEN|PASSWORD|DATABASE|FIXED)/.test(text.get(f))), 'no secret-looking VITE_ variable in the client build')

// Values: look for each present secret's VALUE (and the database password/host) inside the built files.
const probes = []
for (const k of REQUIRED.filter((x) => x !== 'BETTER_AUTH_URL')) {
  const v = env[k]; if (!v) continue
  if (k === 'DATABASE_URL') { try { const u = new URL(v); if (u.password) probes.push([`${k} password`, decodeURIComponent(u.password)]); probes.push([`${k} host`, u.hostname]) } catch { /* ignore */ } }
  else if (v.length >= 6) probes.push([k, v])
}
for (const [label, v] of probes) {
  const hit = targets.filter((f) => text.get(f).includes(v))
  report(hit.length === 0, `value of ${label} is not baked into the frontend or the API bundle`)
}
const srcFiles = walk('src').filter((f) => /\.(ts|tsx)$/.test(f))
report(!srcFiles.some((f) => /process\.env|FIXED_ASSIGNMENT|ADMIN_SETUP_CODE|DATABASE_URL/.test(readFileSync(f, 'utf8'))), 'secrets are referenced only in server code (src/ has no process.env or secret names)')
const envFilesTracked = ['.env', '.dev.vars'].filter((f) => existsSync(f))
const ignore = existsSync('.gitignore') ? readFileSync('.gitignore', 'utf8') : ''
report(envFilesTracked.every((f) => ignore.split(/\r?\n/).includes(f)), 'local secret files (.env, .dev.vars) are git-ignored')
console.log(bad ? `\n${bad} check(s) failed` : '\nAll checks passed')
process.exit(bad ? 1 : 0)
