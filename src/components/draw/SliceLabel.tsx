import { fitLabel } from '@/lib/wheel'

/**
 * A participant name written along the radius of one slice. Slices on the left half are flipped half a turn so every name
 * reads left-to-right (never upside down); long names are split over two lines when that fits better.
 */
export function SliceLabel({ name, n, mid, rim = 188, fill = '#2d1b3d' }: { name: string; n: number; mid: number; rim?: number; fill?: string }) {
  const f = fitLabel(name, n)
  const flip = mid > 180 && mid < 360 // left half of the wheel
  const x = flip ? 200 - rim : rim
  const line = (i: number) => (i === 0 ? -(f.size * 0.55) : f.size * 1.1)
  return (
    <text x={x} y="100" fontSize={f.size} fontWeight="700" fill={fill} textAnchor={flip ? 'start' : 'end'} dominantBaseline="central"
      transform={`rotate(${flip ? mid + 90 : mid - 90} 100 100)`}>
      {f.lines.length === 1 ? f.lines[0] : f.lines.map((l, i) => <tspan key={i} x={x} dy={line(i).toFixed(2)}>{l}</tspan>)}
    </text>
  )
}
