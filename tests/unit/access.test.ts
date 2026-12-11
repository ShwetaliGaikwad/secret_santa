import { describe, expect, it } from 'vitest'
import { decideRole } from '../../worker/src/utils/access'

describe('decideRole', () => {
  it('makes the organizer an organizer', () => {
    expect(decideRole('u1', { kind: 'user', userId: 'u1' }, false)).toBe('organizer')
  })
  it('gives members the member role', () => {
    expect(decideRole('u1', { kind: 'user', userId: 'u2' }, true)).toBe('member')
    expect(decideRole('u1', { kind: 'guest', guestSessionId: 'g1' }, true)).toBe('member')
  })
  it('denies outsiders, so unknown and forbidden groups look identical', () => {
    expect(decideRole('u1', { kind: 'user', userId: 'u2' }, false)).toBeNull()
    expect(decideRole('u1', { kind: 'guest', guestSessionId: 'g1' }, false)).toBeNull()
  })
  it('never treats a guest as organizer', () => {
    expect(decideRole('u1', { kind: 'guest', guestSessionId: 'u1' }, false)).toBeNull()
  })
})
