import { useRef, useState, type PointerEvent, type SyntheticEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Eye, Heart } from 'lucide-react'
import type { ShopGift, ShopMeta } from '@/types/shop'
import { money } from '@/lib/format'

/** Category artwork used if an image ever fails to load, so a card is never an empty box. */
export const onImgError = (category: string) => (e: SyntheticEvent<HTMLImageElement>) => {
  const fallback = `/gifts/_category-${category}.svg`
  if (!e.currentTarget.src.endsWith(fallback)) e.currentTarget.src = fallback
}

export function HeartButton({ on, busy, onToggle, name, className = '' }: { on: boolean; busy?: boolean; onToggle: () => void; name: string; className?: string }) {
  const [burst, setBurst] = useState(0)
  return (
    <button type="button" aria-pressed={on} aria-label={on ? `Remove ${name} from wishlist` : `Add ${name} to wishlist`} disabled={busy}
      onClick={() => { if (!on) setBurst((n) => n + 1); onToggle() }}
      className={`${className.includes('absolute') ? '' : 'relative'} grid h-11 w-11 place-items-center rounded-full bg-white/95 shadow-soft transition hover:scale-110 focus-visible:outline-2 disabled:opacity-60 ${className}`}>
      <motion.span key={on ? 'on' : 'off'} initial={{ scale: on ? 0.4 : 1 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 12 }}>
        <Heart size={22} className={on ? 'fill-coral text-coral' : 'text-plum'} />
      </motion.span>
      <AnimatePresence>
        {burst > 0 && on && [0, 1, 2, 3, 4, 5].map((i) => (
          <motion.span key={`${burst}-${i}`} aria-hidden="true" className="pointer-events-none absolute text-sm" initial={{ opacity: 1, x: 0, y: 0, scale: 0.6 }}
            animate={{ opacity: 0, x: Math.cos((i / 6) * Math.PI * 2) * 30, y: Math.sin((i / 6) * Math.PI * 2) * 30 - 6, scale: 1.1 }} exit={{ opacity: 0 }} transition={{ duration: 0.7 }}>
            {['❤️', '✨', '🎁'][i % 3]}
          </motion.span>
        ))}
      </AnimatePresence>
    </button>
  )
}

export function GiftCard({ gift, meta, onToggle, onOpen, busy }: { gift: ShopGift; meta: ShopMeta | null; onToggle: (g: ShopGift) => void; onOpen: (g: ShopGift) => void; busy: boolean }) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLElement>(null)
  const [tilt, setTilt] = useState({ x: 0, y: 0 })
  const label = meta?.categories.find((c) => c.key === gift.category)?.label ?? gift.category
  const budget = meta?.budgets.find((b) => b.key === gift.budget)?.label
  const move = (e: PointerEvent<HTMLElement>) => {
    if (reduce || e.pointerType !== 'mouse' || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    setTilt({ x: -((e.clientY - r.top) / r.height - 0.5) * 8, y: ((e.clientX - r.left) / r.width - 0.5) * 8 })
  }
  return (
    <motion.article ref={ref} layout={!reduce} initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
      onPointerMove={move} onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      style={{ transform: `perspective(900px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`, transition: 'transform .15s ease-out' }}
      className="group flex flex-col overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-plum/10 hover:shadow-candy">
      <div className="relative aspect-[4/3] overflow-hidden bg-plum/10">
        <img src={gift.imageUrl} alt={`${gift.name} (illustration)`} loading="lazy" width={400} height={300} onError={onImgError(gift.category)} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
        <span className="absolute left-3 top-3 rounded-full bg-plum/90 px-3 py-1 text-xs font-extrabold text-white">{label}</span>
        <HeartButton on={gift.favourite} busy={busy} onToggle={() => onToggle(gift)} name={gift.name} className="absolute right-3 top-3" />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="font-display text-xl leading-tight">{gift.name}</h3>
        <p className="line-clamp-2 text-sm font-semibold text-plum/75">{gift.description}</p>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div>
            <p className="font-display text-2xl font-bold text-coral">≈ {money(gift.price, 'INR')}</p>
            {budget && <p className="text-xs font-bold text-plum/60">{budget}</p>}
          </div>
          <button type="button" onClick={() => onOpen(gift)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-plum px-4 text-sm font-bold text-white transition hover:bg-plum/90 focus-visible:outline-2">
            <Eye size={16} /> View details
          </button>
        </div>
      </div>
    </motion.article>
  )
}
