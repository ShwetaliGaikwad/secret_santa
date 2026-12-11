import type { ErrorHandler } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { describeDbError, logDbFailure } from '../utils/dbDiagnostics'

/** Only deliberate HTTPException messages reach clients; everything else is logged without details. */
export const errorHandler: ErrorHandler = (err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status)
  const d = describeDbError(err)
  // Postgres 42P01 = table does not exist (a migration has not been applied yet): say so plainly, without internals.
  if (d.code === '42P01') return c.json({ error: 'This feature is not available yet.' }, 503)
  if (d.category !== 'unknown') { logDbFailure('request', err); return c.json({ error: 'Something went wrong. Please try again.' }, 500) }
  console.error('[unhandled]', err instanceof Error ? err.message : 'unknown error')
  return c.json({ error: 'Something went wrong. Please try again.' }, 500)
}
