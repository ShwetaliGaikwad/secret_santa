import { useState, type FormEvent } from 'react'
import { useOutletContext } from 'react-router-dom'
import { api } from '@/services/api'
import { invalidateAll, useApi } from '@/hooks/useApi'
import { FestiveButton } from '@/components/christmas/FestiveButton'
import { GradientCard } from '@/components/christmas/GradientCard'
import { EmptyState } from '@/components/christmas/EmptyState'
import { LoadingAnimation } from '@/components/christmas/LoadingAnimation'

const useGroupId = () => useOutletContext<{ group: { id: string } }>().group.id
const msg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.')
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '')
const Privacy = ({ children }: { children: string }) => <p className="rounded-2xl bg-mint/40 p-3 text-sm font-bold">🔒 {children}</p>
const Status = ({ ok, err }: { ok: string; err: string }) => (err ? <p role="alert" className="font-bold text-coral">{err}</p> : ok ? <p role="status" className="font-bold text-plum">{ok}</p> : null)

// ---------- My gift preferences ----------
interface Prefs { categories: string; hobbies: string; colours: string; preferences: string; specialRequests: string; importantInfo: string; productLink: string | null; shareWithGiver: boolean; saved: boolean }

export function GroupPreferences() {
  const groupId = useGroupId()
  const { data, loading, error } = useApi<Prefs>(`/groups/${groupId}/gift-preferences`)
  if (loading) return <LoadingAnimation />
  if (error || !data) return <p role="alert" className="font-bold text-coral">{error?.message ?? 'Could not load your preferences.'}</p>
  return <PrefsForm key={String(data.saved)} groupId={groupId} initial={data} />
}

function PrefsForm({ groupId, initial }: { groupId: string; initial: Prefs }) {
  const [f, setF] = useState({ ...initial, productLink: initial.productLink ?? '' })
  const [ok, setOk] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))
  const save = async (ev: FormEvent) => {
    ev.preventDefault(); setBusy(true); setErr(''); setOk('')
    try { await api(`/groups/${groupId}/gift-preferences`, { method: 'PUT', body: { ...f, saved: undefined } }); setOk(f.shareWithGiver ? 'Saved. The organizer and the person who drew you can see this.' : 'Saved. Only the organizer can see this.'); invalidateAll() }
    catch (e) { setErr(msg(e)) } finally { setBusy(false) }
  }
  const field = (k: 'categories' | 'hobbies' | 'colours' | 'preferences' | 'specialRequests' | 'importantInfo', label: string, max: number) => (
    <label className="block"><span className="text-sm font-bold">{label}</span><textarea className="field mt-1 min-h-16" maxLength={max} value={f[k]} onChange={set(k)} /></label>
  )
  return (
    <form onSubmit={save} className="space-y-4">
      <GradientCard tone="sunshine" hover={false} className="space-y-3">
        <h2 className="text-xl">My gift preferences</h2>
        <Privacy>The organizer can review these for event management. The person who drew you sees them only if sharing is on below, and never learns who else can. Nobody else sees them.</Privacy>
        {field('categories', 'Favourite categories', 200)}
        {field('hobbies', 'Hobbies and interests', 300)}
        {field('colours', 'Preferred colours', 100)}
        {field('preferences', 'Gift preferences', 500)}
        {field('specialRequests', 'Special requests', 500)}
        {field('importantInfo', 'Important to know (allergies, sizes…)', 500)}
        <label className="block"><span className="text-sm font-bold">Product link (optional)</span><input className="field mt-1" type="url" placeholder="https://…" maxLength={500} value={f.productLink} onChange={set('productLink')} /></label>
        <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={f.shareWithGiver} onChange={(e) => setF((x) => ({ ...x, shareWithGiver: e.target.checked }))} /> Let the person who drew me see these</label>
        <FestiveButton type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save preferences'}</FestiveButton>
        <Status ok={ok} err={err} />
      </GradientCard>
    </form>
  )
}

// ---------- My personal notes ----------
interface Note { id: string; body: string; shared: boolean; sharedAt: string | null; updatedAt: string }

export function GroupNotes() {
  const groupId = useGroupId()
  const { data, loading, error } = useApi<{ notes: Note[] }>(`/groups/${groupId}/personal-notes`)
  const [text, setText] = useState('')
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null)
  const [ok, setOk] = useState(''), [err, setErr] = useState('')
  const run = async (fn: () => Promise<unknown>, done: string) => { setErr(''); setOk(''); try { await fn(); setOk(done); invalidateAll() } catch (e) { setErr(msg(e)) } }
  if (loading) return <LoadingAnimation />
  if (error || !data) return <p role="alert" className="font-bold text-coral">{error?.message ?? 'Could not load your notes.'}</p>
  return (
    <div className="space-y-4">
      <GradientCard tone="sunshine" hover={false} className="space-y-3">
        <h2 className="text-xl">My personal notes</h2>
        <Privacy>Only you can see these notes. The organizer sees a note only if you press “Share a copy with the organizer”.</Privacy>
        <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) void run(async () => { await api(`/groups/${groupId}/personal-notes`, { method: 'POST', body: { body: text } }); setText('') }, 'Note saved privately.') }} className="space-y-2">
          <textarea className="field min-h-20" aria-label="New note" maxLength={2000} placeholder="Shopping reminders, ideas, anything for yourself…" value={text} onChange={(e) => setText(e.target.value)} />
          <FestiveButton type="submit">Add note</FestiveButton>
        </form>
        <Status ok={ok} err={err} />
      </GradientCard>
      {data.notes.length === 0 ? <EmptyState emoji="📝" title="No notes yet" text="Your private notes will appear here." /> : (
        <ul className="space-y-3">
          {data.notes.map((n) => (
            <li key={n.id} className="rounded-3xl bg-white p-4 shadow-soft">
              {editing?.id === n.id ? (
                <div className="space-y-2">
                  <textarea className="field min-h-20" aria-label="Edit note" maxLength={2000} value={editing.body} onChange={(e) => setEditing({ id: n.id, body: e.target.value })} />
                  <div className="flex gap-2"><FestiveButton onClick={() => run(async () => { await api(`/groups/${groupId}/personal-notes/${n.id}`, { method: 'PUT', body: { body: editing.body } }); setEditing(null) }, 'Note updated.')}>Save</FestiveButton><FestiveButton variant="ghost" onClick={() => setEditing(null)}>Cancel</FestiveButton></div>
                </div>
              ) : (
                <>
                  <p className="whitespace-pre-wrap">{n.body}</p>
                  <p className="mt-2 text-xs font-bold text-plum/60">{n.shared ? `📤 A copy was shared with the organizer on ${when(n.sharedAt)}` : '🔒 Private'} · edited {when(n.updatedAt)}</p>
                  <div className="mt-2 flex flex-wrap gap-3 text-sm font-bold">
                    <button type="button" className="underline" onClick={() => setEditing({ id: n.id, body: n.body })}>Edit</button>
                    <button type="button" className="underline" onClick={() => { if (confirm('Send a copy of this note to the organizer? They will be able to read it.')) void run(() => api(`/groups/${groupId}/personal-notes/${n.id}/share`, { method: 'POST' }), 'A copy was sent to the organizer.') }}>Share a copy with the organizer</button>
                    <button type="button" className="text-coral underline" onClick={() => { if (confirm('Delete this note? A copy you already shared stays with the organizer.')) void run(() => api(`/groups/${groupId}/personal-notes/${n.id}`, { method: 'DELETE' }), 'Note deleted.') }}>Delete</button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ---------- Messages to the organizer ----------
interface Msg { id: string; kind: string; body: string; status: 'pending' | 'resolved'; response: string | null; respondedAt: string | null; createdAt: string }
const KINDS: [string, string][] = [['question', 'Question'], ['feedback', 'Feedback'], ['participation', 'About my participation'], ['request', 'Request']]

export function GroupOrganizer() {
  const groupId = useGroupId()
  const { data, loading, error } = useApi<{ messages: Msg[] }>(`/groups/${groupId}/organizer-messages`)
  const [kind, setKind] = useState('question'), [body, setBody] = useState('')
  const [ok, setOk] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const send = async (ev: FormEvent) => {
    ev.preventDefault(); if (!body.trim()) return
    setBusy(true); setErr(''); setOk('')
    try { await api(`/groups/${groupId}/organizer-messages`, { method: 'POST', body: { kind, body } }); setBody(''); setOk('Sent to the organizer.'); invalidateAll() } catch (e) { setErr(msg(e)) } finally { setBusy(false) }
  }
  if (loading) return <LoadingAnimation />
  if (error || !data) return <p role="alert" className="font-bold text-coral">{error?.message ?? 'Could not load your messages.'}</p>
  return (
    <div className="space-y-4">
      <GradientCard tone="sunshine" hover={false} className="space-y-3">
        <h2 className="text-xl">Messages to the organizer</h2>
        <Privacy>Only you and the organizer can read these. This never reveals who you drew.</Privacy>
        <form onSubmit={send} className="space-y-2">
          <select className="field" aria-label="Type of message" value={kind} onChange={(e) => setKind(e.target.value)}>{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <textarea className="field min-h-24" aria-label="Your message" maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} />
          <FestiveButton type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send'}</FestiveButton>
        </form>
        <Status ok={ok} err={err} />
      </GradientCard>
      {data.messages.length === 0 ? <EmptyState emoji="💌" title="No messages yet" text="What you send, and the replies, appear here." /> : (
        <ul className="space-y-3">{data.messages.map((m) => (
          <li key={m.id} className="rounded-3xl bg-white p-4 shadow-soft">
            <p className="text-xs font-bold text-plum/60">{KINDS.find(([v]) => v === m.kind)?.[1] ?? m.kind} · {when(m.createdAt)} · {m.status === 'resolved' ? '✅ Resolved' : '⏳ Waiting for the organizer'}</p>
            <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
            {m.response && <p className="mt-2 rounded-2xl bg-mint/40 p-3 text-sm"><b>Organizer:</b> {m.response}</p>}
          </li>
        ))}</ul>
      )}
    </div>
  )
}

// ---------- The giver's view of their recipient's preferences ----------
type Recipient = { available: false } | ({ available: true } & Omit<Prefs, 'shareWithGiver' | 'saved'>)
export function RecipientPreferences({ groupId }: { groupId: string }) {
  const { data, loading, error } = useApi<Recipient>(`/groups/${groupId}/my-santa/preferences`)
  if (loading) return <LoadingAnimation />
  if (error) return <p role="alert" className="font-bold text-coral">{error.message}</p>
  if (!data?.available) return <p className="rounded-2xl bg-white p-4 font-semibold text-plum/70">They have not shared gift preferences with you yet.</p>
  const rows: [string, string | null][] = [['Favourite categories', data.categories], ['Hobbies and interests', data.hobbies], ['Preferred colours', data.colours], ['Gift preferences', data.preferences], ['Special requests', data.specialRequests], ['Important to know', data.importantInfo]]
  return (
    <GradientCard tone="sunshine" hover={false} className="space-y-2">
      <h3 className="text-xl">Their gift preferences</h3>
      <dl className="space-y-2">{rows.filter(([, v]) => v).map(([l, v]) => <div key={l}><dt className="text-sm font-bold text-plum/60">{l}</dt><dd className="whitespace-pre-wrap">{v}</dd></div>)}</dl>
      {data.productLink && <a className="font-bold text-lavender underline" href={data.productLink} target="_blank" rel="noopener noreferrer nofollow">Product link</a>}
    </GradientCard>
  )
}
