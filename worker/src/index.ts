import { Hono } from 'hono'
import { sql } from 'drizzle-orm'
import { bodyLimit } from 'hono/body-limit'
import { secureHeaders } from 'hono/secure-headers'
import type { AppEnv } from './middleware/context'
import { resolvePrincipal, withContext } from './middleware/context'
import { errorHandler } from './middleware/errors'
import { csrfGuard, rateLimit } from './middleware/security'
import { logDbFailure } from './utils/dbDiagnostics'
import notesRoutes from './routes/notes'
import companyRoutes from './routes/company'
import drawRoutes from './routes/draw'
import eventRoutes from './routes/events'
import genieRoutes from './routes/genie'
import groupRoutes from './routes/groups'
import invitationRoutes from './routes/invitations'
import meRoutes from './routes/me'
import messageRoutes from './routes/messages'
import notificationRoutes from './routes/notifications'
import shopRoutes from './routes/shop'
import wishlistRoutes from './routes/wishlist'

const app = new Hono<AppEnv>()

app.use('*', secureHeaders())
app.use('/api/*', async (c, next) => { await next(); if (!c.res.headers.has('Cache-Control')) c.header('Cache-Control', 'no-store') }) // never let a browser or proxy reuse API data
app.use('/api/*', csrfGuard)
// Every legitimate payload here is tiny; reject anything large before parsing it.
app.use('/api/*', bodyLimit({ maxSize: 64 * 1024, onError: (c) => c.json({ error: 'Request too large.' }, 413) }))
app.use('/api/*', withContext)
app.use('/api/auth/*', rateLimit('auth', 30))
app.on(['GET', 'POST'], '/api/auth/*', (c) => c.var.auth.handler(c.req.raw))

app.use('/api/*', resolvePrincipal)
app.use('/api/*', rateLimit('api', 240))
app.use('/api/invitations/*', rateLimit('invite', 20))
app.use('/api/groups/:id/draw', rateLimit('draw', 10))
app.use('/api/gift-genie/*', rateLimit('genie', 20))
app.use('/api/groups/:id/messages', rateLimit('message', 30))
app.use('/api/groups/:id/organizer-messages', rateLimit('organizer-message', 20))
app.use('/api/company/join', rateLimit('company-join', 10))
app.use('/api/company/roster', rateLimit('company-roster', 30))
app.use('/api/company/wheel', rateLimit('company-wheel', 60))
app.use('/api/company/admin/claim', rateLimit('admin-claim', 5, 300_000))
app.route('/api/company', companyRoutes)
app.route('/api', meRoutes)
app.route('/api/groups', groupRoutes)
app.route('/api/groups', drawRoutes)
app.route('/api/groups', wishlistRoutes)
app.route('/api/groups', notesRoutes)
app.route('/api/groups', messageRoutes)
app.route('/api/groups', eventRoutes)
app.route('/api/notifications', notificationRoutes)
app.route('/api/gift-genie', genieRoutes)
app.route('/api/shop', shopRoutes)
app.route('/api/invitations', invitationRoutes)
app.get('/api/health', (c) => c.json({ ok: true }))
// Readiness: proves the database is reachable. Reveals nothing beyond ok/not ok.
app.get('/api/ready', async (c) => {
  try { await c.var.db.execute(sql`select 1`); return c.json({ ok: true }) } catch (e) { logDbFailure('ready', e); return c.json({ ok: false }, 503) }
})

app.onError(errorHandler)
app.notFound((c) => c.json({ error: 'Not found.' }, 404))

export default app
export type AppType = typeof app
