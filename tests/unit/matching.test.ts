import { describe, expect, it } from 'vitest'
import { computeDraw, cryptoRng, shuffle, validateDraw, type DrawInput } from '../../worker/src/algorithms/matching'

const ids = (n: number) => Array.from({ length: n }, (_, i) => `m${i}`)
const seeded = (seed: number) => { let s = seed >>> 0; return (max: number) => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s % max } }

describe('computeDraw', () => {
  it('never self-assigns and gives everyone exactly one giver and one receiver', () => {
    for (let n = 3; n <= 40; n++) {
      for (let k = 0; k < 20; k++) {
        const input: DrawInput = { memberIds: ids(n), exclusions: [] }
        const r = computeDraw(input)
        expect(r.ok).toBe(true)
        if (r.ok) expect(validateDraw(input, r.pairs)).toBe(true)
      }
    }
  })

  it('respects exclusions across many seeds', () => {
    const memberIds = ids(6)
    const exclusions: [string, string][] = [['m0', 'm1'], ['m1', 'm0'], ['m2', 'm3'], ['m3', 'm2'], ['m4', 'm5']]
    for (let seed = 1; seed <= 200; seed++) {
      const r = computeDraw({ memberIds, exclusions }, seeded(seed))
      expect(r.ok).toBe(true)
      if (r.ok) expect(validateDraw({ memberIds, exclusions }, r.pairs)).toBe(true)
    }
  })

  it('finds a solution when only one exists (needs augmenting paths)', () => {
    // Allowed: m0->m1, m1->m2, m2->m0 only.
    const memberIds = ids(3)
    const exclusions: [string, string][] = [['m0', 'm2'], ['m1', 'm0'], ['m2', 'm1']]
    for (let seed = 1; seed <= 100; seed++) {
      const r = computeDraw({ memberIds, exclusions }, seeded(seed))
      expect(r.ok).toBe(true)
      if (r.ok) expect(Object.fromEntries(r.pairs.map((p) => [p.giverId, p.receiverId]))).toEqual({ m0: 'm1', m1: 'm2', m2: 'm0' })
    }
  })

  it('reports impossible constraints with the blocked giver', () => {
    const memberIds = ids(3)
    const exclusions: [string, string][] = [['m0', 'm1'], ['m0', 'm2']]
    const r = computeDraw({ memberIds, exclusions })
    expect(r).toMatchObject({ ok: false, reason: 'impossible' })
    if (!r.ok) expect(r.blockedGiverIds.length).toBeGreaterThan(0)
  })

  it('detects impossibility from a shared receiver (Hall violation)', () => {
    const memberIds = ids(4)
    // m0, m1 and m2 may only give to m3.
    const exclusions: [string, string][] = [['m0', 'm1'], ['m0', 'm2'], ['m1', 'm0'], ['m1', 'm2'], ['m2', 'm0'], ['m2', 'm1']]
    expect(computeDraw({ memberIds, exclusions }).ok).toBe(false)
  })

  it('rejects fewer than three people and duplicate ids', () => {
    expect(computeDraw({ memberIds: ids(2), exclusions: [] })).toMatchObject({ ok: false, reason: 'too_few' })
    expect(computeDraw({ memberIds: ['a', 'a', 'b'], exclusions: [] })).toMatchObject({ ok: false, reason: 'duplicate_members' })
  })

  it('ignores exclusions that reference unknown members', () => {
    const r = computeDraw({ memberIds: ids(3), exclusions: [['ghost', 'm0']] })
    expect(r.ok).toBe(true)
  })

  it('is deterministic for a given rng and varies across rngs', () => {
    const input = { memberIds: ids(10), exclusions: [] }
    const key = (s: number) => { const r = computeDraw(input, seeded(s)); return r.ok ? JSON.stringify(r.pairs.sort((a, b) => a.giverId.localeCompare(b.giverId))) : '' }
    expect(key(7)).toBe(key(7))
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(key)).size).toBeGreaterThan(1)
  })
})

describe('validateDraw', () => {
  const input: DrawInput = { memberIds: ids(3), exclusions: [['m0', 'm1']] }
  it('rejects self, excluded, duplicate receiver and missing pairs', () => {
    expect(validateDraw(input, [{ giverId: 'm0', receiverId: 'm0' }, { giverId: 'm1', receiverId: 'm2' }, { giverId: 'm2', receiverId: 'm1' }])).toBe(false)
    expect(validateDraw(input, [{ giverId: 'm0', receiverId: 'm1' }, { giverId: 'm1', receiverId: 'm2' }, { giverId: 'm2', receiverId: 'm0' }])).toBe(false)
    expect(validateDraw(input, [{ giverId: 'm0', receiverId: 'm2' }, { giverId: 'm1', receiverId: 'm2' }, { giverId: 'm2', receiverId: 'm0' }])).toBe(false)
    expect(validateDraw(input, [{ giverId: 'm0', receiverId: 'm2' }, { giverId: 'm1', receiverId: 'm0' }])).toBe(false)
  })
  it('accepts a valid draw', () => {
    expect(validateDraw(input, [{ giverId: 'm0', receiverId: 'm2' }, { giverId: 'm1', receiverId: 'm0' }, { giverId: 'm2', receiverId: 'm1' }])).toBe(true)
  })
})

describe('randomness helpers', () => {
  it('cryptoRng stays in range and shuffle keeps elements', () => {
    for (let i = 0; i < 500; i++) { const v = cryptoRng(7); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(7) }
    expect(shuffle([1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5])
    expect(() => cryptoRng(0)).toThrow()
  })

  it('never mirrors a fixed pair: a fixed receiver does not give back to their fixed giver', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
    const forced = [{ giverId: 'a', receiverId: 'b' }, { giverId: 'c', receiverId: 'd' }]
    for (let i = 0; i < 300; i++) {
      const r = computeDraw({ memberIds: ids, exclusions: [], forced, noMirror: forced })
      expect(r.ok).toBe(true)
      if (!r.ok) return
      expect(r.pairs.find((p) => p.giverId === 'b')?.receiverId).not.toBe('a')
      expect(r.pairs.find((p) => p.giverId === 'd')?.receiverId).not.toBe('c')
      expect(r.pairs.filter((p) => (p.giverId === 'a' && p.receiverId === 'b') || (p.giverId === 'c' && p.receiverId === 'd'))).toHaveLength(2)
      expect(validateDraw({ memberIds: ids, exclusions: [], forced, noMirror: forced }, r.pairs)).toBe(true)
    }
  })
})
