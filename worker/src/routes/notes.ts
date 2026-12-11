import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { AppEnv } from '../middleware/context'
import { requirePrincipal } from '../middleware/context'
import { giftPreferencesSchema, organizerMessageSchema, personalNoteSchema, uuidParam } from '../validation'
import { getAccess } from '../utils/access'
import { parseBody, parseId } from '../utils/http'
import { addNote, deleteNote, getMyPreferences, listMyMessages, listNotes, recipientPreferences, savePreferences, sendMessage, shareNote, updateNote } from '../services/notes'

/** Participant side of messages, personal notes and gift preferences. Every route resolves the caller's own membership. */
const r = new Hono<AppEnv>()
r.use('*', requirePrincipal)

async function member(c: { var: AppEnv['Variables'] }, groupId: string) {
  const access = await getAccess(c.var.db, groupId, c.var.principal!)
  if (!access?.me) throw new HTTPException(404, { message: 'Group not found.' })
  return access.me
}
const gid = (c: { req: { param: (k: string) => string } }) => parseId(c.req.param('id'), uuidParam)

r.get('/:id/organizer-messages', async (c) => { const me = await member(c, gid(c)); c.header('Cache-Control', 'no-store'); return c.json({ messages: await listMyMessages(c.var.db, me.id) }) })
r.post('/:id/organizer-messages', async (c) => {
  const id = gid(c), me = await member(c, id), b = await parseBody(c, organizerMessageSchema)
  return c.json(await sendMessage(c.var.db, id, me.id, b.kind, b.body), 201)
})

r.get('/:id/personal-notes', async (c) => { const me = await member(c, gid(c)); c.header('Cache-Control', 'no-store'); return c.json({ notes: await listNotes(c.var.db, me.id) }) })
r.post('/:id/personal-notes', async (c) => { const me = await member(c, gid(c)); return c.json(await addNote(c.var.db, me.id, (await parseBody(c, personalNoteSchema)).body), 201) })
r.put('/:id/personal-notes/:noteId', async (c) => {
  const me = await member(c, gid(c)), noteId = parseId(c.req.param('noteId'), uuidParam)
  return c.json(await updateNote(c.var.db, me.id, noteId, (await parseBody(c, personalNoteSchema)).body))
})
r.delete('/:id/personal-notes/:noteId', async (c) => {
  const me = await member(c, gid(c)); await deleteNote(c.var.db, me.id, parseId(c.req.param('noteId'), uuidParam)); return c.body(null, 204)
})
r.post('/:id/personal-notes/:noteId/share', async (c) => {
  const id = gid(c), me = await member(c, id)
  return c.json(await shareNote(c.var.db, id, me.id, parseId(c.req.param('noteId'), uuidParam)))
})

r.get('/:id/gift-preferences', async (c) => { const me = await member(c, gid(c)); c.header('Cache-Control', 'no-store'); return c.json(await getMyPreferences(c.var.db, me.id)) })
r.put('/:id/gift-preferences', async (c) => { const me = await member(c, gid(c)); return c.json(await savePreferences(c.var.db, me.id, await parseBody(c, giftPreferencesSchema))) })

/** Only the giver assigned to this recipient, resolved from the stored assignment, never from a client-supplied id. */
r.get('/:id/my-santa/preferences', async (c) => {
  const id = gid(c), me = await member(c, id)
  c.header('Cache-Control', 'no-store')
  return c.json(await recipientPreferences(c.var.db, id, me.id))
})

export default r
