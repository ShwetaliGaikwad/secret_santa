import { useState } from 'react'
import type { GroupDetail } from '@/types'
import { api } from '@/services/api'
import { invalidateAll } from '@/hooks/useApi'
import { FestiveButton } from '@/components/christmas/FestiveButton'
import { GradientCard } from '@/components/christmas/GradientCard'
import { ProgressBadge } from '@/components/christmas/ProgressBadge'
import { MIN_PARTICIPANTS } from '@/constants/groups'

export function DrawPanel({ group }: { group: GroupDetail }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const drawn = group.status === 'draw_completed' || group.status === 'completed'
  const organizer = group.role === 'organizer'
  const ready = group.status === 'open' && group.participantCount >= MIN_PARTICIPANTS
  const pending = group.members.filter((m) => m.status === 'invited').length

  const [note, setNote] = useState('')
  const act = async (path: string, ok: (r: { notified?: number; notReachable?: number }) => string, confirmMsg?: string) => {
    if (confirmMsg && !confirm(confirmMsg)) return
    setBusy(true); setErr(''); setNote('')
    try { const r = await api<{ notified?: number; notReachable?: number } | undefined>(`/groups/${group.id}/${path}`, { method: 'POST' }); setNote(ok(r ?? {})); invalidateAll() }
    catch (e) { setErr(e instanceof Error ? e.message : 'That did not work.') } finally { setBusy(false) }
  }
  const remind = () => act('remind', (r) => `Reminder sent to ${r.notified ?? 0} people in the app${r.notReachable ? `. ${r.notReachable} have not joined yet and cannot be reached from here` : ''}.`)

  const start = async () => {
    const msg = `Run the draw for ${group.participantCount} people? Members and rules will be locked and the result can never be changed.`
    if (!confirm(msg)) return
    setBusy(true); setErr('')
    try { await api(`/groups/${group.id}/draw`, { method: 'POST' }); invalidateAll() }
    catch (e) { setErr(e instanceof Error ? e.message : 'The draw failed.') }
    finally { setBusy(false) }
  }

  return (
    <GradientCard tone="mint" hover={false} className="space-y-3">
      <h2 className="text-xl">{drawn ? 'The draw is done 🎉' : 'Draw status'}</h2>
      {drawn ? (
        <>
          <p className="font-semibold">Everyone has a match. Each person can only see their own.</p>
          <div className="flex flex-wrap gap-2">
            <FestiveButton variant="sunshine" to={`/groups/${group.id}/reveal`}>Reveal my match</FestiveButton>
            {organizer && group.status === 'draw_completed' && <>
              <FestiveButton variant="ghost" disabled={busy} onClick={remind}>Send reminder</FestiveButton>
              <FestiveButton variant="ghost" disabled={busy} onClick={() => act('complete', () => 'Exchange marked complete.', 'Mark the gift exchange as complete for everyone?')}>Mark exchange complete</FestiveButton>
            </>}
          </div>
        </>
      ) : (
        <>
          <ProgressBadge value={Math.min(group.participantCount, MIN_PARTICIPANTS)} max={MIN_PARTICIPANTS} label="Minimum participants" />
          {organizer ? (
            <>
              {pending > 0 && <p className="text-sm font-semibold">{pending} participant(s) have not joined yet. They are still included and can claim their invite after the draw.</p>}
              <FestiveButton variant="pink" onClick={start} disabled={!ready || busy}>{busy ? 'Drawing…' : 'Start the draw'}</FestiveButton>
              {group.members.some((m) => m.status !== 'invited') && group.participantCount > 1 && <FestiveButton variant="ghost" disabled={busy} onClick={remind}>Send reminder</FestiveButton>}
              {!ready && <p className="text-sm font-semibold">Add at least {MIN_PARTICIPANTS} participants to enable the draw.</p>}
            </>
          ) : <p className="font-semibold">The organizer will run the draw when everyone is in.</p>}
        </>
      )}
      {note && <p role="status" className="font-bold">{note}</p>}
      {err && <p role="alert" className="font-bold text-coral">{err}</p>}
    </GradientCard>
  )
}
