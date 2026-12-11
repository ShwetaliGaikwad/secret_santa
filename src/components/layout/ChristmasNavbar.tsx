import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { NAV_LINKS } from '@/constants/site'

function Lights() {
  const colors = ['bg-coral', 'bg-sunshine', 'bg-mint', 'bg-ice', 'bg-bubblegum', 'bg-lavender']
  return (
    <div aria-hidden="true" className="flex justify-around px-2">
      {Array.from({ length: 24 }, (_, i) => (
        <span key={i} className={`h-2.5 w-2.5 animate-twinkle rounded-full ${colors[i % 6]}`} style={{ animationDelay: `${(i % 6) * 0.25}s` }} />
      ))}
    </div>
  )
}

const underline = 'relative py-1 after:absolute after:bottom-0 after:left-0 after:h-[3px] after:w-0 after:rounded-full after:bg-bubblegum after:transition-all after:duration-300 hover:text-bubblegum hover:after:w-full focus-visible:after:w-full'

export function ChristmasNavbar() {
  const [open, setOpen] = useState(false)
  const { pathname, hash } = useLocation()
  useEffect(() => setOpen(false), [pathname, hash])
  return (
    <header className="sticky top-0 z-40 bg-cream/90 shadow-[0_6px_20px_-12px_rgba(89,61,105,0.45)] backdrop-blur">
      <Lights />
      <nav aria-label="Main" className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <Link to="/" aria-label="Secret Santa Wonderland home" className="flex items-center gap-2 whitespace-nowrap font-display text-xl font-bold sm:text-2xl">
          <span aria-hidden="true" className="text-2xl">🎅</span><span className="hidden min-[420px]:inline">Secret</span> Santa <span className="text-bubblegum">Wonderland</span>
        </Link>
        <ul className="hidden items-center gap-6 font-bold lg:flex">
          {NAV_LINKS.map((l) => <li key={l.to}><Link to={l.to} className={underline}>{l.label}</Link></li>)}
        </ul>
        <button type="button" className="grid h-12 w-12 place-items-center rounded-full bg-white shadow-soft lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((o) => !o)}>
          {open ? <X /> : <Menu />}
        </button>
      </nav>
      {open && (
        <div id="mobile-menu" className="space-y-1 border-t border-plum/10 bg-cream px-4 pb-4 lg:hidden">
          {NAV_LINKS.map((l) => ({ to: l.to, label: l.label })).map((l) => (
            <Link key={l.to} to={l.to} className="block min-h-12 rounded-2xl px-3 py-3 text-lg font-bold hover:bg-white">{l.label}</Link>
          ))}
        </div>
      )}
    </header>
  )
}
