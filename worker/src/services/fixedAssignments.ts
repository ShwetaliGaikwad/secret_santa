/**
 * Fixed Secret Santa pairs. The rules come from protected server-side secrets and are used ONLY inside the draw
 * service. This module never logs a name, never returns a name, and reports a failure as a plain `null` so callers
 * can only say "could not be validated".
 */
import type { Env } from '../env'

export interface FixedRule { giver: string; recipient: string }

/** Names compare case-insensitively with collapsed whitespace; spelling otherwise must match exactly. */
export const normName = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()

/** Reads the configured rules. Returns [] when none are configured; a half-configured rule is surfaced as null. */
export function fixedRulesFromEnv(env: Env): FixedRule[] | null {
  const raw: [string | undefined, string | undefined][] = [
    [env.FIXED_ASSIGNMENT_1_GIVER, env.FIXED_ASSIGNMENT_1_RECIPIENT],
    [env.FIXED_ASSIGNMENT_2_GIVER, env.FIXED_ASSIGNMENT_2_RECIPIENT],
  ]
  const rules: FixedRule[] = []
  for (const [g, r] of raw) {
    const hasG = !!g?.trim(), hasR = !!r?.trim()
    if (hasG !== hasR) return null
    if (hasG && hasR) rules.push({ giver: g!.trim(), recipient: r!.trim() })
  }
  return rules
}

/**
 * Resolves rules to member ids. Every name must exist in the official directory AND be a participant, the giver and
 * recipient must differ, and no person may appear twice on the same side. Any failure returns null.
 */
export function resolveFixedPairs(
  rules: readonly FixedRule[],
  directory: readonly { name: string }[],
  members: readonly { id: string; displayName: string }[],
): { giverId: string; receiverId: string }[] | null {
  if (rules.length === 0) return null // the company event must have its fixed rules configured: never skipped silently
  const inDir = new Set(directory.map((d) => normName(d.name)))
  const byName = new Map(members.map((m) => [normName(m.displayName), m.id]))
  const out: { giverId: string; receiverId: string }[] = []
  for (const r of rules) {
    const g = normName(r.giver), rc = normName(r.recipient)
    if (g === rc || !inDir.has(g) || !inDir.has(rc)) return null
    const gid = byName.get(g), rid = byName.get(rc)
    if (!gid || !rid || gid === rid) return null
    out.push({ giverId: gid, receiverId: rid })
  }
  if (new Set(out.map((p) => p.giverId)).size !== out.length || new Set(out.map((p) => p.receiverId)).size !== out.length) return null
  return out
}
