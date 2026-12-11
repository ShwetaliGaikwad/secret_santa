// Local API server: runs the same bundled Vercel function on http://localhost:8787 (Vite proxies /api here).
import http from 'node:http'
import { existsSync } from 'node:fs'
import { build } from 'esbuild'
for (const f of ['.env', '.dev.vars']) if (existsSync(f)) process.loadEnvFile(f)
await build({ entryPoints: ['server/vercel.ts'], outfile: '.dev-api.mjs', bundle: true, platform: 'node', target: 'node22', format: 'esm', external: ['bufferutil', 'utf-8-validate'], logLevel: 'error',
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" } })
const { default: handler } = await import(`file://${process.cwd().replace(/\\/g, '/')}/.dev-api.mjs`)
http.createServer(async (req, res) => {
  try {
    const chunks = []; for await (const c of req) chunks.push(c)
    const body = chunks.length && !['GET', 'HEAD'].includes(req.method) ? Buffer.concat(chunks) : undefined
    const r = await handler.fetch(new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers: req.headers, body }))
    const h = Object.fromEntries([...r.headers].filter(([k]) => k !== 'set-cookie')); const sc = r.headers.getSetCookie?.() ?? []; if (sc.length) h['set-cookie'] = sc
    res.writeHead(r.status, h)
    res.end(Buffer.from(await r.arrayBuffer()))
  } catch (e) { console.error('dev-api error:', e?.name); res.writeHead(500); res.end('{"error":"dev server error"}') }
}).listen(8787, () => console.log('API on http://localhost:8787'))
