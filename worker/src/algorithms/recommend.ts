import type { GiftIdea } from '../data/giftCatalogue'

/** Approximate INR value of one unit. Catalogue prices are rough estimates, so rough rates are adequate. */
export const INR_PER_UNIT: Record<string, number> = { INR: 1, USD: 85, EUR: 92, GBP: 108, AUD: 55, CAD: 62 }

export interface GiftQuery {
  interests: string[]
  styles: string[]
  colors: string[]
  dislikes: string[]
  budgetMin: number
  budgetMax: number
  currency: string
  limit?: number
}

export interface Recommendation {
  id: string
  name: string
  description: string
  category: string
  /** Estimated range converted into the query currency. */
  priceMin: number
  priceMax: number
  score: number
  strong: boolean
  reasons: string[]
}

const norm = (xs: readonly string[]) => [...new Set(xs.map((x) => x.trim().toLowerCase()).filter(Boolean))]
const overlap = (a: readonly string[], b: readonly string[]) => a.filter((x) => b.includes(x))

/** Pure, deterministic scorer. Same input and catalogue always give the same output. */
export function recommend(q: GiftQuery, catalogue: readonly GiftIdea[]): Recommendation[] {
  const rate = INR_PER_UNIT[q.currency] ?? 1
  const lo = q.budgetMin * rate
  const hi = q.budgetMax * rate
  const interests = norm(q.interests), styles = norm(q.styles), colors = norm(q.colors), dislikes = norm(q.dislikes)

  const out: Recommendation[] = []
  for (const item of catalogue) {
    if (item.max < lo || item.min > hi) continue // price ranges must overlap
    const haystack = `${item.name} ${item.category} ${item.interests.join(' ')}`.toLowerCase()
    if (dislikes.some((d) => haystack.includes(d))) continue

    const reasons: string[] = []
    const hit = overlap(item.interests, interests)
    const sHit = overlap(item.styles, styles)
    const cHit = overlap(item.colors, colors)
    let score = 0.3 // everything affordable is a weak candidate
    if (hit.length) { score += 3 * hit.length; reasons.push(`Matches interest${hit.length > 1 ? 's' : ''}: ${hit.join(', ')}`) }
    if (sHit.length) { score += 1.5 * sHit.length; reasons.push(`Fits a ${sHit.join(', ')} style`) }
    if (cHit.length) { score += cHit.length; reasons.push(`Comes in ${cHit.join(', ')}`) }
    const mid = (item.min + item.max) / 2
    if (mid >= lo && mid <= hi) { score += 1.5; reasons.push('Typical price fits the budget') }
    else { score += 0.5; reasons.push('Some options fit the budget') }

    out.push({
      id: item.id, name: item.name, description: item.description, category: item.category,
      priceMin: Math.round(Math.max(item.min, lo) / rate), priceMax: Math.round(Math.min(item.max, hi) / rate),
      score: Math.round(score * 100) / 100, strong: hit.length > 0, reasons,
    })
  }
  out.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
  return out.slice(0, Math.min(Math.max(q.limit ?? 8, 1), 20))
}
