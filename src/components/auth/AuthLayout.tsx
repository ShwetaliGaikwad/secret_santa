import type { ReactNode } from 'react'
import { ChristmasMascot } from '@/components/christmas/ChristmasMascot'
import { FloatingGifts } from '@/components/christmas/FloatingGifts'

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="relative min-h-[80vh] overflow-hidden px-4 py-12">
      <FloatingGifts />
      <div className="relative mx-auto max-w-md rounded-[2.5rem] border-2 border-white bg-white/85 p-8 shadow-soft backdrop-blur">
        <div className="-mt-20 mb-2 flex justify-center"><ChristmasMascot size={110} /></div>
        <h1 className="text-center text-3xl">{title}</h1>
        <p className="mb-6 mt-1 text-center font-semibold text-plum/70">{subtitle}</p>
        {children}
      </div>
    </div>
  )
}

export function Field({ label, error, ...props }: { label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = props.id ?? props.name
  return (
    <label htmlFor={id} className="block">
      <span className="mb-1 block text-sm font-bold">{label}</span>
      <input id={id} className="field" aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} {...props} />
      {error && <span id={`${id}-err`} role="alert" className="mt-1 block text-sm font-bold text-coral">{error}</span>}
    </label>
  )
}

export function BackendPending() {
  return (
    <p role="status" className="mt-4 rounded-2xl bg-sunshine/30 p-3 text-sm font-bold">
      Your details look good, but the account server is not connected yet (arrives in Milestone 3). Nothing was saved.
    </p>
  )
}
