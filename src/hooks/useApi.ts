import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from '@/services/api'

const subs = new Set<() => void>()
/** Refetch every mounted useApi after a mutation. */
export const invalidateAll = () => subs.forEach((f) => f())

export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ data: T | null; error: ApiError | null; loading: boolean }>({ data: null, error: null, loading: !!path })
  const [tick, setTick] = useState(0)
  useEffect(() => { const f = () => setTick((t) => t + 1); subs.add(f); return () => { subs.delete(f) } }, [])
  useEffect(() => {
    if (!path) return
    let live = true
    api<T>(path)
      .then((data) => live && setState({ data, error: null, loading: false }))
      .catch((e: ApiError) => live && setState((s) => ({ data: s.data, error: e, loading: false })))
    return () => { live = false }
  }, [path, tick])
  const reload = useCallback(() => invalidateAll(), [])
  return { ...state, reload }
}
