import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { useApi } from '@/hooks/useApi'
import { landingRotation } from '@/lib/wheel'
import { SliceLabel } from '@/components/draw/SliceLabel'

const SLICES = ['#FF75A9', '#69D8B2', '#A88BFF', '#FFCE58', '#70CFFF', '#F45D62']
const ICONS = ['🎁', '🍬', '🎄', '⭐', '🧦', '🔔']

const point = (deg: number, r: number): [number, number] => {
  const a = ((deg - 90) * Math.PI) / 180
  return [100 + r * Math.cos(a), 100 + r * Math.sin(a)]
}

/**
 * Wheel preview, shown to signed-in participants on their Home page (never on the public landing page). Names come from the database through the API. START spins it for show only: the real
 * reveal uses the assignment already stored by the server.
 */
export function WheelPreview({ embedded = false, locked = false, practice = false }: { embedded?: boolean; locked?: boolean; practice?: boolean }) {
  const reduce = useReducedMotion()
  const [turn, setTurn] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [landed, setLanded] = useState<number | null>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const { data, loading, error, reload } = useApi<{ names: string[] }>('/company/wheel')
  const names = data?.names ?? [] // straight from the database: exact spellings, nothing hard-coded
  const n = names.length > 1 ? names.length : SLICES.length
  const arc = 360 / n
  // Preview spin: always parks on the CENTRE of a slice (never on a dividing border).
  const start = () => {
    if (spinning || loading || error) return
    const pick = Math.floor(Math.random() * n)
    setLanded(null); setPicked(pick); setSpinning(true)
    setTurn((t) => (Math.floor(t / 360) + 5) * 360 + landingRotation(pick, n))
  }
  const finish = () => { setSpinning(false); if (picked !== null) setLanded(picked) }
  const winner = landed !== null && names.length > 1 ? names[landed] : null
  return (
    <section id="wheel" aria-label="Wonder wheel" className={embedded ? '' : 'mx-auto max-w-6xl scroll-mt-24 px-4 py-16'}>
      <div className="grid items-center gap-10 rounded-[2.5rem] bg-white/70 p-8 shadow-soft md:grid-cols-2">
        <div>
          <h2 className="text-3xl sm:text-5xl">Spin the Wonder Wheel</h2>
          <p className="mt-3 font-semibold text-plum/75">
            {practice ? 'Everyone on the wheel is listed here. Try it out: this is only a practice spin for fun and does NOT decide your match. After the organizer runs the draw you get ONE real spin that shows your match, and it cannot be changed or spun again.' : locked ? 'Everyone on the wheel is listed here. Once the organizer runs the draw, you get ONE spin that shows your match. It cannot be changed or spun again.' : <>A joyful way to reveal your match. The wheel only <em>shows</em> a result the server already saved, so spinning again never changes who you got.</>}
          </p>
        </div>
        <div className="relative mx-auto w-full max-w-md pt-6">
          {winner && <p role="status" className="absolute left-1/2 top-[-8px] z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-plum px-4 py-1 text-sm font-extrabold text-white shadow-candy">🎉 {winner}</p>}
          <div aria-hidden="true" className="absolute left-1/2 top-[14px] z-10 -translate-x-1/2 text-4xl drop-shadow">🔻</div>
          <motion.svg viewBox="0 0 200 200" role="img" aria-label="Wheel of participants"
            animate={{ rotate: turn }} transition={{ duration: reduce ? 0 : 4.5, ease: [0.12, 0.7, 0.1, 1] }} onAnimationComplete={finish}>
            {Array.from({ length: n }, (_, i) => {
              const [x1, y1] = point(i * arc, 96)
              const [x2, y2] = point((i + 1) * arc, 96)
              const color = SLICES[i % SLICES.length]
              const mid = i * arc + arc / 2
              const [tx, ty] = point(mid, 66)
              const label = names[i]
              return (
                <g key={i}>
                  <path d={`M100 100 L${x1} ${y1} A96 96 0 0 1 ${x2} ${y2} Z`} fill={color} stroke={winner && i === landed ? '#593D69' : '#fff'} strokeWidth={winner && i === landed ? 4 : 3} />
                  {label
                    ? <SliceLabel name={label} n={n} mid={mid} fill="#3b2450" />
                    : <text x={tx} y={ty} fontSize="20" textAnchor="middle" dominantBaseline="middle">{ICONS[i % ICONS.length]}</text>}
                </g>
              )
            })}
          </motion.svg>
          <button type="button" onClick={start} disabled={spinning || loading || locked} aria-label={locked ? 'Wheel locked until the draw' : 'Spin the wheel'}
            className="absolute left-1/2 top-1/2 z-10 flex aspect-square h-auto w-[18%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-4 border-plum bg-white font-display text-[0.7rem] font-extrabold leading-tight text-bubblegum shadow-candy transition hover:scale-110 focus-visible:outline-2 disabled:opacity-80 sm:text-sm">
            {locked ? <span aria-hidden="true" className="text-2xl leading-none">🔒</span> : <><span aria-hidden="true">🎅</span>{spinning ? '…' : 'START'}</>}
          </button>
          <p role="status" aria-live="polite" className="mt-3 text-center text-sm font-semibold text-plum/70">
            {loading ? 'Loading the participant names…'
              : error ? <>We could not load the names. <button type="button" className="font-bold text-coral underline" onClick={reload}>Try again</button></>
                : names.length < 2 ? 'The names appear here as soon as the admin has loaded the employee list.'
                  : practice && !winner ? 'Practice spin only. Your real match is revealed after the draw.' : locked ? 'The draw has not happened yet. Your one spin unlocks after the organizer runs the draw.' : winner ? `The wheel stopped on ${winner}. (Practice spin only. Your real match is shown after the draw.)` : `${names.length} participants`}
          </p>
        </div>
      </div>
    </section>
  )
}
