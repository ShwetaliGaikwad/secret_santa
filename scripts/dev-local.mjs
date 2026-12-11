// Local full-stack API on http://localhost:8787 using an in-process database. Ignores .env, so production is never touched.
import http from 'node:http'
import { existsSync } from 'node:fs'
import { build } from 'esbuild'
if (existsSync('.dev.vars')) process.loadEnvFile('.dev.vars')
process.env.DATABASE_URL = 'pglite://local' // placeholder: the in-process database is used instead
process.env.ENVIRONMENT = 'development'
process.env.BETTER_AUTH_URL = 'http://localhost:5173'
await build({ entryPoints: ['server/dev-local.ts'], outfile: '.dev-local.mjs', bundle: true, platform: 'node', target: 'node22', format: 'esm', logLevel: 'error',
  external: ['bufferutil', 'utf-8-validate', '@electric-sql/pglite'], banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" } })
const { default: handler } = await import(`file://${process.cwd().replace(/\\/g, '/')}/.dev-local.mjs`)
http.createServer(async (req, res) => {
  try {
    const chunks = []; for await (const c of req) chunks.push(c)
    const body = chunks.length && !['GET', 'HEAD'].includes(req.method) ? Buffer.concat(chunks) : undefined
    const r = await handler.fetch(new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers: req.headers, body }))
    const h = Object.fromEntries([...r.headers].filter(([k]) => k !== 'set-cookie')); const sc = r.headers.getSetCookie?.() ?? []; if (sc.length) h['set-cookie'] = sc
    res.writeHead(r.status, h)
    res.end(Buffer.from(await r.arrayBuffer()))
  } catch (e) { console.error('dev error:', e?.name); res.writeHead(500); res.end('{"error":"dev server error"}') }
}).listen(8787, () => console.log('Local API (in-process database) on http://localhost:8787'))
