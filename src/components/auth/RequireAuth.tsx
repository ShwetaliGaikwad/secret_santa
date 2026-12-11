import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useApi } from '@/hooks/useApi'
import type { Me } from '@/types'
import { LoadingAnimation } from '@/components/christmas/LoadingAnimation'
import { EmptyState } from '@/components/christmas/EmptyState'

export function useMe() { return useApi<Me>('/me') }

/** Client-side routing guard only; every API endpoint re-checks authorization on the server. */
export function RequireAuth() {
  const { data, loading, error } = useMe()
  const { pathname } = useLocation()
  if (loading) return <LoadingAnimation label="Checking your sleigh pass…" />
  if (error && !data) return <div className="mx-auto max-w-xl p-8"><EmptyState emoji="🛷" title="Can't reach the North Pole" text={error.message} /></div>
  if (!data || data.kind === null) return <Navigate to="/login" replace state={{ from: pathname }} />
  if (data.kind === 'user' && !data.profile && pathname !== '/onboarding') return <Navigate to="/onboarding" replace />
  return <Outlet />
}
