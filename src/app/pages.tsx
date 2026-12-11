import { lazy, Suspense, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Hero } from '@/components/landing/Hero'
import { HowItWorks } from '@/components/landing/HowItWorks'
import { EventInfo } from '@/components/landing/EventInfo'
import { FeatureGrid } from '@/components/landing/FeatureGrid'
import { FaqSection } from '@/components/landing/FaqSection'
import { AuthLayout, Field } from '@/components/auth/AuthLayout'
import { FestiveButton } from '@/components/christmas/FestiveButton'
import { EmptyState } from '@/components/christmas/EmptyState'
import { isEmail, type Errors } from '@/lib/validation'
import { AVATARS, INTERESTS } from '@/constants/site'
import { authClient } from '@/services/authClient'
import { api } from '@/services/api'
import { invalidateAll } from '@/hooks/useApi'

const CinematicStory = lazy(() => import('@/components/landing/CinematicStory'))
const Playground = lazy(() => import('@/components/landing/Playground'))

export function LandingPage() {
  // The heavy scroll story and toys load after the hero is on screen; reserved heights prevent layout shift.
  return (<><Hero />
    <Suspense fallback={<div style={{ minHeight: '100vh' }} aria-hidden="true" />}><CinematicStory /></Suspense>
    <Suspense fallback={<div style={{ minHeight: 600 }} aria-hidden="true" />}><Playground /></Suspense>
    <EventInfo /><HowItWorks /><FeatureGrid /><FaqSection /></>)
}

type F = 'name' | 'email' | 'password' | 'form'
type Fields = Record<string, string>

/** Validates required fields, then runs `action`; server errors surface in `errors.form`. */
function useAuthForm(required: F[], action: (d: Fields) => Promise<string | void>) {
  const [errors, setErrors] = useState<Errors<F>>({})
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Fields
    const errs: Errors<F> = {}
    if (required.includes('name') && !d.name?.trim()) errs.name = 'Tell us what to call you.'
    if (required.includes('email') && !isEmail(d.email ?? '')) errs.email = 'Enter a valid email address.'
    if (required.includes('password') && (d.password ?? '').length < 8) errs.password = 'Use at least 8 characters.'
    setErrors(errs); setNotice('')
    if (Object.keys(errs).length) return
    setBusy(true)
    try { const n = await action(d); if (n) setNotice(n) } catch (err) { setErrors({ form: err instanceof Error ? err.message : 'Something went wrong.' }) } finally { setBusy(false) }
  }
  return { errors, busy, notice, submit }
}
const FormMsg = ({ error, notice }: { error?: string; notice?: string }) => (
  <>
    {error && <p role="alert" className="mt-3 font-bold text-coral">{error}</p>}
    {notice && <p role="status" className="mt-3 rounded-2xl bg-mint/40 p-3 font-bold">{notice}</p>}
  </>
)
const unwrap = (r: { error?: { message?: string } | null }) => { if (r.error) throw new Error(r.error.message ?? 'Request failed.') }

export function LoginPage() {
  const nav = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/dashboard'
  const { errors, busy, submit } = useAuthForm(['email', 'password'], async (d) => {
    unwrap(await authClient.signIn.email({ email: d.email, password: d.password }))
    invalidateAll()
    // The server decides who is the administrator: the admin goes straight to the Admin Dashboard.
    const me = await api<{ isAdmin?: boolean }>('/me').catch(() => null)
    nav(me?.isAdmin ? '/admin' : from)
  })
  const google = async () => { try { unwrap(await authClient.signIn.social({ provider: 'google', callbackURL: '/dashboard' })) } catch { /* surfaced below by server redirect failure */ } }
  return (
    <AuthLayout title="Welcome back!" subtitle="Log in to your Christmas hub.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" error={errors.password} />
        <FestiveButton type="submit" fullWidth disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</FestiveButton>
        <FestiveButton variant="ghost" fullWidth onClick={google}>Continue with Google</FestiveButton>
      </form>
      <FormMsg error={errors.form} />
      <p className="mt-5 text-center font-bold"><Link to="/forgot-password" className="text-lavender">Forgot password?</Link> · <Link to="/signup" className="text-bubblegum">Sign up</Link></p>
    </AuthLayout>
  )
}

export function SignupPage() {
  const nav = useNavigate()
  const { errors, busy, submit } = useAuthForm(['name', 'email', 'password'], async (d) => {
    unwrap(await authClient.signUp.email({ name: d.name.trim(), email: d.email, password: d.password }))
    invalidateAll(); nav('/onboarding')
  })
  return (
    <AuthLayout title="Join the fun!" subtitle="Create your free account.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Display name" name="name" autoComplete="nickname" maxLength={40} error={errors.name} />
        <Field label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
        <Field label="Password" name="password" type="password" autoComplete="new-password" error={errors.password} />
        <FestiveButton type="submit" variant="mint" fullWidth disabled={busy}>{busy ? 'Creating…' : 'Create account'}</FestiveButton>
      </form>
      <FormMsg error={errors.form} />
      <p className="mt-5 text-center font-bold">Have an account? <Link to="/login" className="text-bubblegum">Log in</Link></p>
    </AuthLayout>
  )
}

export function ForgotPasswordPage() {
  const { errors, busy, notice, submit } = useAuthForm(['email'], async (d) => {
    unwrap(await authClient.requestPasswordReset({ email: d.email, redirectTo: `${location.origin}/reset-password` }))
    return 'If an account exists for that email and email delivery is configured, a reset link is on its way.'
  })
  return (
    <AuthLayout title="Lost your password?" subtitle="We'll help you get back in.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Email" name="email" type="email" error={errors.email} />
        <FestiveButton type="submit" variant="lavender" fullWidth disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</FestiveButton>
      </form>
      <FormMsg error={errors.form} notice={notice} />
    </AuthLayout>
  )
}

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const token = params.get('token') ?? ''
  const { errors, busy, submit } = useAuthForm(['password'], async (d) => {
    unwrap(await authClient.resetPassword({ newPassword: d.password, token }))
    nav('/login')
  })
  if (!token) return <div className="mx-auto max-w-xl p-8"><EmptyState emoji="🔗" title="Reset link missing or expired" action={<FestiveButton to="/forgot-password">Request a new link</FestiveButton>} /></div>
  return (
    <AuthLayout title="Choose a new password" subtitle="Make it a good one.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="New password" name="password" type="password" autoComplete="new-password" error={errors.password} />
        <FestiveButton type="submit" variant="lavender" fullWidth disabled={busy}>Save password</FestiveButton>
      </form>
      <FormMsg error={errors.form} />
    </AuthLayout>
  )
}

export function JoinPage() {
  const nav = useNavigate()
  // The token lives in the URL fragment so it is never sent to any server or logged in referrers.
  const initial = new URLSearchParams(location.hash.slice(1)).get('t') ?? ''
  const [token, setToken] = useState(initial)
  const { errors, busy, submit } = useAuthForm([], async (d) => {
    const r = await api<{ groupId: string }>('/invitations/accept', { method: 'POST', body: { token: token.trim(), displayName: d.name?.trim() || undefined } })
    invalidateAll(); nav(`/groups/${r.groupId}`)
  })
  return (
    <AuthLayout title="Join with an invite" subtitle="No account needed. Pick a name and hop in! (Signed-in users can leave the name blank.)">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Invite code" name="code" value={token} onChange={(e) => setToken(e.target.value)} placeholder="From your invitation link" autoComplete="off" />
        <Field label="Your display name" name="name" maxLength={40} />
        <FestiveButton type="submit" variant="sunshine" fullWidth disabled={busy || token.length < 20}>{busy ? 'Joining…' : 'Join group'}</FestiveButton>
      </form>
      <FormMsg error={errors.form} />
    </AuthLayout>
  )
}

export function OnboardingPage() {
  const nav = useNavigate()
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState<string>(AVATARS[0])
  const [interests, setInterests] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const toggle = (i: string) => setInterests((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))
  const titles = ['What should we call you?', 'Pick your avatar', 'What do you love?', 'Ready for the hub!']
  const save = async () => {
    setBusy(true); setError('')
    try { await api('/profile', { method: 'PUT', body: { displayName: name.trim(), avatar, interests } }); invalidateAll(); nav('/dashboard') }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save profile.') } finally { setBusy(false) }
  }
  return (
    <AuthLayout title={titles[step]} subtitle={`Step ${step + 1} of 4`}>
      {step === 0 && <Field label="Display name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />}
      {step === 1 && (
        <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Avatar">
          {AVATARS.map((a) => <button key={a} role="radio" aria-checked={avatar === a} onClick={() => setAvatar(a)} className={`grid h-14 place-items-center rounded-2xl text-3xl ${avatar === a ? 'bg-sunshine ring-4 ring-lavender' : 'bg-cream'}`}>{a}</button>)}
        </div>
      )}
      {step === 2 && (
        <div className="flex flex-wrap gap-2">
          {INTERESTS.map((i) => <button key={i} aria-pressed={interests.includes(i)} onClick={() => toggle(i)} className={`rounded-full px-4 py-2 font-bold ${interests.includes(i) ? 'bg-bubblegum text-white' : 'bg-cream'}`}>{i}</button>)}
        </div>
      )}
      {step === 3 && <p className="text-center"><span className="text-6xl" aria-hidden="true">{avatar}</span><span className="mt-2 block font-bold">Welcome, {name}!</span></p>}
      {error && <p role="alert" className="mt-3 font-bold text-coral">{error}</p>}
      <div className="mt-6 flex justify-between gap-3">
        <FestiveButton variant="ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Back</FestiveButton>
        {step < 3 ? <FestiveButton variant="mint" disabled={step === 0 && !name.trim()} onClick={() => setStep((s) => s + 1)}>Next</FestiveButton> : <FestiveButton disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Enter the hub'}</FestiveButton>}
      </div>
    </AuthLayout>
  )
}

export function ComingSoonPage({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20">
      <EmptyState emoji="🛠️" title={title} text="This page is built in a later milestone." action={<FestiveButton to="/">Back home</FestiveButton>} />
    </div>
  )
}
