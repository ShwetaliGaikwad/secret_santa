import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '@/services/api'
import { useApi } from '@/hooks/useApi'
import type { GenieResponse } from '@/types/gifts'
import type { GroupDetail, GroupSummary } from '@/types'
import { FestiveButton } from '@/components/christmas/FestiveButton'
import { GradientCard } from '@/components/christmas/GradientCard'
import { EmptyState } from '@/components/christmas/EmptyState'
import { LoadingAnimation } from '@/components/christmas/LoadingAnimation'
import { INTERESTS } from '@/constants/site'
import { CURRENCIES } from '@/constants/groups'
import { money } from '@/lib/format'

const STYLES = ['cosy', 'practical', 'fun', 'classic', 'creative', 'foodie', 'personal', 'experience']
const AI_NOTE: Record<string, string> = {
  not_needed: 'The catalogue had plenty of strong matches, so AI was not needed.',
  unavailable: 'AI suggestions are not set up on this server. Showing catalogue ideas only.',
  failed: 'AI suggestions could not be fetched right now. Showing catalogue ideas only.',
}

const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className={`rounded-full px-4 py-2 text-sm font-bold ${on ? 'bg-plum text-white' : 'bg-white text-plum'}`}>{children}</button>
)
const toggle = (xs: string[], x: string) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x])

export function WishlistHubPage() {
  const { data, loading } = useApi<{ groups: GroupSummary[] }>('/groups')
  if (loading) return <LoadingAnimation />
  if (!data?.groups.length) return <EmptyState emoji="📝" title="No groups yet" text="Wishlists live inside a group. Join or create one first." action={<FestiveButton to="/groups/new">Create a group</FestiveButton>} />
  return (
    <div className="space-y-4">
      <h1 className="text-3xl sm:text-4xl">Wishlists</h1>
      <ul className="grid gap-3 md:grid-cols-2">
        {data.groups.map((g) => (
          <li key={g.id} className="flex items-center justify-between gap-3 rounded-3xl bg-white p-4 shadow-soft">
            <span className="font-display text-lg">{g.name}</span>
            <FestiveButton variant="sunshine" to={`/groups/${g.id}/wishlist`}>Open</FestiveButton>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function GiftGeniePage() {
  const [params] = useSearchParams()
  const groupId = params.get('group')
  const { data: group } = useApi<GroupDetail>(groupId ? `/groups/${groupId}` : null)
  const [interests, setInterests] = useState<string[]>([])
  const [styles, setStyles] = useState<string[]>([])
  const [colors, setColors] = useState('')
  const [dislikes, setDislikes] = useState('')
  const [min, setMin] = useState<string | null>(null)
  const [max, setMax] = useState<string | null>(null)
  const [currency, setCurrency] = useState<string | null>(null)
  const [useAi, setUseAi] = useState(false)
  const [res, setRes] = useState<GenieResponse | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  // Defaults come from the group budget until the user types something.
  const vMin = min ?? String(group?.minBudget ?? 500)
  const vMax = max ?? String(group?.maxBudget ?? 2000)
  const vCur = currency ?? group?.currency ?? 'INR'
  const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)

  const go = async () => {
    setBusy(true); setErr('')
    try {
      setRes(await api<GenieResponse>('/gift-genie/recommend', { method: 'POST', body: { interests: interests.map((i) => i.toLowerCase()), styles, colors: list(colors), dislikes: list(dislikes), budgetMin: Number(vMin) || 0, budgetMax: Number(vMax) || 0, currency: vCur, useAi } }))
    } catch (e) { setErr(e instanceof Error ? e.message : 'Could not get ideas.') } finally { setBusy(false) }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl sm:text-4xl">Gift Genie 🧞</h1>
        <p className="font-semibold text-plum/75">Describe who you are shopping for. Ideas come from a built-in catalogue of generic gifts, so no store prices or links are shown.</p>
      </header>
      <GradientCard tone="lavender" hover={false} className="space-y-4">
        <fieldset><legend className="mb-2 font-display text-lg">Interests</legend><div className="flex flex-wrap gap-2">{INTERESTS.map((i) => <Chip key={i} on={interests.includes(i)} onClick={() => setInterests((x) => toggle(x, i))}>{i}</Chip>)}</div></fieldset>
        <fieldset><legend className="mb-2 font-display text-lg">Style</legend><div className="flex flex-wrap gap-2">{STYLES.map((s) => <Chip key={s} on={styles.includes(s)} onClick={() => setStyles((x) => toggle(x, s))}>{s}</Chip>)}</div></fieldset>
        <div className="grid gap-2 sm:grid-cols-2">
          <input className="field" aria-label="Favourite colours" placeholder="Favourite colours (comma separated)" value={colors} onChange={(e) => setColors(e.target.value)} />
          <input className="field" aria-label="Things to avoid" placeholder="Things to avoid (comma separated)" value={dislikes} onChange={(e) => setDislikes(e.target.value)} />
          <input className="field" aria-label="Minimum budget" inputMode="numeric" value={vMin} onChange={(e) => setMin(e.target.value.replace(/\D/g, ''))} />
          <div className="flex gap-2">
            <input className="field min-w-0 flex-1" aria-label="Maximum budget" inputMode="numeric" value={vMax} onChange={(e) => setMax(e.target.value.replace(/\D/g, ''))} />
            <select className="field w-28" aria-label="Currency" value={vCur} onChange={(e) => setCurrency(e.target.value)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
          </div>
        </div>
        <label className="flex items-start gap-2 font-semibold"><input type="checkbox" className="mt-1" checked={useAi} onChange={(e) => setUseAi(e.target.checked)} />
          <span>Also ask AI when the catalogue has few matches <span className="block text-sm font-normal text-plum/65">Sends only the preferences above to Google Gemini. Never names, emails or group details.</span></span></label>
        <FestiveButton variant="sunshine" disabled={busy} onClick={go}>{busy ? 'Finding ideas…' : 'Find gift ideas'}</FestiveButton>
        {err && <p role="alert" className="font-bold text-coral">{err}</p>}
      </GradientCard>

      {res && (
        <section aria-live="polite" className="space-y-4">
          {res.items.length === 0 && <EmptyState emoji="🔎" title="No catalogue matches" text="Try a wider budget or fewer things to avoid." />}
          <ul className="grid gap-3 md:grid-cols-2">
            {res.items.map((g) => (
              <li key={g.id} className="rounded-3xl bg-white p-4 shadow-soft">
                <p className="font-display text-lg">{g.name}</p>
                <p className="text-xs font-extrabold text-lavender">{g.category} · about {money(g.priceMin, vCur)}–{money(g.priceMax, vCur)}</p>
                <p className="mt-1 text-sm font-semibold text-plum/75">{g.description}</p>
                <p className="mt-2 text-sm font-bold text-plum/80">{g.reasons.join(' · ')}</p>
              </li>
            ))}
          </ul>
          {AI_NOTE[res.ai.status] && <p className="rounded-2xl bg-sunshine/30 p-3 font-bold">{AI_NOTE[res.ai.status]}</p>}
          {res.ai.ideas.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xl">AI-suggested ideas ✨</h2>
              <p className="text-sm font-semibold text-plum/65">Generated by AI. Check they suit your budget before buying.</p>
              <ul className="grid gap-3 md:grid-cols-2">
                {res.ai.ideas.map((g) => (
                  <li key={g.name} className="rounded-3xl border-2 border-dashed border-lavender/50 bg-white p-4">
                    <p className="font-display text-lg">{g.name}</p><p className="text-xs font-extrabold text-lavender">{g.category}</p>
                    <p className="mt-1 text-sm font-semibold text-plum/75">{g.description}</p>{g.reason && <p className="mt-1 text-sm font-bold">{g.reason}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
      {groupId && <p className="font-semibold"><Link className="underline" to={`/groups/${groupId}/reveal`}>← Back to my match</Link></p>}
    </div>
  )
}
