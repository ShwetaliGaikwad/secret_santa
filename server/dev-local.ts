/**
 * LOCAL ONLY (never part of the Vercel bundle). Runs the real API against an in-process PGlite database stored in
 * .local-db/, so every feature (admin, codes, draw, wheel, notes) can be exercised without touching Neon or any real data.
 */
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { readdirSync, readFileSync } from 'node:fs'
import * as schema from '../database/schema'
import handler from './vercel'

const client = new PGlite('.local-db')
const has = await client.query<{ t: string | null }>("select to_regclass('public.employees')::text as t")
if (!has.rows[0].t) {
  const sql = readdirSync('database/migrations').filter((f) => f.endsWith('.sql')).sort().map((f) => readFileSync(`database/migrations/${f}`, 'utf8')).join('\n')
  await client.exec(sql.replaceAll('--> statement-breakpoint', ''))
  console.log('Local database created and all migrations applied.')
}
;(globalThis as { __SSW_DEV_DB?: unknown }).__SSW_DEV_DB = { db: drizzle(client, { schema }) }
export default handler
