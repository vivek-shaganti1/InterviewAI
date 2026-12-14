/**
 * Deterministic active-organization resolution, shared by RBAC
 * (lib/auth/rbac.ts) and the page context (lib/enterprise/org-context.ts) so
 * both always agree on which organization a multi-org user is acting in.
 *
 * Rule:
 *   1. The membership matching users.organization_id (the user's chosen org).
 *   2. Otherwise the oldest membership (created_at, then organization id), so
 *      the answer never depends on row order from the database.
 *   3. Otherwise none; callers may fall back to an owned organization whose
 *      membership row is missing.
 *
 * Pure: no imports, safe for the node test script.
 */
export interface MembershipLike {
  organizationId: string;
  createdAt: Date | string | null;
}

export function pickActiveMembership<T extends MembershipLike>(
  memberships: readonly T[],
  preferredOrgId: string | null | undefined,
): T | null {
  if (memberships.length === 0) return null;
  if (preferredOrgId) {
    const preferred = memberships.find((m) => m.organizationId === preferredOrgId);
    if (preferred) return preferred;
  }
  const time = (m: T) => (m.createdAt ? new Date(m.createdAt).getTime() : 0);
  return [...memberships].sort(
    (a, b) => time(a) - time(b) || (a.organizationId < b.organizationId ? -1 : a.organizationId > b.organizationId ? 1 : 0),
  )[0];
}
