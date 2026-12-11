import { Link } from 'react-router-dom'
import { CalendarDays, Users, Wallet } from 'lucide-react'
import type { GroupSummary } from '@/types'
import { GradientCard } from '@/components/christmas/GradientCard'
import { CountdownTimer } from '@/components/christmas/CountdownTimer'
import { STATUS_META } from '@/constants/groups'
import { formatDate, money } from '@/lib/format'

const TONES = ['pink', 'mint', 'lavender', 'sunshine', 'ice'] as const
const ART = ['🎄', '⛄', '🦌', '🍪', '🧝']

export function GroupCard({ group, index = 0 }: { group: GroupSummary; index?: number }) {
  const meta = STATUS_META[group.status]
  return (
    <GradientCard tone={TONES[index % TONES.length]}>
      <div className="flex items-start justify-between gap-3">
        <span className="text-5xl" aria-hidden="true">{ART[index % ART.length]}</span>
        <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${meta.color}`}>{meta.label}</span>
      </div>
      <h3 className="mt-3 text-2xl">{group.name}</h3>
      <ul className="mt-3 space-y-1 font-semibold text-plum/80">
        <li className="flex items-center gap-2"><Users size={18} /> {group.participantCount} participants</li>
        <li className="flex items-center gap-2"><CalendarDays size={18} /> {formatDate(group.exchangeDate)}</li>
        <li className="flex items-center gap-2"><Wallet size={18} /> {money(group.minBudget, group.currency)} – {money(group.maxBudget, group.currency)}</li>
      </ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <CountdownTimer date={group.exchangeDate} />
        <Link to={`/groups/${group.id}`} className="inline-flex min-h-11 items-center rounded-full bg-plum px-5 font-display font-semibold text-white">Open event</Link>
      </div>
    </GradientCard>
  )
}
