import { useState } from 'react'
import { api } from '@/services/api'
import { invalidateAll, useApi } from '@/hooks/useApi'
import type { GiverWishItem } from '@/types/gifts'
import { FestiveButton } from '@/components/christmas/FestiveButton'
import { LoadingAnimation } from '@/components/christmas/LoadingAnimation'
import { money } from '@/lib/format'
import { Link } from 'react-router-dom'
import type { ShopGift } from '@/types/shop'

/** The giver's view of their receiver's list. "Reserved" is visible only to the giver. */
export function TheirWishlist({ groupId, currency, title = 'Their wishlist', recipientName, emptyText = 'They have not added anything yet. Try the Gift Genie for ideas.' }: { groupId: string; currency: string; title?: string; recipientName?: string; emptyText?: string }) {
  const { data, loading, error } = useApi<{ items: GiverWishItem[]; shopGifts: ShopGift[]; shopShared: boolean }>(`/groups/${groupId}/my-santa/wishlist`)
  const [err, setErr] = useState('')
  const toggle = async (i: GiverWishItem) => {
    try { await api(`/groups/${groupId}/my-santa/wishlist/${i.id}/reserve`, { method: 'PUT', body: { reserved: !i.reserved } }); setErr(''); invalidateAll() }
    catch (e) { setErr(e instanceof Error ? e.message : 'Could not update.') }
  }
  if (loading) return <LoadingAnimation />
  return (
    <section className="space-y-3" aria-labelledby="their-wishlist">
      <h2 id="their-wishlist" className="text-2xl">{title}</h2>
      {recipientName && <p className="font-display text-xl font-bold text-lavender">{recipientName}</p>}
      {error && <p role="alert" className="font-bold text-coral">{error.message}</p>}
      {err && <p role="alert" className="font-bold text-coral">{err}</p>}
      {data?.items.length === 0 && <p className="font-semibold text-plum/70">{emptyText}</p>}
      <p className="text-sm font-bold"><Link to={`/gift-shop?group=${groupId}&event=1`} className="text-lavender underline">Browse the Gift Shop within the event budget →</Link></p>
      <ul className="grid gap-3 md:grid-cols-2">
        {data?.items.map((i) => (
          <li key={i.id} className="rounded-3xl bg-white p-4 shadow-soft">
            <p className="break-words font-display text-lg">{i.title}</p>
            <p className="text-xs font-extrabold text-lavender">{i.priority === 'high' ? 'Top pick' : i.priority === 'low' ? 'Nice to have' : 'Would love'}{i.estimatedPrice != null && ` · about ${money(i.estimatedPrice, currency)}`}</p>
            {i.description && <p className="mt-1 break-words text-sm font-semibold text-plum/75">{i.description}</p>}
            {i.url && <a href={i.url} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 inline-block break-all text-sm font-bold text-lavender underline">Open link</a>}
            <div className="mt-2"><FestiveButton variant={i.reserved ? 'mint' : 'ghost'} onClick={() => toggle(i)}>{i.reserved ? 'Reserved by you ✓' : 'Reserve this'}</FestiveButton></div>
          </li>
        ))}
      </ul>
      {data?.shopShared && data.shopGifts.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xl">Gifts they saved in the shop</h3>
          <ul className="grid gap-3 sm:grid-cols-2">
            {data.shopGifts.map((g) => (
              <li key={g.id} className="flex gap-3 rounded-3xl bg-white p-3 shadow-soft">
                <img src={g.imageUrl} alt="" className="h-20 w-24 shrink-0 rounded-2xl object-cover" />
                <div className="min-w-0"><p className="truncate font-display text-lg">{g.name}</p><p className="text-sm font-bold text-coral">≈ {money(g.price, 'INR')}</p></div>
              </li>
            ))}
          </ul>
        </div>
      )}
      {data && !data.shopShared && <p className="text-sm font-semibold text-plum/60">They have not shared their shop wishlist.</p>}
    </section>
  )
}
