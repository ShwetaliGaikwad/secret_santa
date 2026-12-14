import { useRef, useState } from 'react'
import { NavLink, Outlet, useNavigate, useOutletContext, useParams, Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import type { DraftExclusion, DraftParticipant, GroupDetail, GroupDraft, GroupSummary, JoinStatus, Member } from '@/types'
import { api } from '@/services/api'
import { authClient } from '@/services/authClient'
import { invalidateAll, useApi } from '@/hooks/useApi'
import { useMe } from '@/components/auth/RequireAuth'
import { GroupCard } from '@/components/dashboard/GroupCard'
import { MissionCard } from '@/components/dashboard/MissionCard'
import { FestiveButton } from '@/components/christmas/FestiveButton'
import { GradientCard } from '@/components/christmas/GradientCard'
import { EmptyState } from '@/components/christmas/EmptyState'
import { LoadingAnimation } from '@/components/christmas/LoadingAnimation'
import { CountdownTimer } from '@/components/christmas/CountdownTimer'
import { ParticipantAvatar } from '@/components/participants/ParticipantAvatar'
import { InviteShareDialog } from '@/components/groups/InviteShareDialog'
import { DrawPanel } from '@/components/draw/DrawPanel'
import { RecipientPreferences } from './participantPages'
import { RevealExperience } from '@/components/draw/RevealExperience'
import { WishlistEditor } from '@/components/wishlist/WishlistEditor'
import { TheirWishlist } from '@/components/wishlist/TheirWishlist'
import { AVATARS } from '@/constants/site'
import { CURRENCIES, MIN_PARTICIPANTS, STATUS_META } from '@/constants/groups'
import { formatDate, money } from '@/lib/format'
import { isEmail } from '@/lib/validation'

const NewGroupCta = () => <FestiveButton to="/groups/new" variant="pink"><Plus size={20} /> Create New Group</FestiveButton>
const errMsg = (e: unknown, fallback = 'Something went wrong.') => (e instanceof Error ? e.message : fallback)

function useGroupList() { return useApi<{ groups: GroupSummary[] }>('/groups') }

/**
 * Names on the reveal wheel: EVERYONE on the company directory (from the database), not only those who have joined so far,
 * minus the viewer. Falls back to the group's members if the directory is unavailable. The wheel adds the stored receiver
 * itself if somehow absent, so it always lands on the server-fixed match.
 */
function useRevealCandidates(members: GroupDetail['members'], myMemberId: string | null) {
  const { data } = useApi<{ names: string[] }>('/company/wheel')
  const me = members.find((m) => m.id === myMemberId)
  const norm = (x: string) => x.trim().replace(/\s+/g, ' ').toLowerCase()
  const avatars = new Map(members.map((m) => [norm(m.displayName), m.avatar]))
  const names = data?.names ?? []
  if (names.length < 2) return members.filter((m) => m.id !== myMemberId).map((m) => ({ displayName: m.displayName, avatar: m.avatar }))
  return names.filter((n) => !me || norm(n) !== norm(me.displayName)).map((n) => ({ displayName: n, avatar: avatars.get(norm(n)) ?? '🎅' }))
}

type MySanta = { drawn: boolean; receiver: { displayName: string; avatar: string } | null }

/** The first spin asks the server to fix this person's match for good, then the wheel lands on it. */
const spinOnServer = (groupId: string) => async () => (await api<MySanta>(`/groups/${groupId}/spin`, { method: 'POST' })).receiver!

/**
 * The wheel lives here, on the signed-in participant's Home page. There is no organizer draw: the one spin IS the draw.
 * It lands on the server-chosen match, which is final. Before the person has spun there is no stored match yet.
 */
function HomeWheel({ group }: { group: GroupSummary }) {
  const { data: detail } = useApi<GroupDetail>(`/groups/${group.id}`)
  const { data: santa, loading, error } = useApi<MySanta>(`/groups/${group.id}/my-santa`)
  const candidates = useRevealCandidates(detail?.members ?? [], detail?.myMemberId ?? null)
  const [revealed, setRevealed] = useState<MySanta['receiver']>(null)
  const pending = useRef<MySanta['receiver']>(null) // held back until the wheel has stopped, so the name is not shown early
  if (loading || !detail) return <LoadingAnimation />
  if (error) return <p role="alert" className="font-bold text-coral">We could not load your wheel. <button type="button" className="underline" onClick={() => invalidateAll()}>Try again</button></p>
  const mine = santa?.receiver ?? revealed
  return (
    <>
      <section aria-labelledby="home-wheel" className="rounded-[2.5rem] bg-white/70 p-6 shadow-soft">
        <h2 id="home-wheel" className="mb-4 text-3xl">Spin the Wonder Wheel</h2>
        <RevealExperience candidates={candidates} receiver={santa?.receiver ?? null} onSpin={async () => { const r = await spinOnServer(group.id)(); pending.current = r; return r }} onRevealed={() => setRevealed(pending.current)} storageKey={`ssw-reveal:${group.id}:${detail.myMemberId}`} />
      </section>
      <section aria-label="Your Secret Santa recipient's wishlist" className="rounded-[2.5rem] bg-white/70 p-6 shadow-soft">
        {mine
          ? <TheirWishlist groupId={group.id} currency={group.currency} title="🎁 Your Secret Santa Recipient's Wishlist" recipientName={mine.displayName} emptyText="Your Secret Santa recipient hasn't added any gift preferences yet. Check back later!" />
          : <><h2 className="text-2xl">🎁 Your Secret Santa Recipient's Wishlist</h2><p className="mt-2 font-semibold text-plum/70">Recipient wishlists will become available after you spin the wheel.</p></>}
      </section>
    </>
  )
}

export function DashboardPage() {
  const { data, loading, error } = useGroupList()
  const { data: me } = useMe()
  const nav = useNavigate()
  const groups = data?.groups ?? []
  const active = groups.filter((g) => !['completed', 'cancelled'].includes(g.status))
  const today = new Date().toISOString().slice(0, 10)
  const stats = [
    { label: 'Active events', value: active.length, tone: 'pink' },
    { label: 'Groups joined', value: groups.length, tone: 'mint' },
    { label: 'Pending invitations', value: groups.reduce((n, g) => n + g.invitedCount, 0), tone: 'lavender' },
    { label: 'Upcoming exchanges', value: active.filter((g) => g.exchangeDate >= today).length, tone: 'sunshine' },
  ] as const
  const first = groups.find((g) => g.role === 'organizer')
  const missions = [
    { title: 'Complete your wishlist', hint: 'Wishlists arrive in Milestone 5', to: '/wishlist', done: false },
    { title: 'Invite your friends', hint: 'Get at least 3 people into a group', to: first ? `/groups/${first.id}/members` : '/groups/new', done: groups.some((g) => g.participantCount >= MIN_PARTICIPANTS) },
    { title: 'Discover your Secret Santa', hint: 'Available after the draw', to: '/groups', done: groups.some((g) => g.status === 'draw_completed') },
    { title: 'Find a thoughtful gift', hint: 'Ask the Gift Genie', to: '/gift-genie', done: false },
  ]
  const logout = async () => {
    if (me?.kind === 'guest') await api('/guest/logout', { method: 'POST' })
    else await authClient.signOut()
    invalidateAll(); nav('/')
  }
  const name = me?.profile?.displayName ?? me?.displayName ?? me?.name
  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <ParticipantAvatar avatar={me?.profile?.avatar ?? '🎅'} name={name ?? 'You'} size="lg" />
          <div><h1 className="text-3xl sm:text-4xl">Hey, {name ?? 'Christmas Superstar'}!</h1><p className="font-semibold text-plum/70">Festive level: Rookie Elf 🧝</p></div>
        </div>
        <div className="flex gap-2">{me?.kind === 'user' && <NewGroupCta />}<FestiveButton variant="ghost" onClick={logout}>Log out</FestiveButton></div>
      </header>
      {error && <p role="alert" className="rounded-2xl bg-coral/15 p-3 font-bold text-coral">{error.message}</p>}
      <section aria-label="Statistics" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => <GradientCard key={s.label} tone={s.tone} hover={false} className="!p-5"><p className="font-display text-4xl font-bold">{loading ? '–' : s.value}</p><p className="font-bold text-plum/75">{s.label}</p></GradientCard>)}
      </section>
      <section aria-labelledby="missions"><h2 id="missions" className="mb-4 text-2xl">Mission board</h2><div className="grid gap-3 md:grid-cols-2">{missions.map((m) => <MissionCard key={m.title} {...m} />)}</div></section>
      <section aria-labelledby="mygroups"><h2 id="mygroups" className="mb-4 text-2xl">Your groups</h2>{loading ? <LoadingAnimation /> : <GroupGrid groups={groups} canCreate={me?.kind === 'user'} />}</section>
      {me?.kind === 'guest' && groups[0] && <HomeWheel group={groups[0]} />}
    </div>
  )
}

function GroupGrid({ groups, canCreate = true }: { groups: GroupSummary[]; canCreate?: boolean }) {
  if (!groups.length) return <EmptyState title="No groups yet" text={canCreate ? 'Create your first Christmas group and invite your friends.' : 'Ask an organizer for an invite link.'} action={canCreate ? <NewGroupCta /> : undefined} />
  return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{groups.map((g, i) => <GroupCard key={g.id} group={g} index={i} />)}</div>
}

export function GroupsPage() {
  const { data, loading, error } = useGroupList()
  const { data: me } = useMe()
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl sm:text-4xl">Your groups</h1>{me?.kind === 'user' && <NewGroupCta />}</div>
      {error && <p role="alert" className="font-bold text-coral">{error.message}</p>}
      {loading ? <LoadingAnimation /> : <GroupGrid groups={data?.groups ?? []} canCreate={me?.kind === 'user'} />}
    </div>
  )
}

/* ---------- Wizard ---------- */
const EMPTY: GroupDraft = { name: '', description: '', exchangeDate: '', location: '', minBudget: 500, maxBudget: 1500, currency: 'INR', giftPreferences: '', participants: [], exclusions: [] }
const STEPS = ['Details', 'Budget', 'People', 'Exclusions', 'Review']

export function GroupWizardPage() {
  const nav = useNavigate()
  const [step, setStep] = useState(0)
  const [g, setG] = useState<GroupDraft>(EMPTY)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof GroupDraft>(k: K, v: GroupDraft[K]) => setG((p) => ({ ...p, [k]: v }))

  const next = () => {
    setError('')
    if (step === 0 && (!g.name.trim() || !g.exchangeDate)) return setError('Add a group name and exchange date.')
    if (step === 1 && g.maxBudget < g.minBudget) return setError('Maximum budget must be at least the minimum.')
    setStep((s) => s + 1)
  }
  const finish = async () => {
    setBusy(true); setError('')
    try {
      const r = await api<{ id: string }>('/groups', { method: 'POST', body: {
        ...g,
        participants: g.participants.map((p) => ({ clientId: p.id, name: p.name, email: p.email, avatar: p.avatar })),
        exclusions: g.exclusions.map((e) => ({ giverClientId: e.giverId, receiverClientId: e.receiverId })),
      } })
      invalidateAll(); nav(`/groups/${r.id}`)
    } catch (e) { setError(errMsg(e, 'Could not create group.')) } finally { setBusy(false) }
  }
  const addP = (p: Omit<DraftParticipant, 'id'>): string => {
    if (g.participants.some((x) => x.name.toLowerCase() === p.name.toLowerCase() || (p.email && x.email?.toLowerCase() === p.email.toLowerCase()))) return 'That participant is already added.'
    set('participants', [...g.participants, { ...p, id: crypto.randomUUID() }])
    return ''
  }
  const has = (gv: string, rv: string) => g.exclusions.some((e) => e.giverId === gv && e.receiverId === rv)
  const toggleEx = (gv: string, rv: string) => set('exclusions', has(gv, rv) ? g.exclusions.filter((e: DraftExclusion) => !(e.giverId === gv && e.receiverId === rv)) : [...g.exclusions, { giverId: gv, receiverId: rv }])
  const draftRows = g.participants.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, email: p.email, status: 'invited' as JoinStatus }))

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl sm:text-4xl">Create a Christmas group</h1>
      <ol className="flex gap-2" aria-label="Progress">
        {STEPS.map((s, i) => <li key={s} aria-current={i === step ? 'step' : undefined} className={`flex-1 rounded-full py-2 text-center text-xs font-extrabold sm:text-sm ${i === step ? 'bg-bubblegum text-white' : i < step ? 'bg-mint' : 'bg-white'}`}>{s}</li>)}
      </ol>
      <GradientCard hover={false} tone="lavender" className="space-y-4">
        {step === 0 && (<>
          <Labeled label="Group name"><input className="field" value={g.name} maxLength={80} onChange={(e) => set('name', e.target.value)} /></Labeled>
          <Labeled label="Description"><textarea className="field" rows={3} maxLength={500} value={g.description} onChange={(e) => set('description', e.target.value)} /></Labeled>
          <Labeled label="Exchange date"><input type="date" min={new Date().toISOString().slice(0, 10)} className="field" value={g.exchangeDate} onChange={(e) => set('exchangeDate', e.target.value)} /></Labeled>
          <Labeled label="Location (optional)"><input className="field" value={g.location} maxLength={120} onChange={(e) => set('location', e.target.value)} /></Labeled>
        </>)}
        {step === 1 && (<>
          <div className="grid grid-cols-2 gap-3">
            <Labeled label="Minimum budget"><input type="number" min={0} className="field" value={g.minBudget} onChange={(e) => set('minBudget', Number(e.target.value))} /></Labeled>
            <Labeled label="Maximum budget"><input type="number" min={0} className="field" value={g.maxBudget} onChange={(e) => set('maxBudget', Number(e.target.value))} /></Labeled>
          </div>
          <Labeled label="Currency"><select className="field" value={g.currency} onChange={(e) => set('currency', e.target.value)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Labeled>
          <Labeled label="Gift preferences"><textarea className="field" rows={3} maxLength={300} placeholder="e.g. handmade, no alcohol" value={g.giftPreferences} onChange={(e) => set('giftPreferences', e.target.value)} /></Labeled>
        </>)}
        {step === 2 && <PeopleEditor rows={draftRows} count={g.participants.length} onAdd={addP} onRemove={(id) => setG((p) => ({ ...p, participants: p.participants.filter((x) => x.id !== id), exclusions: p.exclusions.filter((e) => e.giverId !== id && e.receiverId !== id) }))} />}
        {step === 3 && <ExclusionMatrix people={g.participants.map((p) => ({ id: p.id, name: p.name }))} has={has} toggle={toggleEx} />}
        {step === 4 && <Summary g={g} />}
        {error && <p role="alert" className="font-bold text-coral">{error}</p>}
        <div className="flex justify-between gap-3 pt-2">
          <FestiveButton variant="ghost" disabled={step === 0 || busy} onClick={() => { setError(''); setStep((s) => s - 1) }}>Back</FestiveButton>
          {step < 4 ? <FestiveButton variant="mint" onClick={next}>Next</FestiveButton> : <FestiveButton disabled={busy} onClick={finish}>{busy ? 'Creating…' : 'Create group 🎄'}</FestiveButton>}
        </div>
      </GradientCard>
    </div>
  )
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1 block text-sm font-bold">{label}</span>{children}</label>
}

type Row = { id: string; name: string; avatar: string; email?: string | null; status: JoinStatus }

function PeopleEditor({ rows, count, onAdd, onRemove }: { rows: Row[]; count: number; onAdd: (p: Omit<DraftParticipant, 'id'>) => string; onRemove: (id: string) => void }) {
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [err, setErr] = useState('')
  const add = () => {
    if (!name.trim()) return setErr('Enter a name.')
    if (email && !isEmail(email)) return setErr('That email looks invalid.')
    const e = onAdd({ name: name.trim(), email: email.trim() || undefined, avatar: AVATARS[count % AVATARS.length] })
    setErr(e); if (!e) { setName(''); setEmail('') }
  }
  return (
    <div className="space-y-3">
      <p className="font-semibold text-plum/75">You are included automatically. Add the others (3 people minimum including you). After creating the group you can generate invite links for each person or a shared link. No emails are sent.</p>
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <input className="field" placeholder="Name" aria-label="Participant name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        <input className="field" placeholder="Email (optional)" aria-label="Participant email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <FestiveButton variant="sunshine" onClick={add}>Add</FestiveButton>
      </div>
      {err && <p role="alert" className="font-bold text-coral">{err}</p>}
      <ParticipantList rows={rows} onRemove={onRemove} />
    </div>
  )
}

function ParticipantList({ rows, onRemove, onInvite }: { rows: Row[]; onRemove?: (id: string) => void; onInvite?: (r: Row) => void }) {
  if (!rows.length) return <EmptyState emoji="🧝" title="No participants yet" />
  return (
    <ul className="space-y-2">
      {rows.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-3">
          <ParticipantAvatar avatar={p.avatar} name={p.name} />
          <span className="min-w-0 flex-1 font-bold">{p.name}{p.email && <span className="block truncate text-xs font-semibold text-plum/60">{p.email}</span>}</span>
          <span className="rounded-full bg-cream px-3 py-1 text-xs font-extrabold capitalize">{p.status}</span>
          {onInvite && p.status === 'invited' && <button className="rounded-full px-3 py-2 text-sm font-bold text-lavender" onClick={() => onInvite(p)}>Invite link</button>}
          {onRemove && <button className="rounded-full px-3 py-2 text-sm font-bold text-coral" onClick={() => onRemove(p.id)} aria-label={`Remove ${p.name}`}>Remove</button>}
        </li>
      ))}
    </ul>
  )
}

function ExclusionMatrix({ people, has, toggle }: { people: { id: string; name: string }[]; has: (g: string, r: string) => boolean; toggle: (g: string, r: string) => void }) {
  if (people.length < 2) return <EmptyState title="Add people first" />
  return (
    <div className="space-y-3">
      <p className="font-semibold text-plum/75">Tick a name to stop a giver from being assigned that person. The draw detects rules that make a match impossible.</p>
      {people.map((giver) => (
        <fieldset key={giver.id} className="rounded-2xl bg-white p-3">
          <legend className="px-2 font-display font-semibold">{giver.name} can't give to…</legend>
          <div className="flex flex-wrap gap-2">
            {people.filter((r) => r.id !== giver.id).map((r) => (
              <label key={r.id} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 font-bold ${has(giver.id, r.id) ? 'bg-coral text-white' : 'bg-cream'}`}>
                <input type="checkbox" className="sr-only" checked={has(giver.id, r.id)} onChange={() => toggle(giver.id, r.id)} />{r.name}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  )
}

function Summary({ g }: { g: GroupDraft }) {
  const rows: [string, string][] = [
    ['Name', g.name], ['Description', g.description || '—'], ['Date', g.exchangeDate ? formatDate(g.exchangeDate) : '—'], ['Location', g.location || '—'],
    ['Budget', `${money(g.minBudget, g.currency)} – ${money(g.maxBudget, g.currency)}`], ['Preferences', g.giftPreferences || '—'],
    ['Participants (plus you)', `${g.participants.length}`], ['Exclusions', `${g.exclusions.length}`],
  ]
  return (
    <div className="space-y-3">
      <dl className="divide-y divide-plum/10 rounded-2xl bg-white px-4">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="font-bold">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}</dl>
      {g.participants.length + 1 < MIN_PARTICIPANTS && <p className="rounded-2xl bg-sunshine/30 p-3 font-bold">With fewer than {MIN_PARTICIPANTS} people the group is saved as a Draft; add more later.</p>}
    </div>
  )
}

/* ---------- Group detail ---------- */
type Ctx = { group: GroupDetail; editable: boolean; organizer: boolean }
const useCtx = () => useOutletContext<Ctx>()
export const useGroupCtx = useCtx

export function GroupLayout() {
  const { id } = useParams()
  const { data: group, loading, error } = useApi<GroupDetail>(id ? `/groups/${id}` : null)
  const nav = useNavigate()
  const [invite, setInvite] = useState<{ memberId?: string; name?: string } | null>(null)
  const [delErr, setDelErr] = useState('')
  if (loading) return <LoadingAnimation />
  if (!group || error) return <EmptyState emoji="🔍" title="Group not found" text="It may not exist, or you may not be a member." action={<FestiveButton to="/groups">All groups</FestiveButton>} />
  const meta = STATUS_META[group.status]
  const organizer = group.role === 'organizer'
  const editable = organizer && (group.status === 'draft' || group.status === 'open')
  const drawn = group.status === 'draw_completed' || group.status === 'completed'
  const remove = async () => {
    if (!confirm(`Delete "${group.name}" for everyone? This cannot be undone.`)) return
    try { await api(`/groups/${group.id}`, { method: 'DELETE' }); invalidateAll(); nav('/groups') } catch (e) { setDelErr(errMsg(e)) }
  }
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${meta.color}`}>{meta.label}</span>
          <h1 className="mt-2 text-3xl sm:text-4xl">{group.name}</h1>
          <p className="font-semibold text-plum/75">{group.description}</p>
          <div className="mt-2"><CountdownTimer date={group.exchangeDate} /></div>
        </div>
        {editable && <div className="flex gap-2"><FestiveButton variant="sunshine" onClick={() => setInvite({})}>Invite</FestiveButton><FestiveButton variant="ghost" onClick={remove}>Delete</FestiveButton></div>}
      </header>
      {delErr && <p role="alert" className="font-bold text-coral">{delErr}</p>}
      <nav aria-label="Group" className="flex gap-2 overflow-x-auto">
        {[['', 'Event information'], ['members', 'Members'], ['rules', 'Rules'], ['wishlist', 'My wishlist'], ...(drawn ? [['reveal', 'My Secret Santa']] : [])].map(([p, l]) => (
          <NavLink key={p} end to={`/groups/${group.id}${p ? '/' + p : ''}`} className={({ isActive }) => `whitespace-nowrap rounded-full px-5 py-2 font-display font-semibold ${isActive ? 'bg-plum text-white' : 'bg-white'}`}>{l}</NavLink>
        ))}
        <NavLink to="/notifications" className="whitespace-nowrap rounded-full bg-white px-5 py-2 font-display font-semibold">Notifications</NavLink>
      </nav>
      <Outlet context={{ group, editable, organizer, openInvite: setInvite } satisfies Ctx & { openInvite: typeof setInvite }} />
      <InviteShareDialog open={!!invite} onClose={() => setInvite(null)} groupId={group.id} groupName={group.name} memberId={invite?.memberId} memberName={invite?.name} />
    </div>
  )
}

export function GroupOverview() {
  const { group } = useCtx()
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <GradientCard tone="pink" hover={false} className="space-y-2 font-semibold">
        <h2 className="text-xl">Event details</h2>
        <p>📅 {formatDate(group.exchangeDate)}</p><p>📍 {group.location || 'Location not set'}</p>
        <p>💰 {money(group.minBudget, group.currency)} – {money(group.maxBudget, group.currency)}</p>
        {group.giftPreferences && <p>🎁 {group.giftPreferences}</p>}
      </GradientCard>
      <DrawPanel group={group} />
    </div>
  )
}

const toRow = (m: Member): Row => ({ id: m.id, name: m.displayName, avatar: m.avatar, email: m.email, status: m.status })

export function GroupMembers() {
  const { group, editable, openInvite } = useOutletContext<Ctx & { openInvite: (v: { memberId?: string; name?: string }) => void }>()
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [err, setErr] = useState('')
  const add = async () => {
    if (email && !isEmail(email)) return setErr('That email looks invalid.')
    try { await api(`/groups/${group.id}/members`, { method: 'POST', body: { name, email: email || undefined, avatar: AVATARS[group.members.length % AVATARS.length] } }); setName(''); setEmail(''); setErr(''); invalidateAll() }
    catch (e) { setErr(errMsg(e, 'Could not add.')) }
  }
  const remove = async (id: string) => { try { await api(`/groups/${group.id}/members/${id}`, { method: 'DELETE' }); invalidateAll() } catch (e) { setErr(errMsg(e)) } }
  return (
    <div className="space-y-4">
      {editable ? (
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <input className="field" placeholder="Name" aria-label="Name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          <input className="field" placeholder="Email (optional)" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <FestiveButton variant="sunshine" disabled={!name.trim()} onClick={add}>Add</FestiveButton>
        </div>
      ) : <p className="font-bold">{group.role === 'organizer' ? 'Membership is locked.' : 'Only the organizer can change members.'}</p>}
      {err && <p role="alert" className="font-bold text-coral">{err}</p>}
      <ParticipantList rows={group.members.map(toRow)} onRemove={editable ? (id) => (group.members.find((m) => m.id === id)?.isOrganizer ? undefined : remove(id)) : undefined} onInvite={editable ? (r) => openInvite({ memberId: r.id, name: r.name }) : undefined} />
    </div>
  )
}

export function GroupRules() {
  const { group, editable, organizer } = useCtx()
  const [err, setErr] = useState('')
  if (!organizer) return <EmptyState emoji="🔒" title="Organizer only" text="Exclusion rules are visible to the organizer." />
  const has = (a: string, b: string) => group.exclusions.some((e) => e.giverId === a && e.receiverId === b)
  const toggle = async (a: string, b: string) => {
    if (!editable) return
    try { await api(`/groups/${group.id}/exclusions`, { method: 'PUT', body: { giverId: a, receiverId: b, excluded: !has(a, b) } }); setErr(''); invalidateAll() } catch (e) { setErr(errMsg(e)) }
  }
  return (
    <div className="space-y-4">
      <p className="font-semibold text-plum/75">Budget {money(group.minBudget, group.currency)} – {money(group.maxBudget, group.currency)}. {group.exclusions.length} exclusion rule(s).</p>
      {err && <p role="alert" className="font-bold text-coral">{err}</p>}
      <ExclusionMatrix people={group.members.map((m) => ({ id: m.id, name: m.displayName }))} has={has} toggle={toggle} />
      {!editable && <p className="font-bold">Rules are locked after the draw.</p>}
      <Link to={`/groups/${group.id}/members`} className="font-bold text-lavender">Manage members →</Link>
    </div>
  )
}

export function GroupReveal() {
  const { group } = useCtx()
  const candidates = useRevealCandidates(group.members, group.myMemberId)
  const { data, loading, error } = useApi<MySanta>(`/groups/${group.id}/my-santa`)
  if (loading) return <LoadingAnimation />
  if (error) return <p role="alert" className="font-bold text-coral">{error.message}</p>
  return (
    <div className="space-y-10">
      <RevealExperience candidates={candidates} receiver={data?.receiver ?? null} onSpin={spinOnServer(group.id)} storageKey={`ssw-reveal:${group.id}:${group.myMemberId}`} />
      {data?.receiver && <TheirWishlist groupId={group.id} currency={group.currency} />}
      {data?.receiver && <RecipientPreferences groupId={group.id} />}
      <FestiveButton variant="lavender" to={`/gift-genie?group=${group.id}`}>Ask the Gift Genie 🧞</FestiveButton>
    </div>
  )
}

export function GroupWishlist() {
  const { group } = useCtx()
  if (group.status === 'cancelled') return <EmptyState emoji="🚫" title="Group cancelled" />
  return <WishlistEditor groupId={group.id} currency={group.currency} />
}
