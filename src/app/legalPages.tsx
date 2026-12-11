import type { ReactNode } from 'react'

const Page = ({ title, children }: { title: string; children: ReactNode }) => (
  <article className="mx-auto max-w-3xl space-y-4 px-4 py-12 font-semibold text-plum/85">
    <h1 className="text-4xl">{title}</h1>
    {children}
    <p className="rounded-2xl bg-sunshine/30 p-3 text-sm font-bold">This is a plain-language summary of how the app behaves. The operator should have it reviewed for their jurisdiction before a public launch.</p>
  </article>
)
const H = ({ children }: { children: string }) => <h2 className="pt-2 text-2xl">{children}</h2>

export function PrivacyPage() {
  return (
    <Page title="Privacy">
      <H>What we store</H>
      <p>Your account (name, email, sign-in method), your profile (display name, avatar, interests), the groups you organize or join, wishlists, anonymous messages and notifications. Guests get a random session cookie; only a hash of it is stored.</p>
      <H>Who can see what</H>
      <p>Draw results are created and stored on the server. Each person can see only who they are gifting to. The organizer cannot see other people's matches. Emails and exclusion rules are visible to the organizer only. Your Secret Santa is anonymous to you.</p>
      <H>Gift Genie and AI</H>
      <p>The built-in catalogue runs on our server. If you tick the optional AI box, only the interests, styles, colours, things to avoid and budget you typed are sent to Google Gemini. No names, emails or group details are sent.</p>
      <H>Cookies</H>
      <p>Only essential cookies: sign-in session and the guest session. No advertising or analytics cookies.</p>
      <H>Deleting your data</H>
      <p>Organizers can delete a group, which removes its members, draw, wishlists and messages. Ask the operator to delete your account.</p>
    </Page>
  )
}

export function TermsPage() {
  return (
    <Page title="Terms">
      <H>Using the app</H>
      <p>Use Secret Santa Wonderland for friendly gift exchanges. Do not use it to harass people or send unlawful content. Organizers are responsible for inviting only people who agree to take part.</p>
      <H>The draw is final</H>
      <p>Once the organizer runs the draw it cannot be redone, so check participants and rules first.</p>
      <H>Gift ideas</H>
      <p>Gift suggestions are general ideas with rough price estimates, not offers from any shop. AI suggestions may be wrong.</p>
      <H>No warranty</H>
      <p>The service is provided as is. Keep your own record of important details such as the exchange date and location.</p>
    </Page>
  )
}
