export function ProgressBadge({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = Math.min(100, Math.round((value / max) * 100))
  return (
    <div>
      <div className="flex justify-between text-sm font-bold"><span>{label}</span><span>{value}/{max}</span></div>
      <div role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label} className="mt-1 h-3 overflow-hidden rounded-full bg-white">
        <div className="h-full rounded-full bg-gradient-to-r from-bubblegum to-sunshine transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
