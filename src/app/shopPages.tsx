import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Search, RotateCcw, Trash2 } from 'lucide-react'
import { api } from '@/services/api'
import { invalidateAll, useApi } from '@/hooks/useApi'
import type { Favourites, ShopGift, ShopMeta } from '@/types/shop'
import type { GroupDetail } from '@/types'
import { EmptyState } from '@/components/christmas/EmptyState'
import { LoadingAnimation } from '@/components/christmas/LoadingAnimation'
import { GiftCard, onImgError } from '@/components/shop/GiftCard'
import { GiftDetailDialog } from '@/components/shop/GiftDetailDialog'
import { money } from '@/lib/format'

const chip = (on: boolean) => `min-h-11 rounded-full px-4 py-2 text-sm font-bold transition ${on ? 'bg-plum text-white shadow-soft' : 'bg-white text-plum ring-1 ring-plum/15 hover:bg-lavender/15'}`

export function GiftShopPage() {
  const [sp, setSp] = useSearchParams()
  const [tab, setTab] = useState<'browse' | 'saved'>('browse')
  const [open, setOpen] = useState<ShopGift | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [toast, setToast] = useState('')
  const [err, setErr] = useState('')

  const q = sp.get('q') ?? ''
  const category = sp.get('category') ?? 'all'
  const budget = sp.get('budget') ?? 'all'
  const sort = sp.get('sort') ?? 'featured'
  const interests = useMemo(() => (sp.get('interests') ?? '').split(',').filter(Boolean), [sp])
  const groupId = sp.get('group')
  const useEventBudget = sp.get('event') === '1'
  const set = useCallback((patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp)
    for (const [k, v] of Object.entries(patch)) { if (!v || v === 'all' || (k === 'sort' && v === 'featured')) next.delete(k); else next.set(k, v) }
    setSp(next, { replace: true })
  }, [sp, setSp])

  const { data: meta } = useApi<ShopMeta>('/shop/meta')
  const { data: group } = useApi<GroupDetail>(groupId ? `/groups/${groupId}` : null)
  const eventBudget = group && group.currency === 'INR' && group.maxBudget > 0 ? { min: group.minBudget, max: group.maxBudget } : null

  const query = new URLSearchParams()
  if (q.trim()) query.set('q', q.trim())
  if (category !== 'all') query.set('category', category)
  if (budget !== 'all') query.set('budget', budget)
  if (interests.length) query.set('interests', interests.join(','))
  if (sort !== 'featured') query.set('sort', sort)
  if (useEventBudget && eventBudget) { query.set('minPrice', String(eventBudget.min)); query.set('maxPrice', String(eventBudget.max)) }
  const { data, loading, error } = useApi<{ items: ShopGift[]; count: number }>(`/shop/gifts?${query}`)
  const favs = useApi<Favourites>('/shop/favourites')

  const filtered = !!(q || category !== 'all' || budget !== 'all' || interests.length || sort !== 'featured' || useEventBudget)
  const reset = () => setSp(groupId ? { group: groupId } : {}, { replace: true })

  const toggle = async (g: ShopGift) => {
    setBusyId(g.id); setErr('')
    try {
      await api(`/shop/favourites/${g.id}`, { method: g.favourite ? 'DELETE' : 'PUT' })
      setToast(g.favourite ? `Removed “${g.name}” from your wishlist` : `Added “${g.name}” to your wishlist ❤️`)
      setOpen((o) => (o && o.id === g.id ? { ...o, favourite: !g.favourite } : o))
      invalidateAll()
      window.setTimeout(() => setToast(''), 2500)
    } catch (e) { setErr(e instanceof Error ? e.message : 'Could not update your wishlist.') } finally { setBusyId(null) }
  }
  const savedCount = favs.data?.items.length ?? 0

  return (
    <div className="space-y-6">
      <header className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#B3125C] via-[#7B2CBF] to-[#1F3FA8] p-6 text-white shadow-candy sm:p-8">
        <p className="font-display text-sm font-bold uppercase tracking-widest text-sunshine">Santa&apos;s Gift Shop</p>
        <h1 className="text-4xl sm:text-5xl">Find the perfect present</h1>
        <p className="mt-1 max-w-2xl font-bold text-white/90">{meta ? `${data?.count ?? '…'} gift ideas` : 'Gift ideas'} for every budget. Prices are estimates to help you plan; pictures are illustrations of the idea.</p>
      </header>

      <div className="flex gap-2" role="tablist" aria-label="Gift shop views">
        <button role="tab" aria-selected={tab === 'browse'} className={chip(tab === 'browse')} onClick={() => setTab('browse')}>Browse gifts</button>
        <button role="tab" aria-selected={tab === 'saved'} className={chip(tab === 'saved')} onClick={() => setTab('saved')}>♥ My wishlist ({savedCount})</button>
      </div>

      <p aria-live="polite" className="sr-only">{toast}</p>
      <AnimatePresence>{toast && <motion.p initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="fixed left-1/2 top-20 z-[75] -translate-x-1/2 rounded-full bg-plum px-5 py-3 font-bold text-white shadow-candy">{toast}</motion.p>}</AnimatePresence>
      {err && <p role="alert" className="font-bold text-coral">{err}</p>}

      {tab === 'saved' ? (
        <SavedPanel favs={favs.data} loading={favs.loading} meta={meta} onRemove={toggle} onOpen={setOpen} />
      ) : (
        <>
          <section aria-labelledby="budget-h" className="rounded-3xl bg-white p-4 shadow-soft">
            <h2 id="budget-h" className="mb-3 text-2xl">Pick your budget</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              <button type="button" aria-pressed={budget === 'all'} onClick={() => set({ budget: null })} className={`${chip(budget === 'all')} !rounded-2xl`}>All budgets</button>
              {meta?.budgets.map((b) => (
                <button key={b.key} type="button" aria-pressed={budget === b.key} onClick={() => set({ budget: b.key })} className={`${chip(budget === b.key)} !rounded-2xl !font-display !text-base`}>{b.label}</button>
              ))}
            </div>
            {eventBudget && (
              <label className="mt-3 flex min-h-11 items-center gap-2 font-bold">
                <input type="checkbox" className="h-5 w-5 accent-bubblegum" checked={useEventBudget} onChange={(e) => set({ event: e.target.checked ? '1' : null })} />
                Only show gifts within my event budget ({money(eventBudget.min, 'INR')}–{money(eventBudget.max, 'INR')})
              </label>
            )}
          </section>

          <section aria-label="Filters" className="space-y-3 rounded-3xl bg-white p-4 shadow-soft">
            <div className="flex flex-wrap gap-3">
              <label className="relative min-w-56 flex-1">
                <span className="sr-only">Search gifts by name</span>
                <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-plum/60" />
                <input value={q} onChange={(e) => set({ q: e.target.value })} placeholder="Search gifts, e.g. mug or headphones" maxLength={60} className="min-h-12 w-full rounded-full border-2 border-plum/15 bg-white pl-11 pr-4 font-semibold outline-none focus:border-lavender" />
              </label>
              <label className="flex items-center gap-2 font-bold">Sort
                <select value={sort} onChange={(e) => set({ sort: e.target.value })} className="min-h-12 rounded-full border-2 border-plum/15 bg-white px-4 font-bold">
                  <option value="featured">Featured</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="name">Name A–Z</option>
                </select>
              </label>
              <button type="button" onClick={reset} disabled={!filtered} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-lavender/20 px-5 font-bold disabled:opacity-40"><RotateCcw size={16} /> Reset filters</button>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
              <button type="button" aria-pressed={category === 'all'} className={chip(category === 'all')} onClick={() => set({ category: null })}>View all</button>
              {meta?.categories.map((c) => <button key={c.key} type="button" aria-pressed={category === c.key} className={chip(category === c.key)} onClick={() => set({ category: c.key })}>{c.label}</button>)}
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Interests">
              {meta?.interests.map((i) => <button key={i} type="button" aria-pressed={interests.includes(i)} className={`${chip(interests.includes(i))} capitalize`} onClick={() => set({ interests: (interests.includes(i) ? interests.filter((x) => x !== i) : [...interests, i]).join(',') || null })}>{i}</button>)}
            </div>
          </section>

          {loading && !data && <LoadingAnimation />}
          {error && <p role="alert" className="font-bold text-coral">{error.message}</p>}
          {data && (
            <>
              <p className="font-bold" aria-live="polite">{data.count} {data.count === 1 ? 'gift' : 'gifts'} found</p>
              {data.items.length === 0 ? (
                <EmptyState emoji="🔎" title="No gifts match" text="Try a wider budget or fewer interests." action={<button type="button" onClick={reset} className="rounded-full bg-bubblegum px-6 py-3 font-bold text-white">Reset filters</button>} />
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {data.items.map((g) => <GiftCard key={g.id} gift={g} meta={meta} busy={busyId === g.id} onToggle={toggle} onOpen={setOpen} />)}
                </div>
              )}
            </>
          )}
        </>
      )}
      {open && <GiftDetailDialog gift={open} meta={meta} busy={busyId === open.id} onClose={() => setOpen(null)} onToggle={toggle} />}
    </div>
  )
}

function SavedPanel({ favs, loading, meta, onRemove, onOpen }: { favs: Favourites | null; loading: boolean; meta: ShopMeta | null; onRemove: (g: ShopGift) => void; onOpen: (g: ShopGift) => void }) {
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  if (loading && !favs) return <LoadingAnimation />
  const setShare = async (share: boolean) => {
    setBusy(true); setErr('')
    try { await api('/shop/share', { method: 'PUT', body: { share } }); invalidateAll() } catch (e) { setErr(e instanceof Error ? e.message : 'Could not change sharing.') } finally { setBusy(false) }
  }
  if (!favs?.items.length) return <EmptyState emoji="💝" title="Your wishlist is empty" text="Tap the heart on any gift to save it here." />
  return (
    <section className="space-y-4" aria-label="My wishlist">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white p-4 shadow-soft">
        <p className="font-display text-2xl">{favs.items.length} saved · est. total <span className="text-coral">{money(favs.total, 'INR')}</span></p>
        <label className="flex min-h-11 items-center gap-2 font-bold">
          <input type="checkbox" disabled={busy} className="h-5 w-5 accent-bubblegum" checked={favs.share} onChange={(e) => setShare(e.target.checked)} />
          Share this wishlist with my Secret Santa
        </label>
        <p className="basis-full text-sm font-semibold text-plum/70">{favs.share ? 'Only the person assigned to give you a gift can see these, and they will not be able to tell you who they are.' : 'Private. Nobody else can see your saved gifts.'}</p>
        {err && <p role="alert" className="basis-full font-bold text-coral">{err}</p>}
      </div>
      <ul className="grid gap-3 md:grid-cols-2">
        {favs.items.map((g) => (
          <li key={g.id} className="flex gap-3 rounded-3xl bg-white p-3 shadow-soft">
            <button type="button" onClick={() => onOpen(g)} className="h-24 w-32 shrink-0 overflow-hidden rounded-2xl" aria-label={`View details for ${g.name}`}><img src={g.imageUrl} alt="" onError={onImgError(g.category)} className="h-full w-full object-cover" /></button>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-lg">{g.name}</p>
              <p className="font-bold text-coral">≈ {money(g.price, 'INR')}</p>
              <p className="text-xs font-bold text-plum/60">{meta?.budgets.find((b) => b.key === g.budget)?.label} · {meta?.categories.find((c) => c.key === g.category)?.label}</p>
            </div>
            <button type="button" onClick={() => onRemove(g)} aria-label={`Remove ${g.name} from wishlist`} className="grid h-11 w-11 shrink-0 place-items-center self-center rounded-full bg-coral/10 text-coral"><Trash2 size={18} /></button>
          </li>
        ))}
      </ul>
    </section>
  )
}
