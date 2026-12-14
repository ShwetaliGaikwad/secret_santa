import { useCallback, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { FestiveButton } from '@/components/christmas/FestiveButton'
import { landingRotation } from '@/lib/wheel'
import { SliceLabel } from './SliceLabel'
import { ResultModal } from './ResultModal'

const COLORS = ['#FF75A9', '#69D8B2', '#A88BFF', '#FFCE58', '#70CFFF', '#F45D62']
const FULL_TURNS = 1800 // 5 full rotations per spin

export interface RevealPerson { displayName: string; avatar: string }

interface Props {
  /** Everyone except the viewer. Only used to draw slices. */
  candidates: RevealPerson[]
  /** The result already stored by the server, or null when this person has not spun yet. This component never chooses it. */
  receiver: RevealPerson | null
  /** Called by the first spin: asks the server to fix this person's match and returns it. */
  onSpin?: () => Promise<RevealPerson>
  /** Remembers on this device that the one allowed spin was used, so the wheel cannot be spun again after reloading. */
  storageKey?: string
  /** Called once the first spin has finished and the result is shown. */
  onRevealed?: () => void
}

const point = (deg: number, r: number): [number, number] => {
  const a = ((deg - 90) * Math.PI) / 180
  return [100 + r * Math.cos(a), 100 + r * Math.sin(a)]
}

/**
 * Pure visualization: the wheel always lands on the server-stored receiver. Each person gets ONE spin; afterwards
 * the wheel is locked and shows the same person. Nothing here can alter an assignment.
 */
export function RevealExperience({ candidates, receiver: stored, onSpin, storageKey, onRevealed }: Props) {
  const reduce = useReducedMotion()
  const alreadyUsed = () => { try { return !!storageKey && localStorage.getItem(storageKey) === '1' } catch { return false } }
  const [used, setUsed] = useState(alreadyUsed) // one spin per person: afterwards the wheel is locked and just shows the result
  const [spins, setSpins] = useState(used ? 1 : 0)
  const [spinning, setSpinning] = useState(false)
  const [open, setOpen] = useState(used)
  const [modal, setModal] = useState(false)
  const [fetched, setFetched] = useState<RevealPerson | null>(null)
  const [fetchErr, setFetchErr] = useState('')
  const receiver: RevealPerson = fetched ?? stored ?? { displayName: '', avatar: '🎁' }
  const known = !!(fetched ?? stored)
  const lock = () => { setUsed(true); try { if (storageKey) localStorage.setItem(storageKey, '1') } catch { /* private mode: still locked for this visit */ } }

  const slices = !known || candidates.some((c) => c.displayName === receiver.displayName) ? candidates : [...candidates, receiver]
  const n = slices.length
  const arc = 360 / n
  const idx = Math.max(0, slices.findIndex((c) => c.displayName === receiver.displayName))
  const landing = landingRotation(idx, n)

  /** First spin: the server fixes the match, then the wheel lands on it. Later spins just replay the stored one. */
  const resolve = async (): Promise<boolean> => {
    if (known) return true
    if (!onSpin) return false
    try { setFetchErr(''); setFetched(await onSpin()); return true } catch (e) { setFetchErr(e instanceof Error ? e.message : 'Something went wrong. Please try again.'); return false }
  }
  const spin = async () => {
    if (spinning || used) return
    setSpinning(true)
    if (!(await resolve())) { setSpinning(false); return }
    setOpen(false); setSpins((s) => s + 1)
  }
  const skip = async () => { if (spinning || used) return; setSpinning(true); const ok = await resolve(); setSpinning(false); if (ok) { lock(); setOpen(true); setModal(true); onRevealed?.() } }
  const settle = () => { setSpinning(false); if (spins > 0 && !used) { lock(); setOpen(true); setModal(true); onRevealed?.() } }
  const closeModal = useCallback(() => setModal(false), [])

  return (
    <div className="grid items-center gap-8 md:grid-cols-2">
      <AnimatePresence>{modal && known && <ResultModal name={receiver.displayName} avatar={receiver.avatar} onClose={closeModal} />}</AnimatePresence>
      <div className="relative mx-auto w-full max-w-md pt-10">
        {open && known && <p className="absolute left-1/2 top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-plum px-4 py-1 text-sm font-extrabold text-white shadow-candy">{receiver.displayName}</p>}
        <div aria-hidden="true" className="absolute left-1/2 top-[26px] z-10 -translate-x-1/2 text-4xl drop-shadow">🔻</div>
        <motion.svg
          viewBox="0 0 200 200" role="img" aria-label="Wheel of participants"
          initial={used ? false : undefined}
          animate={{ rotate: spins * FULL_TURNS + landing }}
          transition={{ duration: reduce ? 0 : 4.5, ease: [0.12, 0.7, 0.1, 1] }}
          onAnimationComplete={settle}
        >
          {slices.map((p, i) => {
            const [x1, y1] = point(i * arc, 96)
            const [x2, y2] = point((i + 1) * arc, 96)
            const path = n === 1 ? 'M100 4 A96 96 0 1 1 99.9 4 Z' : `M100 100 L${x1} ${y1} A96 96 0 ${arc > 180 ? 1 : 0} 1 ${x2} ${y2} Z`
            return (
              <g key={p.displayName}>
                <path d={path} fill={COLORS[i % COLORS.length]} stroke={open && i === idx ? '#593D69' : '#fff'} strokeWidth={open && i === idx ? 4 : 3} />
                {n === 1
                  ? <text x="100" y="60" fontSize={9} fontWeight="700" fill="#2d1b3d" textAnchor="middle">{p.displayName}</text>
                  : <SliceLabel name={p.displayName} n={n} mid={i * arc + arc / 2} rim={190} />}
              </g>
            )
          })}
        </motion.svg>
        {!used && <button type="button" onClick={spin} disabled={spinning} aria-label="Spin the wheel"
          className="absolute left-1/2 top-[calc(50%+1.25rem)] z-10 flex h-[18%] w-[18%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-4 border-plum bg-white font-display text-[0.7rem] font-extrabold leading-tight text-bubblegum shadow-candy transition hover:scale-110 focus-visible:outline-2 disabled:opacity-80 sm:text-sm">
          <span aria-hidden="true">🎅</span>{spinning ? '…' : 'SPIN'}
        </button>}
      </div>

      <div className="space-y-4 text-center md:text-left">
        <AnimatePresence mode="wait">
          {open && known ? (
            <motion.div key="open" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 14 }}
              className="rounded-[2rem] bg-white p-6 shadow-soft" role="status" aria-live="polite">
              <div className="text-6xl" aria-hidden="true">{receiver.avatar}</div>
              <p className="mt-2 font-semibold text-plum/70">You are the Secret Santa for</p>
              <p className="font-display text-4xl text-bubblegum">{receiver.displayName}</p>
              <p className="mt-2 text-sm font-semibold text-plum/60">Keep it secret. Only you can see this.</p>
            </motion.div>
          ) : (
            <motion.div key="closed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="rounded-[2rem] bg-white/70 p-6 shadow-soft">
              <div className="text-6xl" aria-hidden="true">🎁</div>
              <p className="mt-2 font-semibold text-plum/75">{spinning ? 'Spinning…' : 'Spin the wheel to open your gift box.'}</p>
              {fetchErr && <p role="alert" className="mt-2 text-sm font-bold text-coral">{fetchErr}</p>}
            </motion.div>
          )}
        </AnimatePresence>
        {used
          ? <p className="text-sm font-semibold text-plum/60">You have used your one spin. Your match is final and cannot be changed.</p>
          : <>
            <div className="flex flex-wrap justify-center gap-3 md:justify-start">
              <FestiveButton variant="sunshine" onClick={spin} disabled={spinning}>Spin the wheel</FestiveButton>
              {!spinning && <FestiveButton variant="ghost" onClick={skip}>Skip animation</FestiveButton>}
            </div>
            <p className="text-sm font-semibold text-plum/50">You get one spin, and the name it lands on is your final match. It cannot be changed or spun again.</p>
          </>}
      </div>
    </div>
  )
}
