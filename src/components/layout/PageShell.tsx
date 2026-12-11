import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChristmasNavbar } from './ChristmasNavbar'
import { ChristmasFooter } from './ChristmasFooter'
import { SnowfallBackground } from '@/components/christmas/SnowfallBackground'

/** Scrolls to #section links (the browser cannot, because the page renders after load) and to top on page change. */
function useScrollToHash() {
  const { pathname, hash } = useLocation()
  const reduce = useReducedMotion()
  useEffect(() => {
    const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null
    if (target) {
      const t = window.setTimeout(() => target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }), 60)
      return () => window.clearTimeout(t)
    }
    window.scrollTo(0, 0)
  }, [pathname, hash, reduce])
}

const snowCount = () => (typeof window !== 'undefined' && window.innerWidth < 640 ? 10 : 24)

export function PageShell() {
  const { pathname } = useLocation()
  useScrollToHash()
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-full bg-plum px-4 py-2 font-bold text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>
      <SnowfallBackground count={snowCount()} />
      <ChristmasNavbar />
      <AnimatePresence mode="wait">
        <motion.main id="main" tabIndex={-1} key={pathname} className="relative z-10" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
          <Outlet />
        </motion.main>
      </AnimatePresence>
      <ChristmasFooter />
    </>
  )
}
