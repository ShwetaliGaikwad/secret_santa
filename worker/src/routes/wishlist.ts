import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { AppEnv } from '../middleware/context'
import { requirePrincipal } from '../middleware/context'
import { reserveSchema, uuidParam, wishlistItemSchema } from '../validation'
import { getAccess } from '../utils/access'
import { parseBody, parseId } from '../utils/http'
import { addItem, deleteItem, giverView, listMine, setReserved, updateItem } from '../services/wishlist'

const r = new Hono<AppEnv>()
r.use('*', requirePrincipal)

async function member(c: { var: AppEnv['Variables'] }, groupId: string) {
  const access = await getAccess(c.var.db, groupId, c.var.principal!)
  if (!access?.me) throw new HTTPException(404, { message: 'Group not found.' })
  return { me: access.me, group: access.group }
}

r.get('/:id/wishlist', async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const { me } = await member(c, id)
  c.header('Cache-Control', 'no-store')
  return c.json({ items: await listMine(c.var.db, me.id, id) })
})

r.post('/:id/wishlist/items', async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const { me } = await member(c, id)
  return c.json(await addItem(c.var.db, me.id, id, await parseBody(c, wishlistItemSchema)), 201)
})

r.put('/:id/wishlist/items/:itemId', async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const itemId = parseId(c.req.param('itemId'), uuidParam)
  const { me } = await member(c, id)
  return c.json(await updateItem(c.var.db, me.id, id, itemId, await parseBody(c, wishlistItemSchema)))
})

r.delete('/:id/wishlist/items/:itemId', async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const itemId = parseId(c.req.param('itemId'), uuidParam)
  const { me } = await member(c, id)
  await deleteItem(c.var.db, me.id, id, itemId)
  return c.body(null, 204)
})

/** Only the giver assigned to this receiver can read it, resolved from the stored assignment. */
r.get('/:id/my-santa/wishlist', async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const { me } = await member(c, id)
  c.header('Cache-Control', 'no-store')
  return c.json(await giverView(c.var.db, id, me.id))
})

r.put('/:id/my-santa/wishlist/:itemId/reserve', async (c) => {
  const id = parseId(c.req.param('id'), uuidParam)
  const itemId = parseId(c.req.param('itemId'), uuidParam)
  const { me } = await member(c, id)
  const { reserved } = await parseBody(c, reserveSchema)
  await setReserved(c.var.db, id, me.id, itemId, reserved)
  return c.body(null, 204)
})

export default r
