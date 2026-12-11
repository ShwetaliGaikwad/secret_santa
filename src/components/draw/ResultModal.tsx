import { useEffect, useMemo, useRef } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { FestiveButton } from '@/components/christmas/FestiveButton'

const COLOURS = ['#FF75A9', '#69D8B2', '#A88BFF', '#FFCE58', '#70CFFF', '#F45D62']

interface Props {
  /** The recipient already stored by the server. */
  name: string
  avatar: string
  onClose: () => void
  onReplay?: () => void
}

/** Festive result dialog. Purely presentational: it shows whatever name it is given and can change nothing. */
export function ResultModal({ name, avatar, onClose, onReplay }: Props) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  // Fixed pseudo-random pieces so the layout is stable between renders.
  const pieces = useMemo(() => Array.from({ length: 36 }, (_, i) => ({ id: i, x: (i * 37) % 100, delay: (i % 9) * 0.08, size: 6 + (i % 4) * 3, colour: COLOURS[i % COLOURS.length], spin: (i % 2 ? 1 : -1) * (180 + (i % 5) * 60) })), [])

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); previous?.focus?.() }
  }, [onClose])

  return (
    <motion.div className="fixed inset-0 z-50 flex items-center justify-center bg-plum/60 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      {!reduce && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {pieces.map((p) => (
            <motion.span key={p.id} className="absolute top-0 block rounded-sm" style={{ left: `${p.x}%`, width: p.size, height: p.size * 0.6, background: p.colour }}
              initial={{ y: -20, opacity: 1, rotate: 0 }} animate={{ y: '105vh', opacity: [1, 1, 0], rotate: p.spin }} transition={{ duration: 3.2, delay: p.delay, ease: 'easeIn' }} />
          ))}
        </div>
      )}
      <motion.div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="match-title" aria-describedby="match-name"
        initial={{ scale: 0.6, opacity: 0, y: 30 }} animate={{ scale: 1, opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 16 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-[2.5rem] border-4 border-white bg-gradient-to-b from-white to-pink-50 p-8 text-center shadow-soft outline-none">
        <div className="text-6xl" aria-hidden="true">{avatar}</div>
        <h2 id="match-title" className="mt-2 font-display text-3xl text-plum">Your Secret Santa Match!</h2>
        <p className="mt-3 font-semibold text-plum/70">You are the Secret Santa for</p>
        <p id="match-name" className="mt-1 break-words font-display text-4xl text-bubblegum">{name}</p>
        <p className="mt-3 text-sm font-semibold text-plum/60">Keep it secret. Only you can see this, and it never changes.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <FestiveButton variant="sunshine" onClick={onClose}>Got it! 🎄</FestiveButton>
          {onReplay && <FestiveButton variant="ghost" onClick={onReplay}>Replay animation</FestiveButton>}
        </div>
      </motion.div>
    </motion.div>
  )
}
