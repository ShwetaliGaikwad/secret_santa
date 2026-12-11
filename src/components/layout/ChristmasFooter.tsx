import { Link } from 'react-router-dom'

export function ChristmasFooter() {
  return (
    <footer className="relative z-10 mt-20 bg-plum px-4 py-12 text-cream">
      <div className="mx-auto grid max-w-6xl gap-8 sm:grid-cols-3">
        <div>
          <p className="font-display text-2xl font-bold">🎅 Secret Santa Wonderland</p>
          <p className="mt-2 font-semibold text-cream/70">Make Christmas unforgettable.</p>
        </div>
        <div>
          <h3 className="mb-2 text-lg">Explore</h3>
          <ul className="space-y-1 font-semibold text-cream/80">
            <li><Link to="/company">Participant login</Link></li>
            <li><Link to="/admin">Admin login</Link></li>
            <li><a href="/#faq">FAQ</a></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-2 text-lg">Legal</h3>
          <ul className="space-y-1 font-semibold text-cream/80">
            <li><Link to="/privacy">Privacy</Link></li>
            <li><Link to="/terms">Terms</Link></li>
          </ul>
        </div>
      </div>
      <p className="mt-10 text-center text-sm font-semibold text-cream/60">© {new Date().getFullYear()} Secret Santa Wonderland. Made with ❄ and candy.</p>
    </footer>
  )
}
