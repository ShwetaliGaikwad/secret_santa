export const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/#how-it-works', label: 'How it works' },
  { to: '/#genie', label: 'Gift Genie' },
  { to: '/#faq', label: 'FAQ' },
] as const

export const FAQ = [
  { q: 'Is Secret Santa Wonderland free?', a: 'Yes. Every core feature runs on free-tier infrastructure. Optional AI and email services are never required, and free-tier quotas are documented in the README.' },
  { q: 'Can the organizer see who has whom?', a: 'No. Each participant can retrieve only their own assignment. The organizer does not automatically see the full list.' },
  { q: 'Does the spinning wheel pick my match?', a: 'No. The server computes and stores assignments first. The wheel and gift box only visualize that stored result, so spinning again never changes it.' },
  { q: 'Do my friends need an account?', a: 'No. Guests can join through a secure invitation link without creating a permanent account.' },
  { q: 'What if the matching is impossible?', a: 'The draw detects impossible exclusion rules and refuses to save anything, so a failed draw never leaves partial results.' },
] as const

export const STEPS = [
  { title: 'Create a group', text: 'Set the date, budget and rules for your Christmas event.', color: 'bg-bubblegum', emoji: '🎄' },
  { title: 'Invite friends', text: 'Share a magic link or invite by email. Guests welcome!', color: 'bg-mint', emoji: '💌' },
  { title: 'Draw & reveal', text: 'Spin the wheel and open your gift box to meet your match.', color: 'bg-lavender', emoji: '🎁' },
  { title: 'Gift & chat', text: 'Browse wishlists, ask the Genie and send anonymous hints.', color: 'bg-sunshine', emoji: '🧞' },
] as const

export const AVATARS = ['🎅', '🧝', '🦌', '⛄', '🍪', '🎄', '🍬', '⭐', '🧦', '🔔'] as const
export const INTERESTS = ['Books', 'Gaming', 'Cooking', 'Fitness', 'Music', 'Art & craft', 'Tech', 'Travel', 'Fashion', 'Plants', 'Movies', 'Board games'] as const
