import { daysUntil } from '@/lib/format'
export function CountdownTimer({ date }: { date: string }) {
  const d = daysUntil(date)
  const text = d > 1 ? `${d} days to go` : d === 1 ? 'Tomorrow!' : d === 0 ? 'Today! 🎉' : `${Math.abs(d)} days ago`
  return <span className={`rounded-full px-3 py-1 text-sm font-bold ${d >= 0 ? 'bg-bubblegum/20 text-bubblegum' : 'bg-plum/10 text-plum/60'}`}>⏰ {text}</span>
}
