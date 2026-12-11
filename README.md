# Secret Santa Wonderland

React + Vite + Tailwind frontend, Hono on Cloudflare Workers, Neon Postgres via Drizzle, Better Auth.
Status: Milestones 1-3 (foundation, main UI, backend/database/auth). Draw engine, Gift Genie, wishlist,
messaging and notifications UI are later milestones.

> **What the app must do, and how to verify it:** see [docs/APPLICATION.md](docs/APPLICATION.md). Vercel deployment: [DEPLOYMENT.md](DEPLOYMENT.md) section 8.

## Local development
1. `npm install`
2. Create a free Neon project; copy `.dev.vars.example` to `.dev.vars` and fill in `DATABASE_URL`,
   `BETTER_AUTH_SECRET` (e.g. `openssl rand -base64 32`), `BETTER_AUTH_URL=http://localhost:5173`. Keep `ENVIRONMENT=development` in that file: `wrangler.toml` defaults to production.
3. Apply the schema: set `DATABASE_URL` in your shell, then `npm run db:migrate`.
4. Terminal A: `npm run dev:api` (Worker on :8787). Terminal B: `npm run dev` (Vite on :5173, proxies `/api`).

## Checks
`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

## Deploy (Cloudflare Workers)
`wrangler secret put DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (your public origin);
`wrangler.toml` already defaults to production; run `npm run db:migrate` against the production DB, then `npm run deploy`.
Optional: `GOOGLE_CLIENT_ID/SECRET` (Google sign-in), `RESEND_API_KEY` (email), `GEMINI_API_KEY` (optional AI gift ideas; `GEMINI_MODEL` overrides the default model id `gemini-3.8-flash`). Gift Genie works fully without a key using the built-in catalogue.

## Free-tier notes (verify current limits with each provider)
- Workers free plan has a small per-request CPU budget. Better Auth's default scrypt hashing is too heavy, so
  passwords use PBKDF2-SHA256 through native WebCrypto at 100,000 iterations (the Workers maximum), which is
  below current OWASP guidance (600,000). Use a paid plan and a stronger hash if that matters to you.
- The in-memory rate limiter is per isolate and best-effort. Add Cloudflare rate-limiting rules for real protection.
- Without `RESEND_API_KEY` no email is sent; password reset links cannot be delivered.

## Security model (implemented so far)
- Invitation and guest tokens are random 256-bit values; only SHA-256 hashes are stored. The raw invite token is shown once.
- Guest sessions are HttpOnly, SameSite=Lax cookies scoped to `/api`, verified server-side. Guests are keyed by session, not by URL ids.
- Every group endpoint authorizes on the server; non-members get 404, same as a missing group.
- Emails and exclusion rules are organizer-only. Assignment tables exist but no endpoint exposes them.
- Mutations require same-origin requests when cookies are present.

## Known gaps
No integration tests against a live database yet; the group, invitation and guest routes are only covered by unit tests of their building blocks.

## Messaging, notifications and reminders

- Anonymous chat is keyed by the stored assignment. Clients name only their side (`to-recipient` or `from-santa`); the server resolves the other person and never returns member ids, so a giver stays anonymous to their recipient.
- Notifications are in-app only (polled every 30s, no push or websockets). A new message creates at most one unread notice per group and never names the sender.
- The organizer's "Send reminder" is in-app and limited to once per 24 hours. Raw invite tokens are never stored, so no email can carry an invite link; people who have not joined cannot be reached from the app.
- There is no scheduled job yet: reminders are manual. A Cloudflare Cron Trigger could automate them later.

## Deploying

See [DEPLOYMENT.md](DEPLOYMENT.md) for Neon and Cloudflare setup, secrets, the smoke test (`npm run smoke -- <url>`) and rollback. `npm run check` runs typecheck, lint and tests.

## Artwork and licensing

The landing-page Santa, sleigh, reindeer, village, trees, gifts and candy are original vector art written as React SVG components in `src/components/landing/scene/` and `SantaScene.tsx`. No third-party images, Lottie files or fonts-as-art were added, so there are no extra licences to track. Fonts (Fredoka, Nunito) come from Google Fonts under the SIL Open Font License. Icons come from `lucide-react` (ISC).
