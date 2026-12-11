import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '@/services/api'
import { invalidateAll, useApi } from '@/hooks/useApi'
import { usePolling } from '@/hooks/usePolling'
import type { GroupSummary } from '@/types'
import type { NotificationList } from '@/types/social'
import { EmptyState } from '@/components/christmas/EmptyState'
import { FestiveButton } from '@/components/christmas/FestiveButton'
import { LoadingAnimation } from '@/components/christmas/LoadingAnimation'
import { useGroupCtx } from './groupPages'
import { ChatThread } from '@/components/social/ChatThread'

export function MessagesHubPage() {
  const { data, loading } = useApi<{ groups: GroupSummary[] }>('/groups')
  if (loading) return <LoadingAnimation />
  const drawn = data?.groups.filter((g) => g.status === 'draw_completed' || g.status === 'completed') ?? []
  if (!drawn.length) return <EmptyState emoji="💌" title="No conversations yet" text="Anonymous messages open once a group's draw is done." />
  return (
    <div className="space-y-4">
      <h1 className="text-3xl sm:text-4xl">Messages</h1>
      <ul className="grid gap-3 md:grid-cols-2">
        {drawn.map((g) => (
          <li key={g.id} className="flex items-center justify-between gap-3 rounded-3xl bg-white p-4 shadow-soft">
            <span className="font-display text-lg">{g.name}</span>
            <FestiveButton variant="sunshine" to={`/groups/${g.id}/messages`}>Open</FestiveButton>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function GroupMessages() {
  const { group } = useGroupCtx()
  usePolling(15_000)
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <ChatThread groupId={group.id} thread="to-recipient" title="Message your recipient" hint="They will see it as coming from their Secret Santa, never from you by name." emptyText="Send a friendly hint or a question about their taste." />
      <ChatThread groupId={group.id} thread="from-santa" title="From your Secret Santa" hint="You cannot see who this is. Reply and they will get it." emptyText="Nothing yet. Your Santa may write soon." />
    </div>
  )
}

export function NotificationsPage() {
  const { data, loading, error } = useApi<NotificationList>('/notifications')
  const nav = useNavigate()
  usePolling(30_000)
  const markAll = async () => { await api('/notifications/read', { method: 'POST', body: {} }); invalidateAll() }
  useEffect(() => { document.title = 'Notifications · Secret Santa Wonderland' }, [])
  if (loading) return <LoadingAnimation />
  const open = async (n: NotificationList['items'][number]) => {
    if (!n.read) await api('/notifications/read', { method: 'POST', body: { ids: [n.id] } }).catch(() => undefined)
    invalidateAll()
    if (n.groupId) nav(`/groups/${n.groupId}${n.type === 'new_message' ? '/messages' : n.type === 'draw_completed' ? '/reveal' : ''}`)
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl sm:text-4xl">Notifications</h1>
        {!!data?.unread && <FestiveButton variant="ghost" onClick={markAll}>Mark all read</FestiveButton>}
      </div>
      {error && <p role="alert" className="font-bold text-coral">{error.message}</p>}
      {data?.items.length === 0 && <EmptyState emoji="🔔" title="All quiet" text="Joins, draws, messages and reminders show up here." />}
      <ul className="space-y-2">
        {data?.items.map((n) => (
          <li key={n.id}>
            <button type="button" onClick={() => open(n)} className={`w-full rounded-3xl p-4 text-left shadow-soft ${n.read ? 'bg-white/70' : 'bg-white ring-2 ring-bubblegum/50'}`}>
              <p className="font-display text-lg">{!n.read && <span className="sr-only">Unread: </span>}{n.title}</p>
              {n.body && <p className="font-semibold text-plum/75">{n.body}</p>}
              <time dateTime={n.createdAt} className="text-xs font-bold text-plum/50">{new Date(n.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</time>
            </button>
          </li>
        ))}
      </ul>
      <p className="text-sm font-semibold text-plum/55">Reminders are shown here only. <Link to="/dashboard" className="underline">Back home</Link></p>
    </div>
  )
}
