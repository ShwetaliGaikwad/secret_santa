import type { Context } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { ZodType, z } from 'zod'

export async function parseBody<T extends ZodType>(c: Context, schema: T): Promise<z.infer<T>> {
  let json: unknown
  try { json = await c.req.json() } catch { throw new HTTPException(400, { message: 'Invalid JSON body.' }) }
  const r = schema.safeParse(json)
  if (!r.success) throw new HTTPException(400, { message: r.error.issues[0]?.message ?? 'Invalid input.' })
  return r.data
}
export function parseId(raw: string | undefined, schema: ZodType<string>): string {
  const r = schema.safeParse(raw)
  if (!r.success) throw new HTTPException(404, { message: 'Not found.' })
  return r.data
}
export const normEmail = (e?: string) => (e ? e.trim().toLowerCase() : null)
