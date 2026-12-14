import { db } from "@/lib/db/adapters/postgres";
import { users, organizationMembers, organizations } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { createClient } from "@/utils/supabase/server";
import { asc } from "drizzle-orm";
import { pickActiveMembership } from "@/lib/enterprise/active-org";

export type EnterpriseRole = 'admin' | 'recruiter' | 'hiring_manager' | 'observer';

export type Permission =
  | 'view_dashboard'
  | 'view_candidates'
  | 'invite_candidate'
  | 'create_room'
  | 'delete_room'
  | 'view_reports'
  | 'export_data'
  | 'override_score'
  | 'manage_team'
  | 'manage_settings'
  | 'view_audit_logs'
  | 'update_memories';

export const ROLE_PERMISSIONS: Record<EnterpriseRole, Permission[]> = {
  admin: [
    'view_dashboard',
    'view_candidates',
    'invite_candidate',
    'create_room',
    'delete_room',
    'view_reports',
    'export_data',
    'override_score',
    'manage_team',
    'manage_settings',
    'view_audit_logs',
    'update_memories'
  ],
  recruiter: [
    'view_dashboard',
    'view_candidates',
    'invite_candidate',
    'create_room',
    'view_reports',
    'export_data',
    'override_score',
    'update_memories'
  ],
  hiring_manager: [
    'view_dashboard',
    'view_candidates',
    'invite_candidate',
    'create_room',
    'view_reports'
  ],
  observer: [
    'view_dashboard',
    'view_candidates',
    'view_reports'
  ]
};

export function hasPermission(role: EnterpriseRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) || false;
}

/**
 * Server Action/API Helper to verify user has specific permission.
 * Resolves user from Supabase auth, looks up database role, and verifies permissions.
 */
// NOTE: a `mockUserOverride` escape hatch previously lived here. It was
// module-global mutable state in a long-lived server process, so anything that
// set it silently impersonated that identity for every concurrent request,
// process-wide. It has been removed — tests must go through real Supabase
// sessions rather than a production auth bypass.

export async function verifyUserPermission(permission: Permission) {
  try {
    const supabase = await createClient();
    const res = await supabase.auth.getUser();
    const user: any = res.data.user;

    if (!user) {
      return { authorized: false, error: 'Unauthorized', user: null, orgId: null, role: null };
    }

    const dbClient = db!;
    const userRecs = await dbClient.select().from(users).where(eq(users.id, user.id)).limit(1);
    let userRec = userRecs[0];
    if (!userRec) {
      return { authorized: false, error: 'Unauthorized', user: null, orgId: null, role: null };
    }

    // Active-org resolution shared with getOrgContext (lib/enterprise/active-org.ts):
    // the membership matching users.organization_id, else the oldest
    // membership. Previously this trusted users.organization_id first and
    // getOrgContext trusted memberships first, so the two could disagree for
    // a user in several organizations (or with a stale organization_id).
    const allMemberships = await dbClient.select().from(organizationMembers)
      .where(eq(organizationMembers.userId, user.id));
    const activeMembership = pickActiveMembership(allMemberships, userRec.organizationId);

    let orgId: string | null = activeMembership?.organizationId ?? null;
    let memberRole: string | null = activeMembership?.role ?? null;

    if (!orgId) {
      // An owner whose membership row is missing still owns the workspace
      // (getOrgContext repairs the row on the next page load).
      const owned = await dbClient.select({ id: organizations.id }).from(organizations)
        .where(eq(organizations.ownerId, user.id))
        .orderBy(asc(organizations.createdAt))
        .limit(1);
      if (owned.length > 0) {
        orgId = owned[0].id;
        memberRole = 'admin';
      }
    }

    if (!orgId || !memberRole) {
      return { authorized: false, error: 'No organization configured', user, orgId: null, role: null };
    }

    if (userRec.organizationId !== orgId) {
      await dbClient.update(users).set({ organizationId: orgId }).where(eq(users.id, user.id));
    }

    let roleStr = memberRole.toLowerCase() as EnterpriseRole;
    
    // Normalize role string (e.g. legacy manager -> recruiter)
    if (roleStr === 'manager' as any) {
      roleStr = 'recruiter';
    }

    // Verify org owner is always admin
    const orgs = await dbClient.select().from(organizations).where(eq(organizations.id, orgId)).limit(1);
    if (orgs.length > 0 && orgs[0].ownerId === user.id) {
      roleStr = 'admin';
    }

    if (!hasPermission(roleStr, permission)) {
      return { 
        authorized: false, 
        error: `Access Denied: Role "${roleStr}" lacks "${permission}" permission`, 
        user, 
        orgId, 
        role: roleStr 
      };
    }

    return { 
      authorized: true, 
      user, 
      orgId, 
      role: roleStr, 
      userEmail: user.email 
    };
  } catch (err: any) {
    console.error(`Permission check error for ${permission}:`, err);
    return { authorized: false, error: err.message || 'Permission check failed', user: null, orgId: null, role: null };
  }
}
