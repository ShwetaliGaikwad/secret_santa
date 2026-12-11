import { describe, expect, it } from 'vitest'
import { randomToken, sha256Hex, timingSafeEqual } from '../../worker/src/utils/tokens'
import { hashPassword, verifyPassword } from '../../worker/src/utils/password'

describe('tokens', () => {
  it('generates unique url-safe tokens', () => {
    const a = randomToken(); const b = randomToken()
    expect(a).not.toBe(b)
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/)
  })
  it('hashes deterministically and never returns the raw token', async () => {
    const h = await sha256Hex('secret')
    expect(h).toHaveLength(64)
    expect(h).toBe(await sha256Hex('secret'))
    expect(h).not.toContain('secret')
  })
  it('compares in a length-safe way', () => {
    expect(timingSafeEqual('abc', 'abc')).toBe(true)
    expect(timingSafeEqual('abc', 'abd')).toBe(false)
    expect(timingSafeEqual('abc', 'abcd')).toBe(false)
  })
})

describe('password hashing', () => {
  it('verifies the right password and rejects wrong or malformed hashes', async () => {
    const hash = await hashPassword('correct horse battery')
    expect(hash.startsWith('pbkdf2$100000$')).toBe(true)
    expect(await verifyPassword({ hash, password: 'correct horse battery' })).toBe(true)
    expect(await verifyPassword({ hash, password: 'wrong' })).toBe(false)
    expect(await verifyPassword({ hash: 'garbage', password: 'x' })).toBe(false)
  })
  it('salts every hash', async () => {
    expect(await hashPassword('same')).not.toBe(await hashPassword('same'))
  })
})
