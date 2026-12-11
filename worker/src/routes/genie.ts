import { Hono } from 'hono'
import type { AppEnv } from '../middleware/context'
import { requirePrincipal } from '../middleware/context'
import { giftQuerySchema } from '../validation'
import { parseBody } from '../utils/http'
import { recommend } from '../algorithms/recommend'
import { GIFT_CATALOGUE } from '../data/giftCatalogue'
import { aiGiftIdeas } from '../services/gemini'
import { giftRecommendationLogs } from '../../../database/schema'

const r = new Hono<AppEnv>()
r.use('*', requirePrincipal)

const AI_THRESHOLD = 4 // use the optional AI only when fewer strong local matches than this exist

r.post('/recommend', async (c) => {
  const { useAi, ...query } = await parseBody(c, giftQuerySchema)
  const local = recommend({ ...query, limit: 8 }, GIFT_CATALOGUE)
  const strong = local.filter((x) => x.strong).length

  let ai: { status: 'off' | 'not_needed' | 'unavailable' | 'failed' | 'ok'; ideas: { name: string; description: string; category: string; reason: string }[] } = { status: 'off', ideas: [] }
  if (useAi) {
    if (strong >= AI_THRESHOLD) ai = { status: 'not_needed', ideas: [] }
    else ai = await aiGiftIdeas(c.env, query, 4)
  }

  const p = c.var.principal!
  await c.var.db.insert(giftRecommendationLogs).values({
    userId: p.kind === 'user' ? p.userId : null,
    source: ai.status === 'ok' ? 'catalogue+ai' : 'catalogue',
    // Preferences only: no names, emails or group identifiers are logged.
    input: { interests: query.interests, styles: query.styles, budget: [query.budgetMin, query.budgetMax, query.currency] },
    resultCount: local.length + ai.ideas.length,
  })
  return c.json({ items: local, ai, catalogueSize: GIFT_CATALOGUE.length })
})

export default r
