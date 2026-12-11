import { describe, expect, it } from 'vitest'
import { describeDbError } from '../../worker/src/utils/dbDiagnostics'

describe('db diagnostics', () => {
  it('classifies without leaking messages, hosts, credentials or stacks', () => {
    const secret = 'postgresql://user:p4ss@ep-host.neon.tech/db'
    const inner = Object.assign(new Error(`password authentication failed for ${secret}`), { code: '28P01' })
    const d = describeDbError(Object.assign(new Error(`Failed query: select ${secret}`), { cause: inner }))
    expect(d.category).toBe('authentication_failure')
    expect(d.code).toBe('28P01')
    const out = JSON.stringify(d)
    expect(out).not.toMatch(/p4ss|ep-host|postgresql|user|select/i)
  })
  it('maps network errors', () => {
    expect(describeDbError(Object.assign(new Error('getaddrinfo ENOTFOUND x'), { code: 'ENOTFOUND' })).category).toBe('dns_failure')
    expect(describeDbError(Object.assign(new Error('x'), { code: 'ECONNREFUSED' })).category).toBe('network_rejection')
    expect(describeDbError(new Error('connection timeout')).category).toBe('connection_timeout')
    expect(describeDbError(new Error('boom')).category).toBe('unknown')
    expect(describeDbError('weird').classes).toEqual([])
  })
  it('does not trust hostile codes or names', () => {
    const e = Object.assign(new Error('x'), { code: 'host=10.0.0.1 secret', name: 'a b c d' })
    const d = describeDbError(e)
    expect(d.code).toBeNull()
    expect(d.classes[0]).toBe('Error')
  })
})
