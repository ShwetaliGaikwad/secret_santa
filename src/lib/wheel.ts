/**
 * Wheel geometry. Slice i covers [i*arc, (i+1)*arc] degrees measured clockwise from the TOP, and the pointer sits at the top.
 * Rotating the wheel clockwise by R moves a point at angle a to a+R, so the slice centre c reaches the pointer when
 * R ≡ -c (mod 360). Landing on the centre keeps the pointer half a slice away from every dividing border.
 */
export const sliceArc = (n: number) => 360 / Math.max(1, n)
export const sliceCentre = (index: number, n: number) => index * sliceArc(n) + sliceArc(n) / 2
/** Rotation (0–360) that parks slice `index` under the pointer. */
export const landingRotation = (index: number, n: number) => ((360 - sliceCentre(index, n)) % 360 + 360) % 360
/** Which slice is under the pointer after the wheel has been rotated by `rotation` degrees. */
export const sliceUnderPointer = (rotation: number, n: number) => Math.floor((((360 - (rotation % 360)) % 360 + 360) % 360) / sliceArc(n)) % Math.max(1, n)
/** How far (in degrees) the pointer is from the nearest dividing border, for a given rotation. */
export const borderClearance = (rotation: number, n: number) => {
  const arc = sliceArc(n); const within = (((360 - (rotation % 360)) % 360) + 360) % 360 % arc
  return Math.min(within, arc - within)
}

/**
 * Font size and lines that fit one slice, for names written along the radius. The usable length runs from the rim to
 * just outside the centre hub (about 66 viewBox units). Long names are split over two lines at the best space.
 */
export interface Label { lines: string[]; size: number; truncated: boolean }
const RADIAL = 66
const RIM = 88 // distance from the centre to where names start (viewBox units)
const CHAR = 0.75 // average glyph width as a fraction of the font size (bold display font)
export function fitLabel(name: string, n: number): Label {
  const full = name.replace(/\s+/g, ' ').trim()
  const cap = n <= 8 ? 12 : 9
  /**
   * Largest font size at which the text (a) stays inside the radius budget and (b) is thinner than the slice at its
   * INNER end, where the slice is narrowest. That second rule is what stops neighbouring names from touching.
   */
  const fit = (lines: string[]) => {
    const longest = Math.max(...lines.map((l) => l.length))
    for (let size = cap; size >= 4; size -= 0.1) {
      const length = longest * size * CHAR
      const height = lines.length === 1 ? size * 1.2 : size * 2.3
      const innerRadius = RIM - length
      if (length <= RADIAL && height <= ((Math.PI * 2 * innerRadius) / Math.max(1, n)) * 0.9) return size
    }
    return 0
  }
  const options: string[][] = [[full]]
  const spaces = [...full.matchAll(/ /g)].map((m) => m.index as number)
  if (spaces.length) {
    const best = spaces.reduce((a, b) => (Math.abs(b - full.length / 2) < Math.abs(a - full.length / 2) ? b : a))
    options.push([full.slice(0, best), full.slice(best + 1)])
  }
  const [lines, size] = options.map((o) => [o, fit(o)] as const).sort((a, b) => b[1] - a[1])[0]
  const round = (x: number) => Math.round(x * 10) / 10
  if (size >= 4) return { lines, size: round(size), truncated: false }
  const keep = Math.max(3, Math.floor(RADIAL / (4 * CHAR)) - 1)
  return { lines: [`${full.slice(0, keep)}…`], size: 4, truncated: true }
}
