import { Hono } from 'hono'
import type { AppEnv } from '../middleware/context'
import { requirePrincipal, requireUser } from '../middleware/context'
import { uuidParam } from '../validation'
import { parseId } from '../utils/http'
import { completeExchange, sendReminders } from '../services/notifications'

const r = new Hono<AppEnv>()
r.use('*', requirePrincipal)
const uid = (c: { var: AppEnv['Variables'] }) => (c.var.principal as { userId: string }).userId

/** Organizer-only, once per 24h. In-app only: raw invite tokens are never stored, so no emails carry links. */
r.post('/:id/remind', requireUser, async (c) => c.json(await sendReminders(c.var.db, parseId(c.req.param('id'), uuidParam), uid(c))))
r.post('/:id/complete', requireUser, async (c) => { await completeExchange(c.var.db, parseId(c.req.param('id'), uuidParam), uid(c)); return c.body(null, 204) })

export default r
