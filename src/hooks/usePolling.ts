import { useEffect } from 'react'
import { invalidateAll } from './useApi'

/** Refetches mounted useApi data on an interval while the tab is visible. */
export function usePolling(ms: number) {
  useEffect(() => {
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') invalidateAll() }, ms)
    return () => window.clearInterval(id)
  }, [ms])
}
