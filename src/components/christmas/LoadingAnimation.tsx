export function LoadingAnimation({ label = 'Wrapping gifts…' }: { label?: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-16">
      <span className="animate-float text-6xl" aria-hidden="true">🎁</span>
      <p className="font-display text-lg font-semibold">{label}</p>
    </div>
  )
}
