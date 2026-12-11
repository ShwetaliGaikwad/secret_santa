import { Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../middleware/context'
import { requirePrincipal, requireUser } from '../middleware/context'
import { SHOP_BUDGETS, SHOP_CATEGORIES, SHOP_INTERESTS } from '../data/shop'
import { parseBody, parseId } from '../utils/http'
import { uuidParam } from '../validation'
import { addFavourite, getGift, getShare, listFavourites, listGifts, removeFavourite, setShare } from '../services/shop'
import { HTTPException } from 'hono/http-exception'

const r = new Hono<AppEnv>()
r.use('*', requirePrincipal)

const catKeys = SHOP_CATEGORIES.map((c) => c.key) as [string, ...string[]]
const querySchema = z.object({
  q: z.string().trim().max(60).optional(),
  category: z.enum(['all', ...catKeys]).optional(),
  budget: z.enum(['all', ...SHOP_BUDGETS.map((b) => b.key)] as [string, ...string[]]).optional(),
  interests: z.string().max(200).optional(),
  sort: z.enum(['featured', 'price_asc', 'price_desc', 'name']).default('featured'),
  minPrice: z.coerce.number().int().min(0).max(1_000_000).optional(),
  maxPrice: z.coerce.number().int().min(0).max(1_000_000).optional(),
})

const uid = (c: { var: AppEnv['Variables'] }) => (c.var.principal!.kind === 'user' ? c.var.principal!.userId : null)

r.get('/meta', (c) => c.json({ categories: SHOP_CATEGORIES, budgets: SHOP_BUDGETS.map(({ key, label, min, max }) => ({ key, label, min, max })), interests: SHOP_INTERESTS }))

r.get('/gifts', async (c) => {
  const parsed = querySchema.safeParse(c.req.query())
  if (!parsed.success) throw new HTTPException(400, { message: parsed.error.issues[0]?.message ?? 'Invalid filters.' })
  const { interests, ...rest } = parsed.data
  const wanted = (interests ?? '').split(',').map((s) => s.trim().toLowerCase()).filter((s) => (SHOP_INTERESTS as readonly string[]).includes(s))
  const items = await listGifts(c.var.db, uid(c), { ...rest, interests: wanted })
  return c.json({ items, count: items.length })
})

r.get('/gifts/:slug', async (c) => c.json(await getGift(c.var.db, uid(c), c.req.param('slug').slice(0, 80))))

// Everything below needs a real account: a wishlist belongs to one person.
r.get('/favourites', requireUser, async (c) => {
  c.header('Cache-Control', 'no-store')
  return c.json({ ...(await listFavourites(c.var.db, uid(c)!)), share: await getShare(c.var.db, uid(c)!) })
})
r.put('/favourites/:giftId', requireUser, async (c) => {
  await addFavourite(c.var.db, uid(c)!, parseId(c.req.param('giftId'), uuidParam))
  return c.body(null, 204)
})
r.delete('/favourites/:giftId', requireUser, async (c) => {
  await removeFavourite(c.var.db, uid(c)!, parseId(c.req.param('giftId'), uuidParam))
  return c.body(null, 204)
})
r.put('/share', requireUser, async (c) => {
  const { share } = await parseBody(c, z.object({ share: z.boolean() }))
  await setShare(c.var.db, uid(c)!, share)
  return c.json({ share })
})

export default r
