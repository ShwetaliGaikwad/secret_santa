// Serves the BUILT site (dist/) and proxies /api to the local test API, for sharing through a temporary tunnel.
// Only dist/ is exposed (never the source tree or .env). Test data only.
import http from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
const PORT = 5180, API = { host: '127.0.0.1', port: 8787 }, ROOT = join(process.cwd(), 'dist')
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.glb': 'model/gltf-binary' }
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x')
  if (url.pathname.startsWith('/api/')) {
    const headers = { ...req.headers, host: 'localhost:5173', origin: 'http://localhost:5173', 'x-forwarded-for': req.headers['cf-connecting-ip'] ?? req.headers['x-forwarded-for'] ?? '' }
    const p = http.request({ ...API, path: req.url, method: req.method, headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res) })
    p.on('error', () => { res.writeHead(502); res.end('{"error":"api down"}') }); return req.pipe(p)
  }
  let file = normalize(join(ROOT, decodeURIComponent(url.pathname)))
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end() }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(ROOT, 'index.html')
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': file.endsWith('index.html') ? 'no-cache' : 'public, max-age=3600' })
  createReadStream(file).pipe(res)
}).listen(PORT, () => console.log(`Share server on http://localhost:${PORT}`))
