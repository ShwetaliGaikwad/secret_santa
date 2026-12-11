import { Pool } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-serverless'
import * as schema from '../../database/schema'

/**
 * WebSocket Pool driver: required for interactive transactions (draw finalization, invitations).
 * One pool per request; callers must close it (see middleware/context.ts).
 */
export function createDb(connectionString: string) {
  // Local-only hook: `npm run dev:local` installs an in-process database here. Undefined in every deployed build.
  const dev = (globalThis as { __SSW_DEV_DB?: { db: unknown } }).__SSW_DEV_DB
  if (dev) return { db: dev.db as ReturnType<typeof drizzle<typeof schema>>, close: async () => {} }
  const pool = new Pool({ connectionString })
  const db = drizzle({ client: pool, schema })
  return { db, close: () => pool.end() }
}
export type Db = ReturnType<typeof createDb>['db']
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
export { schema }
