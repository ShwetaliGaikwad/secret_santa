import type { ReactNode } from 'react'
export function EmptyState({ emoji = '🎄', title, text, action }: { emoji?: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[2rem] border-2 border-dashed border-lavender/40 bg-white/60 p-10 text-center">
      <span className="text-6xl" aria-hidden="true">{emoji}</span>
      <h3 className="text-2xl">{title}</h3>
      {text && <p className="max-w-md font-semibold text-plum/70">{text}</p>}
      {action}
    </div>
  )
}
