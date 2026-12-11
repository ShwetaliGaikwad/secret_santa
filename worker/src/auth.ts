import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import type { Env } from './env'
import { isProd } from './env'
import type { Db } from './db'
import { account, session, user, verification } from '../../database/schema'
import { hashPassword, verifyPassword } from './utils/password'

async function sendEmail(env: Env, to: string, subject: string, html: string) {
  if (!env.RESEND_API_KEY) {
    // Email is optional. Without a provider we log only that nothing was sent (never the link).
    console.warn('[mail] RESEND_API_KEY not set; email not sent:', subject)
    return
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM ?? 'Secret Santa Wonderland <onboarding@resend.dev>', to, subject, html }),
  })
  if (!res.ok) console.error('[mail] send failed with status', res.status)
}

export function createAuth(env: Env, db: Db) {
  const prod = isProd(env)
  const google = env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } }
    : undefined
  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    basePath: '/api/auth',
    trustedOrigins: prod ? [] : ['http://localhost:5173'],
    database: drizzleAdapter(db, { provider: 'pg', schema: { user, session, account, verification } }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      password: { hash: hashPassword, verify: verifyPassword },
      sendResetPassword: async ({ user: u, url }) => {
        await sendEmail(env, u.email, 'Reset your Secret Santa Wonderland password', `<p>Reset your password: <a href="${url}">${url}</a></p><p>If you did not ask for this, ignore this email.</p>`)
      },
    },
    socialProviders: google,
    session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
    advanced: { useSecureCookies: prod, defaultCookieAttributes: { httpOnly: true, sameSite: 'lax', secure: prod } },
  })
}
