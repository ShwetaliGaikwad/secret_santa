import { describe, expect, it } from 'vitest'
import { acceptInvitationSchema, addMemberSchema, createGroupSchema, exclusionSchema } from '../../worker/src/validation'

const base = { name: 'Office Santa', exchangeDate: '2030-12-24', minBudget: 500, maxBudget: 1500, participants: [], exclusions: [] }

describe('createGroupSchema', () => {
  it('accepts a valid group and applies defaults', () => {
    const r = createGroupSchema.parse(base)
    expect(r.currency).toBe('INR')
    expect(r.description).toBe('')
  })
  it('rejects max below min budget', () => {
    expect(createGroupSchema.safeParse({ ...base, minBudget: 900, maxBudget: 100 }).success).toBe(false)
  })
  it('rejects bad dates, empty names and oversize fields', () => {
    expect(createGroupSchema.safeParse({ ...base, exchangeDate: 'tomorrow' }).success).toBe(false)
    expect(createGroupSchema.safeParse({ ...base, name: '   ' }).success).toBe(false)
    expect(createGroupSchema.safeParse({ ...base, description: 'x'.repeat(501) }).success).toBe(false)
  })
  it('rejects more than 50 participants and unknown currencies', () => {
    const many = Array.from({ length: 51 }, (_, i) => ({ clientId: `c${i}`, name: `P${i}` }))
    expect(createGroupSchema.safeParse({ ...base, participants: many }).success).toBe(false)
    expect(createGroupSchema.safeParse({ ...base, currency: 'XXX' }).success).toBe(false)
  })
})

describe('other schemas', () => {
  it('validates member emails', () => {
    expect(addMemberSchema.safeParse({ name: 'Ann', email: 'nope' }).success).toBe(false)
    expect(addMemberSchema.safeParse({ name: 'Ann', email: 'ann@example.com' }).success).toBe(true)
  })
  it('requires uuids for exclusions', () => {
    expect(exclusionSchema.safeParse({ giverId: '1', receiverId: '2', excluded: true }).success).toBe(false)
  })
  it('rejects short invitation tokens', () => {
    expect(acceptInvitationSchema.safeParse({ token: 'short' }).success).toBe(false)
  })
})
