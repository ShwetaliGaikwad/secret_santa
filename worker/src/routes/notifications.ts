import { Hono } from 'hono'
import type { AppEnv } from '../middleware/context'
import { requirePrincipal } from '../middleware/context'
import { markReadSchema } from '../validation'
import { parseBody } from '../utils/http'
import { listNotifications, markRead } from '../services/notifications'

const r = new Hono<AppEnv>()
r.use('*', requirePrincipal)

r.get('/', async (c) => { c.header('Cache-Control', 'no-store'); return c.json(await listNotifications(c.var.db, c.var.principal!)) })
r.post('/read', async (c) => {
  const { ids } = await parseBody(c, markReadSchema)
  await markRead(c.var.db, c.var.principal!, ids)
  return c.body(null, 204)
})

export default r
