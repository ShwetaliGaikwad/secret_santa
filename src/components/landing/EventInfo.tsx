import { useApi } from '@/hooks/useApi'
import { FestiveButton } from '@/components/christmas/FestiveButton'
import { CountdownTimer } from '@/components/christmas/CountdownTimer'
import { money } from '@/lib/format'

type EventInfoData = { exists: false } | { exists: true; name: string; description: string; exchangeDate: string; minBudget: number; maxBudget: number; currency: string; joinOpen: boolean; participants: number }

/** The shared front door: event facts for everyone, then one button per role. Which dashboard opens is decided by the server after sign-in. */
export function EventInfo() {
  const { data, loading, error, reload } = useApi<EventInfoData>('/company/event')
  const ev = data?.exists ? data : null
  return (
    <section id="event" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-12">
      <div className="rounded-[2.5rem] bg-white/70 p-8 shadow-soft">
        <h2 className="text-3xl sm:text-5xl">{ev?.name ?? 'Company Secret Santa'}</h2>
        {loading && <p role="status" className="mt-3 font-semibold text-plum/70">Loading the event details…</p>}
        {error && <p role="alert" className="mt-3 font-semibold text-coral">We could not load the event details. <button type="button" className="underline" onClick={reload}>Try again</button></p>}
        {!loading && !error && !ev && <p className="mt-3 font-semibold text-plum/70">The event details will appear here once the organizer has set them up.</p>}
        {ev?.description && <p className="mt-2 font-semibold text-plum/75">{ev.description}</p>}
        {ev && (
          <dl className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-3xl bg-white p-4"><dt className="text-sm font-bold text-plum/60">Gift exchange</dt><dd className="mt-1 font-display text-xl font-bold">{new Date(`${ev.exchangeDate}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</dd><dd className="mt-2"><CountdownTimer date={ev.exchangeDate} /></dd></div>
            <div className="rounded-3xl bg-white p-4"><dt className="text-sm font-bold text-plum/60">Gift budget</dt><dd className="mt-1 font-display text-xl font-bold">{money(ev.minBudget, ev.currency)} – {money(ev.maxBudget, ev.currency)}</dd></div>
            <div className="rounded-3xl bg-white p-4"><dt className="text-sm font-bold text-plum/60">Joining</dt><dd className="mt-1 font-display text-xl font-bold">{ev.joinOpen ? 'Open' : 'Not open yet'}</dd></div>
          </dl>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          <FestiveButton variant="pink" to="/company" icon="🎄">Participant login</FestiveButton>
          <FestiveButton variant="ghost" to="/admin" icon="🛡️">Admin login</FestiveButton>
        </div>
        <ol className="mt-5 list-decimal space-y-1 pl-5 text-sm font-semibold text-plum/75">
          <li>Employees: pick your name and enter the personal access code the organizer gave you.</li>
          <li>Add your wishlist and gift preferences so your Secret Santa can choose well.</li>
          <li>When the draw is done, spin the wheel to reveal who you are gifting. Keep it secret!</li>
        </ol>
        <p className="mt-3 text-sm font-semibold text-plum/60">Admin access is checked by the server.</p>
      </div>
    </section>
  )
}
