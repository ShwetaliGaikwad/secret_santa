import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import type { ShopGift, ShopMeta } from '@/types/shop'
import { money } from '@/lib/format'
import { HeartButton, onImgError } from './GiftCard'

export function GiftDetailDialog({ gift, meta, onClose, onToggle, busy }: { gift: ShopGift; meta: ShopMeta | null; onClose: () => void; onToggle: (g: ShopGift) => void; busy: boolean }) {
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    close.current?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab') { // keep focus inside the dialog
        const f = document.querySelectorAll<HTMLElement>('[data-gift-dialog] button, [data-gift-dialog] a[href]')
        if (!f.length) return
        const first = f[0], last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', key)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; prev?.focus() }
  }, [onClose])
  const cat = meta?.categories.find((c) => c.key === gift.category)?.label ?? gift.category
  const budget = meta?.budgets.find((b) => b.key === gift.budget)?.label
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-[#1B0E2E]/70 p-3 backdrop-blur-sm" onClick={onClose}>
      <div data-gift-dialog role="dialog" aria-modal="true" aria-labelledby="gift-dialog-title" onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-candy">
        <div className="relative aspect-[4/3] bg-plum/10">
          <img src={gift.imageUrl} alt={`${gift.name} (illustration)`} onError={onImgError(gift.category)} className="h-full w-full object-cover" />
          <button ref={close} type="button" onClick={onClose} aria-label="Close details" className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full bg-white shadow-soft"><X size={20} /></button>
        </div>
        <div className="space-y-3 p-5">
          <div className="flex flex-wrap gap-2 text-xs font-extrabold">
            <span className="rounded-full bg-plum px-3 py-1 text-white">{cat}</span>
            {budget && <span className="rounded-full bg-sunshine px-3 py-1">{budget}</span>}
            {gift.interests.map((i) => <span key={i} className="rounded-full bg-lavender/25 px-3 py-1 capitalize">{i}</span>)}
          </div>
          <h2 id="gift-dialog-title" className="text-3xl">{gift.name}</h2>
          <p className="font-semibold text-plum/80">{gift.description}</p>
          <p className="font-display text-3xl font-bold text-coral">≈ {money(gift.price, 'INR')}</p>
          <p className="rounded-2xl bg-sunshine/25 p-3 text-sm font-bold">{gift.priceVerified ? 'Merchant price checked.' : 'Estimated price, not a verified store price. Real prices vary by shop and brand.'} The picture is an illustration of the idea, not a photo of a specific product.</p>
          <div className="flex flex-wrap items-center gap-3">
            <HeartButton on={gift.favourite} busy={busy} onToggle={() => onToggle(gift)} name={gift.name} className="border-2 border-plum/10" />
            <span className="text-sm font-bold">{gift.favourite ? 'Saved to your wishlist' : 'Save to your wishlist'}</span>
            {gift.productUrl && <a href={gift.productUrl} target="_blank" rel="noopener noreferrer nofollow" className="ml-auto rounded-full bg-bubblegum px-5 py-2 font-bold text-white">Open store link</a>}
          </div>
        </div>
      </div>
    </div>
  )
}
