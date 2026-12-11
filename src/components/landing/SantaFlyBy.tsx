import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { SleighTeam } from './SleighTeam'
import { supports3d } from '@/lib/webgl'

const FlightScene = lazy(() => import('./three/FlightScene'))

const FLIGHT_MS = 9000

/** Silent welcome fly-by (the music lives in <ChristmasMusic />). Plays once per page load; the overlay never blocks input. */
export default function SantaFlyBy({ onDone }: { onDone: () => void }) {
  const moverRef = useRef<HTMLDivElement>(null)
  const [greeting, setGreeting] = useState(true)
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [use3d] = useState(() => !reduced && supports3d())
  const finishRef = useRef<() => void>(() => {})
  const onFlightEnd = useCallback(() => finishRef.current(), [])
  const flightDriver = useRef({ kind: 'time' as const, durationMs: FLIGHT_MS, onEnd: onFlightEnd }).current

  useEffect(() => {
    let cancelled = false
    let anim: Animation | undefined
    let tail: number | undefined
    const el = moverRef.current
    const finish = () => { if (!cancelled) { setGreeting(false); onDone() } }
    finishRef.current = finish
    if (use3d) {
      // the 3D scene runs its own clock and calls finish() when Rudolph has left the screen
    } else if (reduced || !el || typeof el.animate !== 'function') {
      tail = window.setTimeout(finish, 3500) // no travelling motion: a short static greeting instead
    } else {
      const w = el.offsetWidth
      const vw = window.innerWidth
      anim = el.animate([
        { transform: `translate(${-w - 20}px, 0px)` },
        { transform: `translate(${vw * 0.5 - w / 2}px, -3vh)`, offset: 0.5 },
        { transform: `translate(${vw + 20}px, 0px)` },
      ], { duration: FLIGHT_MS, easing: 'ease-in-out', fill: 'forwards' })
      anim.onfinish = finish
    }
    return () => { cancelled = true; anim?.cancel(); if (tail) window.clearTimeout(tail) }
  }, [onDone, reduced, use3d])

  return (
    <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden" data-testid="santa-flyby" aria-hidden={!reduced}>
      {reduced ? (
        greeting && <p role="status" className="absolute left-1/2 top-24 -translate-x-1/2 rounded-full bg-white/95 px-5 py-2 font-display text-lg font-bold text-plum shadow-glow-pink">🎅 Merry Christmas!</p>
      ) : use3d ? (
        <Suspense fallback={null}><FlightScene driver={flightDriver} className="!absolute inset-0 h-full w-full" /></Suspense>
      ) : (
        <div ref={moverRef} className="absolute left-0 top-[12vh] w-[clamp(300px,52vw,640px)] will-change-transform" style={{ transform: 'translateX(-120vw)' }}>
          <SleighTeam />
        </div>
      )}
    </div>
  )
}
