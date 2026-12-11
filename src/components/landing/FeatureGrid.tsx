import { FestiveButton } from '@/components/christmas/FestiveButton'
import { GradientCard } from '@/components/christmas/GradientCard'

const FEATURES = [
  { id: 'genie', tone: 'lavender', e: '🧞', t: 'Gift Genie', d: 'Smart gift ideas from a local catalogue. Optional AI boosts, never required.' },
  { id: 'wishlist', tone: 'pink', e: '📝', t: 'Wishlists', d: 'Colourful wishlists visible only to the person gifting you.' },
  { id: 'chat', tone: 'mint', e: '💬', t: 'Anonymous chat', d: 'Send hints and stickers without revealing who you are.' },
  { id: 'secure', tone: 'sunshine', e: '🔒', t: 'Private by design', d: 'Assignments are server-side. Even organizers cannot browse them.' },
] as const

export function FeatureGrid() {
  return (
    <section id="genie" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16">
      <h2 className="text-center text-3xl sm:text-5xl">Packed with festive magic</h2>
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((f) => (
          <GradientCard key={f.id} tone={f.tone}>
            <span className="text-5xl" aria-hidden="true">{f.e}</span>
            <h3 className="mt-3 text-xl">{f.t}</h3>
            <p className="mt-1 font-semibold text-plum/75">{f.d}</p>
          </GradientCard>
        ))}
      </div>
      <div className="mt-10 text-center"><FestiveButton to="/gift-genie" variant="lavender" icon="🧞">Open the Gift Genie</FestiveButton></div>
    </section>
  )
}
