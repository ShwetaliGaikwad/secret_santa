import { memo, useMemo } from 'react'

function SnowfallBackgroundBase({ count = 28 }: { count?: number }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        left: (i * 37) % 100,
        size: 10 + ((i * 7) % 14),
        duration: 9 + ((i * 5) % 11),
        delay: -((i * 3) % 12),
        opacity: 0.45 + ((i * 11) % 5) / 10,
      })),
    [count],
  )
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[1] overflow-hidden">
      {flakes.map((f) => (
        <span
          key={f.id}
          className="snowflake"
          style={{ left: `${f.left}%`, fontSize: f.size, opacity: f.opacity, animationDuration: `${f.duration}s`, animationDelay: `${f.delay}s` }}
        >
          ❄
        </span>
      ))}
    </div>
  )
}
export const SnowfallBackground = memo(SnowfallBackgroundBase)
