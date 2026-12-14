import { cache } from "react";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db/adapters/postgres";
import { organizationMembers, organizations, users } from "@/lib/db/schema";
import { createClient } from "@/utils/supabase/server";
import { pickActiveMembership } from "@/lib/enterprise/active-org";

type UserRow = typeof users.$inferSelect;
type OrgRow = typeof organizations.$inferSelect;

export type OrgContext =
  | { ok: true; authUser: { id: string; email?: string; user_metadata: Record<string, any> }; user: UserRow | null; org: OrgRow; role: string }
  | { ok: false; reason: "unauthorized" | "no-organization"; authUser?: { id: string; email?: string; user_metadata: Record<string, any> }; user?: UserRow | null };

/**
 * Resolve the signed-in recruiter and their organization.
 *
 * Every enterprise page and action used to do this in three or four
 * sequential queries (user row, then membership, then organization), each a
 * full round trip to the database. This does it in one round of parallel
 * queries and is memoised per request with React `cache`, so a page and the
 * helpers it calls share one lookup.
 *
 * Membership wins over users.organization_id, which can be stale. A user in
 * several organizations acts in the one users.organization_id points at, else
 * the oldest membership (see lib/enterprise/active-org.ts, shared with RBAC).
 * An owner whose membership row is missing has it recreated.
 */
export const getOrgContext = cache(async (): Promise<OrgContext> => {
  const supabase = await createClient();
  const { data: { user: authUser } } = await supabase.auth.getUser();
  if (!authUser) return { ok: false, reason: "unauthorized" };

  const [userRows, memberRows, ownedRows] = await Promise.all([
    db.select().from(users).where(eq(users.id, authUser.id)).limit(1),
    db
      .select({ member: organizationMembers, org: organizations })
      .from(organizationMembers)
      .innerJoin(organizations, eq(organizations.id, organizationMembers.organizationId))
      .where(eq(organizationMembers.userId, authUser.id)),
    db.select().from(organizations).where(eq(organizations.ownerId, authUser.id)).orderBy(asc(organizations.createdAt)).limit(1),
  ]);
  const user = userRows[0] ?? null;

  let org: OrgRow | null = null;
  let role = user?.role || "manager";

  const picked = pickActiveMembership(
    memberRows.map((m) => ({ organizationId: m.org.id, createdAt: m.member.createdAt, row: m })),
    user?.organizationId,
  );
  const match = picked?.row;
  if (match) {
    org = match.org;
    role = match.member.role;
  } else if (ownedRows[0]) {
    org = ownedRows[0];
    role = "admin";
    if (user) {
      await db
        .insert(organizationMembers)
        .values({
          organizationId: org.id,
          userId: authUser.id,
          role: "admin",
          permissions: ["manage_team", "view_reports", "create_rooms"],
        })
        .onConflictDoNothing();
    }
  }

  if (!org) return { ok: false, reason: "no-organization", authUser, user };
  if (org.ownerId === authUser.id) role = "admin";

  if (user && user.organizationId !== org.id) {
    await db.update(users).set({ organizationId: org.id }).where(eq(users.id, authUser.id));
  }

  return { ok: true, authUser, user, org, role };
});
