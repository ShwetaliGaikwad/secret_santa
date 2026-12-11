import { describe, expect, it, vi } from 'vitest'
import { recommend, type GiftQuery } from '../../worker/src/algorithms/recommend'
import { GIFT_CATALOGUE } from '../../worker/src/data/giftCatalogue'
import { aiGiftIdeas } from '../../worker/src/services/gemini'

const base: GiftQuery = { interests: [], styles: [], colors: [], dislikes: [], budgetMin: 500, budgetMax: 2000, currency: 'INR' }

describe('catalogue', () => {
  it('has unique ids and sane price ranges', () => {
    expect(new Set(GIFT_CATALOGUE.map((g) => g.id)).size).toBe(GIFT_CATALOGUE.length)
    for (const g of GIFT_CATALOGUE) expect(g.max).toBeGreaterThanOrEqual(g.min)
    expect(GIFT_CATALOGUE.length).toBeGreaterThanOrEqual(50)
  })
})

describe('recommend', () => {
  it('ranks interest matches first and explains why', () => {
    const r = recommend({ ...base, interests: ['Cooking'] }, GIFT_CATALOGUE)
    expect(r[0].strong).toBe(true)
    expect(r[0].reasons.join(' ')).toMatch(/cooking/)
    expect(r.filter((x) => x.strong).every((x) => GIFT_CATALOGUE.find((g) => g.id === x.id)!.interests.includes('cooking'))).toBe(true)
  })
  it('never returns items outside the budget', () => {
    for (const x of recommend({ ...base, budgetMin: 300, budgetMax: 600, interests: ['music', 'tech'], limit: 20 }, GIFT_CATALOGUE)) {
      const g = GIFT_CATALOGUE.find((i) => i.id === x.id)!
      expect(g.min).toBeLessThanOrEqual(600)
      expect(g.max).toBeGreaterThanOrEqual(300)
      expect(x.priceMin).toBeGreaterThanOrEqual(300); expect(x.priceMax).toBeLessThanOrEqual(600)
    }
  })
  it('honours dislikes', () => {
    const r = recommend({ ...base, interests: ['books'], dislikes: ['books'], limit: 20 }, GIFT_CATALOGUE)
    expect(r.some((x) => x.category === 'books')).toBe(false)
  })
  it('converts other currencies', () => {
    const inr = recommend({ ...base, budgetMin: 8500, budgetMax: 17000, limit: 20 }, GIFT_CATALOGUE).map((x) => x.id)
    const usd = recommend({ ...base, budgetMin: 100, budgetMax: 200, currency: 'USD', limit: 20 }, GIFT_CATALOGUE).map((x) => x.id)
    expect(usd).toEqual(inr)
  })
  it('is deterministic and falls back to general ideas with no interests', () => {
    const a = recommend(base, GIFT_CATALOGUE); const b = recommend(base, GIFT_CATALOGUE)
    expect(a).toEqual(b)
    expect(a.length).toBeGreaterThan(0)
    expect(a.every((x) => !x.strong)).toBe(true)
  })
  it('returns nothing for an unaffordable budget', () => {
    expect(recommend({ ...base, budgetMin: 0, budgetMax: 50 }, GIFT_CATALOGUE)).toEqual([])
  })
})

describe('aiGiftIdeas', () => {
  const env = { DATABASE_URL: '', BETTER_AUTH_SECRET: '', BETTER_AUTH_URL: '' }
  const reply = (text: string) => vi.fn(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })))
  it('is unavailable without a key and makes no request', async () => {
    const f = vi.fn()
    expect(await aiGiftIdeas(env, base, 3, f as never)).toEqual({ status: 'unavailable', ideas: [] })
    expect(f).not.toHaveBeenCalled()
  })
  it('sends the key in a header, not the URL, and parses valid output', async () => {
    const f = reply(JSON.stringify([{ name: 'Kite', description: 'Fun', category: 'outdoors', reason: 'Likes outdoors' }]))
    const r = await aiGiftIdeas({ ...env, GEMINI_API_KEY: 'k' }, base, 3, f as never)
    expect(r).toMatchObject({ status: 'ok', ideas: [{ name: 'Kite' }] })
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).not.toContain('k=')
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('k')
  })
  it('discards malformed or failed responses', async () => {
    expect((await aiGiftIdeas({ ...env, GEMINI_API_KEY: 'k' }, base, 3, reply('not json') as never)).status).toBe('failed')
    expect((await aiGiftIdeas({ ...env, GEMINI_API_KEY: 'k' }, base, 3, reply('[{"x":1}]') as never)).status).toBe('failed')
    const bad = vi.fn(async () => new Response('no', { status: 500 }))
    expect((await aiGiftIdeas({ ...env, GEMINI_API_KEY: 'k' }, base, 3, bad as never)).status).toBe('failed')
  })
})
