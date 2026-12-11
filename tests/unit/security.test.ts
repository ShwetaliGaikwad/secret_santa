import { beforeEach, describe, expect, it } from 'vitest'
import { checkRate, originAllowed, resetRateLimits } from '../../worker/src/middleware/security'

describe('rate limiter', () => {
  beforeEach(resetRateLimits)
  it('allows up to the limit then blocks', () => {
    const t = 1000
    expect([1, 2, 3].map(() => checkRate('k', 3, 60_000, t))).toEqual([true, true, true])
    expect(checkRate('k', 3, 60_000, t)).toBe(false)
  })
  it('resets after the window and isolates keys', () => {
    checkRate('a', 1, 1000, 0); expect(checkRate('a', 1, 1000, 500)).toBe(false)
    expect(checkRate('a', 1, 1000, 1500)).toBe(true)
    expect(checkRate('b', 1, 1000, 0)).toBe(true)
  })
})

describe('originAllowed', () => {
  const app = 'https://santa.example.com'
  it('allows reads from anywhere', () => expect(originAllowed('GET', 'https://evil.com', true, app)).toBe(true))
  it('blocks cross-origin mutations', () => expect(originAllowed('POST', 'https://evil.com', true, app)).toBe(false))
  it('allows same-origin mutations', () => expect(originAllowed('POST', app, true, app)).toBe(true))
  it('blocks cookie-bearing mutations with no Origin', () => expect(originAllowed('POST', undefined, true, app)).toBe(false))
  it('allows cookieless API clients with no Origin', () => expect(originAllowed('POST', undefined, false, app)).toBe(true))
})

import { configProblem, type Env } from '../../worker/src/env'

describe('configProblem', () => {
  const ok: Env = { DATABASE_URL: 'postgres://x', BETTER_AUTH_SECRET: 'q'.repeat(40), BETTER_AUTH_URL: 'https://santa.example.com', ENVIRONMENT: 'production' }
  it('accepts a sound production config', () => expect(configProblem(ok)).toBeNull())
  it('flags missing settings and bad urls', () => {
    expect(configProblem({ ...ok, DATABASE_URL: '' })).toMatch(/missing/)
    expect(configProblem({ ...ok, BETTER_AUTH_URL: 'not a url' })).toMatch(/valid URL/)
  })
  it('rejects weak secrets and http in production only', () => {
    expect(configProblem({ ...ok, BETTER_AUTH_SECRET: 'short' })).toMatch(/weak/)
    expect(configProblem({ ...ok, BETTER_AUTH_SECRET: 'change-me'.padEnd(40, 'x') })).toMatch(/weak/)
    expect(configProblem({ ...ok, BETTER_AUTH_URL: 'http://santa.example.com' })).toMatch(/https/)
    expect(configProblem({ ...ok, ENVIRONMENT: 'development', BETTER_AUTH_SECRET: 'short', BETTER_AUTH_URL: 'http://localhost:5173' })).toBeNull()
  })
})
