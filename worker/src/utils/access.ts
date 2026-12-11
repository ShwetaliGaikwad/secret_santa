import { and, eq } from 'drizzle-orm'
import type { Db } from '../db'
import { groupMembers, groups } from '../../../database/schema'

export type Principal =
  | { kind: 'user'; userId: string }
  | { kind: 'guest'; guestSessionId: string }

export type Role = 'organizer' | 'member'

/** Pure decision function so authorization rules are unit-testable. */
export function decideRole(organizerId: string, principal: Principal, hasMembership: boolean): Role | null {
  if (principal.kind === 'user' && principal.userId === organizerId) return 'organizer'
  return hasMembership ? 'member' : null
}

export async function getAccess(db: Db, groupId: string, principal: Principal) {
  const [group] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1)
  if (!group) return null
  const identity = principal.kind === 'user' ? eq(groupMembers.userId, principal.userId) : eq(groupMembers.guestSessionId, principal.guestSessionId)
  const [me] = await db.select().from(groupMembers).where(and(eq(groupMembers.groupId, groupId), identity)).limit(1)
  const role = decideRole(group.organizerId, principal, !!me)
  // Unknown group and "not yours" are indistinguishable to the caller.
  return role ? { group, role, me: me ?? null } : null
}
