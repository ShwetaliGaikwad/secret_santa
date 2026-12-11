# Secret Santa Wonderland: application description and acceptance criteria

## Purpose
A company-wide Secret Santa platform. Employees take part through one shared website. There are two role-based experiences. The server decides the role after sign-in; the browser never decides.

### Admin experience
- Secure administrator login (an account, plus a one-time `ADMIN_SETUP_CODE` to claim the single admin seat).
- Import and manage employee names from Excel (preview before saving).
- Generate, reset and hand over individual access codes (shown once, stored only as hashes).
- Manage the event: date, budget, description, joining window, instructions.
- Monitor registrations, last login and activity per participant; search, filter and sort.
- Review submitted messages, personal notes a participant **chose to share**, and gift preferences. Mark read or resolved, and reply.
- Monitor wishlist progress (counts only, never gift-idea text).
- Run the draw securely: validate, then finalize with a typed confirmation. The admin cannot see who got whom.

### Participant experience
- Sign in with the exact employee name and individual access code.
- See event details and the gift budget.
- Use the interactive Secret Santa wheel and reveal **only their own** recipient, privately.
- Keep personal notes; send messages to the organizer; save gift preferences and a wishlist.
- See the recipient's wishlist and preferences where permitted.

## Critical Secret Santa guarantees
The wheel is a visual reveal. The backend is the only authority for assignments.
1. Every participant gives exactly once and receives exactly once.
2. No self-assignment and no duplicate recipient.
3. Both mandatory fixed pairs are enforced (see below).
4. Assignments are generated once, persist, and are never regenerated.
5. Replaying or reloading the wheel never changes a result; the wheel animation always lands on the stored recipient.
6. Each participant sees only their own recipient; the complete mapping never reaches any frontend or public API, and the admin has no endpoint for it.

### Fixed pairs
Four server-only secrets define two fixed giver-to-recipient pairs:
`FIXED_ASSIGNMENT_1_GIVER`, `FIXED_ASSIGNMENT_1_RECIPIENT`, `FIXED_ASSIGNMENT_2_GIVER`, `FIXED_ASSIGNMENT_2_RECIPIENT`.
They stay in the participant pool (they still give and receive like everyone else). They are read only by the API at draw time. Their values never appear in client code, the bundle, API responses, logs, tests or docs. If they cannot be validated against the directory, the draw refuses with a generic error.

## Privacy: three separate note categories
| Category | Who can read it |
|---|---|
| Submitted messages to the organizer | The participant and the admin |
| Personal notes | Only the participant. Sharing sends the admin a **copy**; unshared notes are not reachable by any admin query |
| Gift preferences | The admin, and the assigned giver (unless the owner turns sharing off). The giver never sees an id or the owner's name beyond what the reveal already shows |

Access codes are stored as secure hashes, shown to the admin once, with a 5-attempt / 15-minute lockout. Admin actions are audit-logged by request path, never by body.

## Acceptance checks (all repeatable)
| Check | Command |
|---|---|
| Types, lint, unit and integration tests (PGlite; 132 tests incl. fixed pairs, privacy, IDOR, wheel geometry) | `npm run check` |
| Production build (frontend + Vercel function bundle) | `npm run build` |
| Real bundle smoke test (read-only; self-containment, DB round-trip, authorization, validation, CSRF, headers, rate limit) | `npm run smoke:bundle` |
| Same checks against a real Vercel deployment | `SMOKE_BASE_URL=https://<deployment> npm run smoke:bundle` |
| Environment names present + no secret in the bundle | `npm run check:env -- --file <env file>` |

## Features that need migration 0006
`database/migrations/0006_notes_and_preferences.sql` adds `organizer_messages`, `personal_notes`, `gift_preferences`. Until it is applied to the target database:
- **Unavailable:** messages to the organizer, personal notes, sharing a note, gift preferences, the giver's view of the recipient's preferences, and the admin **Notes & requests** panel.
- **Also affected (important):** the admin **participant directory** (`GET /api/company/admin/employees`) reads those tables for its "messages" and "preferences" columns, so it fails until 0006 exists. **Apply 0006 before deploying this build.**
- **Unaffected:** login, event, wheel, wishlists, draw, reveal, the rest of the admin dashboard.

## Known limits
- The rate limiter is in memory per serverless instance, so limits are not global across instances. Access-code lockout is stored in the database and is global. Put a platform firewall or rate rule in front for stronger protection.
- Sessions and secrets are only as safe as the Vercel project settings; mark all secrets **Sensitive**.
