import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { api } from '@/services/api'
import { invalidateAll, useApi } from '@/hooks/useApi'
import type { Priority, WishItem } from '@/types/gifts'
import { FestiveButton } from '@/components/christmas/FestiveButton'
import { GradientCard } from '@/components/christmas/GradientCard'
import { EmptyState } from '@/components/christmas/EmptyState'
import { LoadingAnimation } from '@/components/christmas/LoadingAnimation'
import { money } from '@/lib/format'

const empty = { title: '', description: '', url: '', price: '', priority: 'medium' as Priority }
const PRIORITY_LABEL: Record<Priority, string> = { low: 'Nice to have', medium: 'Would love', high: 'Top pick' }

export function WishlistEditor({ groupId, currency }: { groupId: string; currency: string }) {
  const { data, loading, error } = useApi<{ items: WishItem[] }>(`/groups/${groupId}/wishlist`)
  const [form, setForm] = useState(empty)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const add = async () => {
    setBusy(true); setErr('')
    try {
      await api(`/groups/${groupId}/wishlist/items`, { method: 'POST', body: { title: form.title, description: form.description, url: form.url, estimatedPrice: form.price ? Number(form.price) : null, priority: form.priority } })
      setForm(empty); invalidateAll()
    } catch (e) { setErr(e instanceof Error ? e.message : 'Could not add the item.') } finally { setBusy(false) }
  }
  const remove = async (id: string) => {
    try { await api(`/groups/${groupId}/wishlist/items/${id}`, { method: 'DELETE' }); invalidateAll() } catch (e) { setErr(e instanceof Error ? e.message : 'Could not remove it.') }
  }

  if (loading) return <LoadingAnimation />
  return (
    <div className="space-y-6">
      <GradientCard tone="sunshine" hover={false} className="space-y-3">
        <h2 className="text-xl">Add a wish</h2>
        <p className="text-sm font-semibold text-plum/70">Only the person who drew you can see this list. They will not see who else can.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <input className="field" aria-label="Gift idea" placeholder="Gift idea" maxLength={100} value={form.title} onChange={set('title')} />
          <input className="field" aria-label={`Estimated price (${currency})`} placeholder={`Estimated price (${currency})`} inputMode="numeric" value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value.replace(/\D/g, '') }))} />
          <input className="field sm:col-span-2" aria-label="Link (optional)" placeholder="Link (optional, https://…)" value={form.url} onChange={set('url')} />
          <input className="field sm:col-span-2" aria-label="Notes" placeholder="Size, colour, anything helpful" maxLength={300} value={form.description} onChange={set('description')} />
          <select className="field" aria-label="Priority" value={form.priority} onChange={set('priority')}>
            {(Object.keys(PRIORITY_LABEL) as Priority[]).map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
          </select>
          <FestiveButton variant="pink" disabled={!form.title.trim() || busy} onClick={add}>{busy ? 'Adding…' : 'Add to wishlist'}</FestiveButton>
        </div>
        {err && <p role="alert" className="font-bold text-coral">{err}</p>}
      </GradientCard>
      {error && <p role="alert" className="font-bold text-coral">{error.message}</p>}
      {data?.items.length === 0 && <EmptyState emoji="📝" title="Your wishlist is empty" text="Add a few ideas so your Secret Santa knows what you like." />}
      <ul className="grid gap-3 md:grid-cols-2">
        {data?.items.map((i) => (
          <li key={i.id} className="rounded-3xl bg-white p-4 shadow-soft">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="break-words font-display text-lg">{i.title}</p>
                <p className="text-xs font-extrabold text-lavender">{PRIORITY_LABEL[i.priority]}{i.estimatedPrice != null && ` · about ${money(i.estimatedPrice, currency)}`}</p>
              </div>
              <button type="button" aria-label={`Remove ${i.title}`} onClick={() => remove(i.id)} className="rounded-full p-2 text-coral hover:bg-coral/10"><Trash2 size={18} /></button>
            </div>
            {i.description && <p className="mt-1 break-words text-sm font-semibold text-plum/75">{i.description}</p>}
            {i.url && <a href={i.url} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 inline-block break-all text-sm font-bold text-lavender underline">Open link</a>}
          </li>
        ))}
      </ul>
    </div>
  )
}
