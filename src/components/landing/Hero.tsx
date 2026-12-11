import { Component, Fragment, lazy, Suspense, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { FestiveButton } from '@/components/christmas/FestiveButton'
import { FloatingGifts } from '@/components/christmas/FloatingGifts'

const SantaScene = lazy(() => import('./SantaScene'))

/** If the illustration chunk fails to load the CTAs still work; the scene just stays empty. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? null : this.props.children }
}

const WORDS: { w: string; c?: string }[] = [
  { w: 'Welcome' }, { w: 'to' }, { w: 'the' }, { w: 'Most' }, { w: 'Magical', c: 'text-bubblegum' },
  { w: 'Secret' }, { w: 'Santa' }, { w: 'Wonderland!', c: 'text-lavender' },
]

export function Hero() {
  const reduce = useReducedMotion()
  return (
    <section className="relative overflow-hidden px-4 pb-20 pt-10 sm:pt-16 lg:pb-28">
      {/* soft atmosphere */}
      <div aria-hidden="true" className="pointer-events-none absolute -left-24 top-0 h-80 w-80 rounded-full bg-bubblegum/25 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute right-0 top-24 h-96 w-96 rounded-full bg-lavender/25 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-ice/30 blur-3xl" />
      <FloatingGifts />
      <div className="relative mx-auto grid max-w-7xl items-center gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-6">
        <div className="relative z-10">
          <h1 className="font-display text-4xl font-bold leading-[1.1] sm:text-6xl xl:text-7xl">
            {WORDS.map(({ w, c }, i) => (
              <Fragment key={w + i}>
              <motion.span className={`inline-block ${c ?? ''}`}
                initial={reduce ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08 * i, type: 'spring', stiffness: 160, damping: 16 }}>
                {w}
              </motion.span>{' '}
              </Fragment>
            ))}
          </h1>
          <motion.p className="mt-5 max-w-xl text-lg font-semibold text-plum/80 sm:text-xl" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}>
            Gather your favourite people, exchange surprises and make Christmas unforgettable.
          </motion.p>
          <motion.div className="mt-8 flex flex-col gap-4 sm:flex-row" initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }}>
            <FestiveButton to="/company" variant="pink" icon="🎄" fullWidth className="sm:w-auto">Participant login</FestiveButton>
            <FestiveButton to="/admin" variant="mint" icon="🛡️" fullWidth className="sm:w-auto">Admin login</FestiveButton>
          </motion.div>
        </div>
        <div className="relative -mx-2 sm:mx-0 lg:-mr-6">
          <div className="mx-auto aspect-[720/540] w-full max-w-[760px] overflow-hidden rounded-[2.5rem] bg-gradient-to-b from-ice/50 to-bubblegum/20 shadow-soft ring-4 ring-white/80">
            <SceneBoundary>
              <Suspense fallback={null}><SantaScene /></Suspense>
            </SceneBoundary>
          </div>
        </div>
      </div>
    </section>
  )
}
