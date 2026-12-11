# Deploying Secret Santa Wonderland

Everything runs on free tiers: **Cloudflare Workers** (API + static site on one origin) and **Neon Postgres**. Email (Resend) and AI (Gemini) are optional.

> Nothing here has been run against your accounts yet. Follow the steps in order and finish with the smoke test.

## 1. Neon database

1. Create a Neon project and a database.
2. Copy the **pooled** connection string (host contains `-pooler`). It must end with `?sslmode=require`.
3. Apply the schema from your machine or CI. Never commit the URL.

```powershell
$env:DATABASE_URL = "postgres://USER:PASS@ep-xxxx-pooler.REGION.aws.neon.tech/neondb?sslmode=require"
npm run db:migrate
```

Migrations live in `database/migrations/` and are committed. After changing `database/schema/`, run `npm run db:generate` and commit the new file. CI fails if the schema and migrations disagree.

Backups: use Neon's point-in-time restore (history window depends on your plan). Test a restore before relying on it.

## 2. Cloudflare Worker

1. `npx wrangler login`
2. Decide the public URL (the default `https://secret-santa-wonderland.<subdomain>.workers.dev`, or a custom domain). It must be **https** and is your `BETTER_AUTH_URL`.
3. Set secrets (each command prompts for the value):

```powershell
npx wrangler secret put DATABASE_URL
npx wrangler secret put BETTER_AUTH_SECRET   # at least 32 random characters
npx wrangler secret put BETTER_AUTH_URL      # e.g. https://santa.example.com
```

Generate a secret: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`

The Worker refuses to serve (503, logged as `[config]`) in production if a setting is missing, `BETTER_AUTH_URL` is not https, or the secret is short or looks like a placeholder.

4. Deploy:

```powershell
npm run deploy
```

`wrangler.toml` defaults to `ENVIRONMENT = "production"`; local development overrides it through `.dev.vars`. Production turns on `Secure` cookies and removes the localhost origin allowance.

## 3. Optional services

| Feature | Secrets | Notes |
| --- | --- | --- |
| Google sign-in | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Authorized redirect URI: `<BETTER_AUTH_URL>/api/auth/callback/google` |
| Password-reset email | `RESEND_API_KEY`, `MAIL_FROM` | Verify your sending domain in Resend first. Without it, reset emails are not sent. |
| AI gift ideas | `GEMINI_API_KEY`, optional `GEMINI_MODEL` | Off unless the user opts in per request. Confirm the model id in Google's docs; it defaults to `gemini-3.8-flash`. |

## 4. Smoke test

```powershell
npm run smoke -- https://your-app-url
```

It checks health, database readiness (`/api/ready`), that the API demands sign-in, that cross-origin writes are blocked, and that the site is served with security headers. All lines must say PASS.

Then do one manual pass: sign up, create a group with 3 people, copy an invite link, join as a guest in a private window, run the draw, reveal the match, send an anonymous message.

## 5. Recommended Cloudflare settings (dashboard)

- **Rate limiting rules** on `/api/auth/*` and `/api/invitations/*`. The in-app limiter is per isolate and only best-effort.
- Turn on **Always Use HTTPS** if you use a custom domain.
- Optionally add Cloudflare **Turnstile** or WAF rules if you see abuse.

## 6. Operations

- **Logs:** `npx wrangler tail`, or the Workers observability tab (enabled in `wrangler.toml`). The app logs problems without secrets, links or personal data.
- **Rollback:** `npx wrangler rollback` returns to the previous Worker version. Migrations are forward-only: write a new migration to undo a schema change, and prefer additive changes.
- **Secrets rotation:** changing `BETTER_AUTH_SECRET` signs everyone out. Guest cookies are unaffected because they are verified against stored hashes.
- **Cost watch:** the Workers free plan has daily request and CPU limits; password hashing was tuned (PBKDF2, 100k iterations) to fit. Check usage after launch.

## 7. Known limits before a public launch

- Reminders are manual and in-app only; no email carries invite links (tokens are stored hashed).
- No scheduled cleanup of expired guest sessions or invitations.
- Password hashing is below OWASP's 600k PBKDF2 guideline because of the Workers CPU cap.
- Integration tests use in-process Postgres (PGlite), not Neon; run the smoke test and a manual pass on your real stack.
- Privacy and Terms pages are summaries and should be reviewed for your jurisdiction.


## 8. Vercel (alternative to Cloudflare Workers)
The same API runs as one Vercel Function. The Cloudflare Worker setup above remains a working fallback.

**How it fits together:** `npm run build` type-checks, builds the Vite frontend into `dist/`, then `scripts/build-api.mjs` bundles `server/vercel.ts` (which wraps the Hono app in `worker/src`) into one self-contained `api/index.js`. `vercel.json` rewrites `/api/*` to that function, falls back to `index.html` for the SPA, and sets security and cache headers. Data stays in Neon Postgres (use the pooled connection string).

**Environment variables (Project Settings, mark secrets Sensitive):**
`DATABASE_URL`, `BETTER_AUTH_SECRET` (32+ random characters), `BETTER_AUTH_URL` (the exact public https origin, no trailing slash), `ADMIN_SETUP_CODE`, `FIXED_ASSIGNMENT_1_GIVER`, `FIXED_ASSIGNMENT_1_RECIPIENT`, `FIXED_ASSIGNMENT_2_GIVER`, `FIXED_ASSIGNMENT_2_RECIPIENT`. Optional: `GEMINI_API_KEY`. `ENVIRONMENT` defaults to `production` on Vercel. Preview deployments get other hostnames, so sign-in there needs `BETTER_AUTH_URL` set for that environment too.

**Order of operations:** 1) apply migration 0006 to the target database (with approval); 2) set the variables; 3) deploy a *preview*; 4) `SMOKE_BASE_URL=<preview> npm run smoke:bundle`; 5) promote to production.

**Before the first deploy:** if Neon *IP Allow* is enabled, serverless functions have no fixed IP and will be refused; disable it or use a Neon-supported alternative.

**Local:** `npm run dev` (frontend) and `npm run dev:api` (the same function on port 8787). Local runs read `.env`, so point `DATABASE_URL` at a Neon development branch, not production.
