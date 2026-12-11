import { NavLink, Outlet, Link } from 'react-router-dom'
import { Gift, MessageCircle, Home, ShieldCheck, ShoppingBag, Sparkles, Users } from 'lucide-react'
import { ChristmasNavbar } from './ChristmasNavbar'
import { SnowfallBackground } from '@/components/christmas/SnowfallBackground'
import { useMe } from '@/components/auth/RequireAuth'
import { NotificationBell } from '@/components/social/NotificationBell'

const TABS = [
  { to: '/dashboard', label: 'Home', Icon: Home },
  { to: '/groups', label: 'Groups', Icon: Users },
  { to: '/wishlist', label: 'Wishlist', Icon: Gift },
  { to: '/gift-shop', label: 'Shop', Icon: ShoppingBag },
  { to: '/gift-genie', label: 'Genie', Icon: Sparkles },
  { to: '/messages', label: 'Chat', Icon: MessageCircle },
]

export function AppShell() {
  const { data: me } = useMe()
  const tabs = me?.isAdmin ? [...TABS, { to: '/admin', label: 'Admin', Icon: ShieldCheck }] : TABS
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-full bg-plum px-4 py-2 font-bold text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>
      <SnowfallBackground count={16} />
      <div className="hidden md:block"><ChristmasNavbar /></div>
      <div className="flex items-center justify-between bg-cream/90 px-4 py-3 md:hidden">
        <Link to="/" className="font-display text-xl font-bold">🎅 Wonderland</Link>
        <NotificationBell />
      </div>
      <nav aria-label="App" className="mx-auto hidden max-w-6xl gap-2 px-4 pt-4 md:flex">
        {tabs.map(({ to, label }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `rounded-full px-5 py-2 font-display font-semibold ${isActive ? 'bg-plum text-white' : 'bg-white'}`}>{label}</NavLink>
        ))}
        <span className="ml-auto"><NotificationBell /></span>
      </nav>
      <main id="main" tabIndex={-1} className="relative z-10 mx-auto max-w-6xl px-4 pb-28 pt-6 md:pb-12"><Outlet /></main>
      <nav aria-label="Bottom" className={`fixed inset-x-0 bottom-0 z-40 grid ${tabs.length > 6 ? 'grid-cols-7' : 'grid-cols-6'} border-t border-plum/10 bg-cream/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden`}>
        {tabs.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-bold ${isActive ? 'text-bubblegum' : 'text-plum/70'}`}>
            <Icon size={22} />{label}
          </NavLink>
        ))}
      </nav>
    </>
  )
}
