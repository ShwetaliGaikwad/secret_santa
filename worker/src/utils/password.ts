import { timingSafeEqual } from './tokens'

/**
 * PBKDF2-SHA256 via native WebCrypto. Better Auth's default (scrypt in JS) exceeds the
 * Workers free-plan CPU limit. Workers cap PBKDF2 at 100,000 iterations, which is below
 * current OWASP guidance (600k); see docs/ARCHITECTURE.md for the trade-off.
 */
const ITERATIONS = 100_000
const enc = new TextEncoder()
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

async function derive(password: string, salt: Uint8Array, iterations: number) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, key, 256)
  return new Uint8Array(bits)
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return `pbkdf2$${ITERATIONS}$${b64(salt)}$${b64(await derive(password, salt, ITERATIONS))}`
}

export async function verifyPassword({ hash, password }: { hash: string; password: string }): Promise<boolean> {
  const [scheme, iter, salt, expected] = hash.split('$')
  if (scheme !== 'pbkdf2' || !iter || !salt || !expected) return false
  const actual = b64(await derive(password, unb64(salt), Number(iter)))
  return timingSafeEqual(actual, expected)
}
