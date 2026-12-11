import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { AppEnv } from '../middleware/context'
import { requirePrincipal } from '../middleware/context'
import { messageSchema, reactionSchema, THREADS, uuidParam } from '../validation'
import { getAccess } from '../utils/access'
import { parseBody, parseId } from '../utils/http'
import { react, readThread, sendMessage, unreadSummary, type Thread } from '../services/messages'

const r = new Hono<AppEnv>()
r.use('*', requirePrincipal)

async function meId(c: { var: AppEnv['Variables'] }, groupId: string) {
  const a = await getAccess(c.var.db, groupId, c.var.principal!)
  if (!a?.me) throw new HTTPException(404, { message: 'Group not found.' })
  return a.me.id
}
const thread = (raw: string | undefined): Thread => {
  if (!(THREADS as readonly string[]).includes(raw ?? '')) throw new HTTPException(404, { message: 'Not found.' })
  return raw as Thread
}

r.get('/:id/messages', async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  c.header('Cache-Control', 'no-store')
  return c.json({ unread: await unreadSummary(c.var.db, id, await meId(c, id)) })
})

r.get('/:id/messages/:thread', async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const t = thread(c.req.param('thread'))
  c.header('Cache-Control', 'no-store')
  return c.json({ messages: await readThread(c.var.db, id, await meId(c, id), t) })
})

r.post('/:id/messages', async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const body = await parseBody(c, messageSchema)
  return c.json(await sendMessage(c.var.db, id, await meId(c, id), body.thread, body.body), 201)
})

r.put('/:id/messages/:thread/:messageId/reaction', async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const t = thread(c.req.param('thread'))
  const messageId = parseId(c.req.param('messageId'), uuidParam)
  const { reaction } = await parseBody(c, reactionSchema)
  await react(c.var.db, id, await meId(c, id), t, messageId, reaction)
  return c.body(null, 204)
})

export default r
