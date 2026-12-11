import { Link } from 'react-router-dom'
import { CheckCircle2, Circle } from 'lucide-react'

export function MissionCard({ title, hint, to, done }: { title: string; hint: string; to: string; done: boolean }) {
  return (
    <Link to={to} className={`flex items-center gap-3 rounded-3xl p-4 shadow-soft transition-transform hover:-translate-y-1 ${done ? 'bg-mint/40' : 'bg-white'}`}>
      {done ? <CheckCircle2 className="shrink-0 text-mint" /> : <Circle className="shrink-0 text-lavender" />}
      <span>
        <span className="block font-display text-lg font-semibold">{title}</span>
        <span className="block text-sm font-semibold text-plum/65">{hint}</span>
      </span>
    </Link>
  )
}
