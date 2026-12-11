import { Link } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { useApi } from '@/hooks/useApi'
import { usePolling } from '@/hooks/usePolling'
import type { NotificationList } from '@/types/social'

export function NotificationBell() {
  const { data } = useApi<NotificationList>('/notifications')
  usePolling(30_000)
  const n = data?.unread ?? 0
  return (
    <Link to="/notifications" aria-label={n ? `Notifications, ${n} unread` : 'Notifications'} className="relative rounded-full bg-white p-2 shadow-soft">
      <Bell size={22} />
      {n > 0 && <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-coral px-1 text-xs font-extrabold text-white">{n > 9 ? '9+' : n}</span>}
    </Link>
  )
}
