import { useState } from 'react'
import { api } from '@/services/api'
import { invalidateAll, useApi } from '@/hooks/useApi'

const card = 'rounded-3xl bg-white/90 p-5 shadow-soft'
const btn = 'min-h-11 rounded-full px-5 py-2 font-display font-bold transition disabled:opacity-50'
type Tab = 'messages' | 'shared-notes' | 'preferences'
interface Item { id: string; name: string; kind: string; body: string; status: 'pending' | 'resolved'; read: boolean; response: string | null; createdAt: string }
interface Pref { memberId: string; name: string; categories: string; hobbies: string; colours: string; preferences: string; specialRequests: string; importantInfo: string; productLink: string | null; shareWithGiver: boolean; updatedAt: string }
const KIND: Record<string, string> = { question: 'Question', feedback: 'Feedback', participation: 'Participation', request: 'Request', shared_note: 'Shared note' }
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** Notes & Requests: only what participants chose to send. Private personal notes are never loaded here. */
export function NotesAdmin() {
  const [tab, setTab] = useState<Tab>('messages')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<'' | 'pending' | 'resolved'>('')
  const [unread, setUnread] = useState(false)
  const { data: sum } = useApi<{ unreadMessages: number; unreadSharedNotes: number; messages: number; sharedNotes: number; preferences: number }>('/company/admin/notes/summary')
  const qs = `type=${tab}${q ? `&q=${encodeURIComponent(q)}` : ''}${tab !== 'preferences' && status ? `&status=${status}` : ''}${tab !== 'preferences' && unread ? '&unread=1' : ''}`
  const { data, loading, error } = useApi<{ items: (Item & Pref)[]; unavailable?: boolean }>(`/company/admin/notes?${qs}`)
  const [reply, setReply] = useState<Record<string, string>>({})
  const [err, setErr] = useState('')
  const patch = async (id: string, body: object) => { setErr(''); try { await api(`/company/admin/notes/${id}`, { method: 'PATCH', body }); invalidateAll() } catch (e) { setErr(e instanceof Error ? e.message : 'Could not update.') } }
  const tabs: [Tab, string, number | undefined][] = [['messages', 'Messages', sum?.unreadMessages], ['shared-notes', 'Shared notes', sum?.unreadSharedNotes], ['preferences', 'Gift preferences & requests', undefined]]
  return (
    <div className={card}>
      <h2 className="font-display text-2xl font-bold">Notes &amp; requests</h2>
      <p className="mt-1 text-sm text-plum/70">Only what people chose to send you. Personal notes stay private unless the owner shares a copy.</p>
      {data?.unavailable && <p role="status" className="mt-3 rounded-2xl bg-white p-3 text-sm font-semibold text-plum/75">Messages, shared notes and gift preferences will appear here once the latest database update has been applied.</p>}
      <div className="mt-3 flex flex-wrap gap-2" role="tablist">
        {tabs.map(([t, l, n]) => <button key={t} role="tab" aria-selected={tab === t} className={`${btn} ${tab === t ? 'bg-plum text-white' : 'bg-white ring-1 ring-plum/15'}`} onClick={() => setTab(t)}>{l}{n ? ` (${n} new)` : ''}</button>)}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input className="field max-w-xs" placeholder="Search name or text" aria-label="Search notes" value={q} onChange={(e) => setQ(e.target.value)} />
        {tab !== 'preferences' && <>
          <select className="field max-w-[10rem]" aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}><option value="">All</option><option value="pending">Pending</option><option value="resolved">Resolved</option></select>
          <label className="flex items-center gap-1 text-sm font-bold"><input type="checkbox" checked={unread} onChange={(e) => setUnread(e.target.checked)} /> Unread only</label>
        </>}
      </div>
      {err && <p role="alert" className="mt-2 font-bold text-coral">{err}</p>}
      {loading && <p role="status" className="mt-3 text-plum/70">Loading…</p>}
      {error && <p role="alert" className="mt-3 font-bold text-coral">{error.message}</p>}
      {data && data.items.length === 0 && <p className="mt-3 text-plum/70">Nothing here yet.</p>}
      <ul className="mt-3 space-y-3">
        {tab === 'preferences'
          ? (data?.items ?? []).map((p) => (
            <li key={p.memberId} className="rounded-2xl bg-white p-4 ring-1 ring-plum/10">
              <p className="font-bold">{p.name} <span className="text-xs font-semibold text-plum/60">· updated {when(p.updatedAt)} · {p.shareWithGiver ? 'shared with their giver' : 'giver cannot see'}</span></p>
              <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
                {([['Categories', p.categories], ['Hobbies', p.hobbies], ['Colours', p.colours], ['Preferences', p.preferences], ['Special requests', p.specialRequests], ['Important', p.importantInfo]] as const).filter(([, v]) => v).map(([l, v]) => <div key={l}><dt className="font-bold text-plum/60">{l}</dt><dd className="whitespace-pre-wrap">{v}</dd></div>)}
              </dl>
              {p.productLink && <a className="mt-1 inline-block text-sm font-bold underline" href={p.productLink} target="_blank" rel="noopener noreferrer nofollow">Product link</a>}
            </li>))
          : (data?.items ?? []).map((m) => (
            <li key={m.id} className={`rounded-2xl p-4 ring-1 ring-plum/10 ${m.read ? 'bg-white' : 'bg-sunshine/25'}`}>
              <p className="text-sm"><b>{m.name}</b> · {KIND[m.kind] ?? m.kind} · {when(m.createdAt)} · {m.read ? 'Read' : '🔵 Unread'} · {m.status === 'resolved' ? '✅ Resolved' : '⏳ Pending'}</p>
              <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
              {m.response && <p className="mt-2 rounded-xl bg-mint/40 p-2 text-sm"><b>Your reply:</b> {m.response}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm font-bold">
                <button className="underline" onClick={() => patch(m.id, { read: !m.read })}>{m.read ? 'Mark unread' : 'Mark read'}</button>
                <button className="underline" onClick={() => patch(m.id, { status: m.status === 'resolved' ? 'pending' : 'resolved' })}>{m.status === 'resolved' ? 'Reopen' : 'Mark resolved'}</button>
              </div>
              {m.kind !== 'shared_note' && (
                <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); const r = (reply[m.id] ?? '').trim(); if (r) void patch(m.id, { response: r }).then(() => setReply((x) => ({ ...x, [m.id]: '' }))) }}>
                  <input className="field" aria-label={`Reply to ${m.name}`} maxLength={1000} placeholder="Write a reply" value={reply[m.id] ?? ''} onChange={(e) => setReply((x) => ({ ...x, [m.id]: e.target.value }))} />
                  <button className={`${btn} bg-bubblegum text-white`}>Reply</button>
                </form>
              )}
            </li>))}
      </ul>
    </div>
  )
}
