/**
 * Vercel Function entry. The whole API (Hono app in worker/src) runs here unchanged; this file only adapts the
 * platform: environment variables instead of Worker bindings, `ws` for Neon's WebSocket pool on Node, and
 * Vercel's waitUntil for closing the per-request pool.
 */
import { waitUntil } from '@vercel/functions'
import { neonConfig } from '@neondatabase/serverless'
import ws from 'ws'
import app from '../worker/src/index'
import type { Env } from '../worker/src/env'

neonConfig.webSocketConstructor = ws

function buildEnv(): Env {
  const e = process.env as unknown as Env & Record<string, string | undefined>
  const onVercel = !!process.env.VERCEL
  const prodHost = process.env.VERCEL_PROJECT_PRODUCTION_URL
  return {
    ...e,
    // The Worker config pinned this in wrangler.toml; on Vercel production is the default unless overridden.
    ENVIRONMENT: e.ENVIRONMENT ?? (onVercel ? 'production' : 'development'),
    // Falls back to the project's production domain so a missing value never silently breaks sign-in origins.
    BETTER_AUTH_URL: e.BETTER_AUTH_URL ?? (prodHost ? `https://${prodHost}` : 'http://localhost:5173'),
  }
}

export default {
  fetch(request: Request): Response | Promise<Response> {
    return app.fetch(request, buildEnv(), { waitUntil, passThroughOnException() {} } as unknown as ExecutionContext)
  },
}
