import { lazy, Suspense, useCallback, useEffect, useState, type ComponentType } from 'react'
import { Route, Routes } from 'react-router-dom'
import { LoadingAnimation } from '@/components/christmas/LoadingAnimation'
import { PageShell } from '@/components/layout/PageShell'
import { AppShell } from '@/components/layout/AppShell'
import { RequireAuth } from '@/components/auth/RequireAuth'
import { ComingSoonPage, ForgotPasswordPage, JoinPage, LandingPage, LoginPage, OnboardingPage, ResetPasswordPage, SignupPage } from './pages'


// The signed-in area is split out so the landing page loads without it.
const page = <T extends object>(load: () => Promise<T>, name: keyof T) =>
  lazy(() => load().then((m) => ({ default: m[name] as unknown as ComponentType })))
const groups = () => import('./groupPages')
const gifts = () => import('./giftPages')
const social = () => import('./socialPages')
const shop = () => import('./shopPages')
const company = () => import('./companyPages')
const CompanyJoinPage = page(company, 'CompanyJoinPage')
const AdminPage = page(company, 'AdminPage')
const legal = () => import('./legalPages')
const PrivacyPage = page(legal, 'PrivacyPage')
const TermsPage = page(legal, 'TermsPage')
const DashboardPage = page(groups, 'DashboardPage')
const GroupsPage = page(groups, 'GroupsPage')
const GroupWizardPage = page(groups, 'GroupWizardPage')
const GroupLayout = page(groups, 'GroupLayout')
const GroupOverview = page(groups, 'GroupOverview')
const GroupMembers = page(groups, 'GroupMembers')
const GroupRules = page(groups, 'GroupRules')
const GroupReveal = page(groups, 'GroupReveal')
const GroupWishlist = page(groups, 'GroupWishlist')
const people = () => import('./participantPages')
const GroupPreferences = page(people, 'GroupPreferences')
const GroupNotes = page(people, 'GroupNotes')
const GroupOrganizer = page(people, 'GroupOrganizer')
const GiftShopPage = page(shop, 'GiftShopPage')
const GiftGeniePage = page(gifts, 'GiftGeniePage')
const WishlistHubPage = page(gifts, 'WishlistHubPage')
const GroupMessages = page(social, 'GroupMessages')
const MessagesHubPage = page(social, 'MessagesHubPage')
const ChristmasMusic = lazy(() => import('@/components/christmas/ChristmasMusic'))
const CursorSparkles = lazy(() => import('@/components/christmas/CursorSparkles'))
const SantaFlyBy = lazy(() => import('@/components/landing/SantaFlyBy'))
const NotificationsPage = page(social, 'NotificationsPage')

/**
 * Welcome fly-by. App never unmounts during in-app navigation, so this state is initialised once per page load:
 * a reload or fresh visit plays it again, route changes do not. It is mounted after the page has loaded and gone idle
 * so the animation chunk never competes with first paint.
 */
function useWelcomeFlyBy() {
  const [ready, setReady] = useState(false)
  const [done, setDone] = useState(false)
  useEffect(() => {
    const start = () => setReady(true)
    const t = window.setTimeout(start, 600)
    return () => window.clearTimeout(t)
  }, [])
  const finish = useCallback(() => setDone(true), [])
  return { ready, show: ready && !done, finish }
}

export default function App() {
  const flyBy = useWelcomeFlyBy()
  return (
    <>
    {flyBy.ready && <Suspense fallback={null}><CursorSparkles /><ChristmasMusic /></Suspense>}
    {flyBy.show && <Suspense fallback={null}><SantaFlyBy onDone={flyBy.finish} /></Suspense>}
    <Suspense fallback={<LoadingAnimation />}>
    <Routes>
      <Route element={<PageShell />}>
        <Route index element={<LandingPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="signup" element={<SignupPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="join" element={<JoinPage />} />
        <Route path="company" element={<CompanyJoinPage />} />
        <Route path="admin" element={<AdminPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route element={<RequireAuth />}>
          <Route path="onboarding" element={<OnboardingPage />} />
        </Route>
        <Route path="*" element={<ComingSoonPage title="Lost in the snow" />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="groups" element={<GroupsPage />} />
          <Route path="groups/new" element={<GroupWizardPage />} />
          <Route path="groups/:id" element={<GroupLayout />}>
            <Route index element={<GroupOverview />} />
            <Route path="members" element={<GroupMembers />} />
            <Route path="rules" element={<GroupRules />} />
            <Route path="reveal" element={<GroupReveal />} />
            <Route path="wishlist" element={<GroupWishlist />} />
            <Route path="preferences" element={<GroupPreferences />} />
            <Route path="notes" element={<GroupNotes />} />
            <Route path="organizer" element={<GroupOrganizer />} />
            <Route path="messages" element={<GroupMessages />} />
          </Route>
          <Route path="wishlist" element={<WishlistHubPage />} />
          <Route path="gift-shop" element={<GiftShopPage />} />
          <Route path="gift-genie" element={<GiftGeniePage />} />
          <Route path="messages" element={<MessagesHubPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>
      </Route>
    </Routes>
    </Suspense>
    </>
  )
}
