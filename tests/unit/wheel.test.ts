import { describe, expect, it } from 'vitest'
import { borderClearance, fitLabel, landingRotation, sliceArc, sliceUnderPointer } from '../../src/lib/wheel'

describe('wheel geometry', () => {
  it.each([2, 3, 4, 5, 6, 7, 12, 13, 20, 26, 27, 40])('parks every slice exactly under the pointer for %i participants', (n) => {
    for (let i = 0; i < n; i++) {
      for (const extraTurns of [0, 1800, 3600]) {
        const rot = extraTurns + landingRotation(i, n)
        expect(sliceUnderPointer(rot, n)).toBe(i)
        // Half a slice from either border: never on a white dividing line.
        expect(borderClearance(rot, n)).toBeCloseTo(sliceArc(n) / 2, 6)
      }
    }
  })
  it('is deterministic', () => {
    expect(landingRotation(3, 11)).toBe(landingRotation(3, 11))
  })
  it('keeps names readable', () => {
    const short = fitLabel('Asha Rao', 26)
    expect(short.truncated).toBe(false)
    expect(short.size).toBeGreaterThanOrEqual(4)
    // Every real-world length fits inside the usable radius at 26 slices (no overlap with the hub).
    for (const name of ['Deepak Khetmalis', 'Shwetali Gaikwad', 'Yashashri Sonar', 'Mahesh Kokadwar', 'Parth Lokmanwar']) {
      const f = fitLabel(name, 26)
      expect(f.truncated).toBe(false)
      expect(Math.max(...f.lines.map((l) => l.length)) * f.size * 0.75).toBeLessThanOrEqual(66.5)
      expect(f.size).toBeGreaterThanOrEqual(4.5)
    }
    const long = fitLabel('Venkata Subramanyam Chandrasekharan Iyer-Pillai Junior', 26)
    expect(long.lines.join(' ').length).toBeLessThan(55)
    expect(fitLabel('  Spaced   Name ', 8).lines.join(' ')).toBe('Spaced Name')
    expect(fitLabel('Ünïcode Nämé', 8).lines.join(' ')).toBe('Ünïcode Nämé')
  })
  it('keeps neighbouring names apart: text is thinner than the slice at its inner end', () => {
    for (const n of [12, 20, 26, 40]) {
      for (const name of ['Deepak Khetmalis', 'Shahnawaz Khan', 'Pramod Gurav', 'Puja Chavan', 'Seema Bodra', 'Yashashri Sonar']) {
        const f = fitLabel(name, n)
        const longest = Math.max(...f.lines.map((l) => l.length))
        const inner = 88 - longest * f.size * 0.75
        const height = f.lines.length === 1 ? f.size * 1.2 : f.size * 2.3
        if (!f.truncated) expect(height).toBeLessThanOrEqual(((Math.PI * 2 * inner) / n) * 0.9 + 0.2)
      }
    }
  })
})
