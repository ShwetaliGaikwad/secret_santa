import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // Same-origin API in dev: Vite forwards /api to `wrangler dev` so cookies stay first-party.
  server: { host: true, port: 5173, strictPort: true, proxy: { '/api': { target: 'http://localhost:8787', changeOrigin: false, headers: { origin: 'http://localhost:5173' } } } },
})
