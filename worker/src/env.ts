export interface Env {
  DATABASE_URL: string
  BETTER_AUTH_SECRET: string
  /** Public origin of the app, e.g. https://santa.example.workers.dev (no trailing slash). */
  BETTER_AUTH_URL: string
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  RESEND_API_KEY?: string
  MAIL_FROM?: string
  GEMINI_API_KEY?: string
  /** Overrides the default Gemini model id. */
  GEMINI_MODEL?: string
  ENVIRONMENT?: string
  /** One-time code that lets the first administrator create the admin account. Server-side secret only. */
  ADMIN_SETUP_CODE?: string
  /** Fixed Secret Santa pairs. Server-side secrets only: never in wrangler.toml, the bundle or any response. */
  FIXED_ASSIGNMENT_1_GIVER?: string
  FIXED_ASSIGNMENT_1_RECIPIENT?: string
  FIXED_ASSIGNMENT_2_GIVER?: string
  FIXED_ASSIGNMENT_2_RECIPIENT?: string
}
export const isProd = (env: Env) => env.ENVIRONMENT === 'production'

/** Returns a description of what is wrong with the configuration, or null when it is safe to serve. */
export function configProblem(env: Env): string | null {
  if (!env.DATABASE_URL || !env.BETTER_AUTH_SECRET || !env.BETTER_AUTH_URL) return 'missing required settings'
  try { new URL(env.BETTER_AUTH_URL) } catch { return 'BETTER_AUTH_URL is not a valid URL' }
  if (isProd(env)) {
    if (!env.BETTER_AUTH_URL.startsWith('https://')) return 'BETTER_AUTH_URL must be https in production'
    if (env.BETTER_AUTH_SECRET.length < 32 || /change-me|generate-with|secret/i.test(env.BETTER_AUTH_SECRET)) return 'BETTER_AUTH_SECRET is too weak for production'
  }
  return null
}
