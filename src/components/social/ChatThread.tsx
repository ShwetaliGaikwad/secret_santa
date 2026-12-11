import { useEffect, useRef, useState } from 'react'
import { api } from '@/services/api'
import { invalidateAll, useApi } from '@/hooks/useApi'
import type { ChatMessage, Thread } from '@/types/social'
import { FestiveButton } from '@/components/christmas/FestiveButton'

const REACTIONS = ['❤️', '😂', '🎉', '👍', '🥰']

interface Props { groupId: string; thread: Thread; title: string; hint: string; emptyText: string }

export function ChatThread({ groupId, thread, title, hint, emptyText }: Props) {
  const { data, error } = useApi<{ messages: ChatMessage[] }>(`/groups/${groupId}/messages/${thread}`)
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  const count = data?.messages.length ?? 0
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'nearest' }) }, [count])

  const send = async () => {
    setBusy(true); setErr('')
    try { await api(`/groups/${groupId}/messages`, { method: 'POST', body: { thread, body: text } }); setText(''); invalidateAll() }
    catch (e) { setErr(e instanceof Error ? e.message : 'Could not send.') } finally { setBusy(false) }
  }
  const react = async (m: ChatMessage, r: string) => {
    try { await api(`/groups/${groupId}/messages/${thread}/${m.id}/reaction`, { method: 'PUT', body: { reaction: m.reaction === r ? null : r } }); invalidateAll() }
    catch (e) { setErr(e instanceof Error ? e.message : 'Could not react.') }
  }

  return (
    <section className="space-y-3 rounded-[2rem] bg-white/80 p-5 shadow-soft" aria-labelledby={`t-${thread}`}>
      <div><h2 id={`t-${thread}`} className="text-xl">{title}</h2><p className="text-sm font-semibold text-plum/65">{hint}</p></div>
      {error && <p role="alert" className="font-bold text-coral">{error.message}</p>}
      <div className="max-h-80 space-y-2 overflow-y-auto" role="log" aria-live="polite" aria-label={title}>
        {count === 0 && <p className="py-6 text-center font-semibold text-plum/60">{emptyText}</p>}
        {data?.messages.map((m) => (
          <div key={m.id} className={`flex ${m.mine ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-3xl px-4 py-2 ${m.mine ? 'bg-bubblegum text-white' : 'bg-ice/50'}`}>
              <p className="whitespace-pre-wrap break-words font-semibold">{m.body}</p>
              <div className="mt-1 flex flex-wrap items-center gap-1 text-xs">
                <time dateTime={m.createdAt} className="opacity-70">{new Date(m.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</time>
                {m.mine ? m.reaction && <span aria-label={`Reaction ${m.reaction}`}>{m.reaction}</span>
                  : REACTIONS.map((r) => <button key={r} type="button" aria-pressed={m.reaction === r} aria-label={`React ${r}`} onClick={() => react(m, r)} className={`rounded-full px-1 ${m.reaction === r ? 'bg-white shadow' : 'opacity-60 hover:opacity-100'}`}>{r}</button>)}
              </div>
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      <div className="flex gap-2">
        <textarea className="field min-h-12 flex-1" aria-label={`Message for ${title}`} rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a message…" />
        <FestiveButton variant="sunshine" disabled={!text.trim() || busy} onClick={send}>Send</FestiveButton>
      </div>
      {err && <p role="alert" className="font-bold text-coral">{err}</p>}
    </section>
  )
}
