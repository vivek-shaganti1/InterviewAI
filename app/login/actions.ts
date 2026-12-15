'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { db } from "@/lib/db/adapters/postgres";
import { organizationMembers, users, organizations } from "@/lib/db/schema";
import { asc, eq } from "drizzle-orm";
import { createAuditLog } from "@/lib/auth/audit";
import { pickActiveMembership } from "@/lib/enterprise/active-org";
import { isCandidateAllowedTarget, isDefaultLanding, safeNextPath } from "@/lib/enterprise/safe-next";
export async function login(formData: FormData) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url || url.includes('placeholder')) {
    return { error: 'Supabase authentication is not configured. Please add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment.' };
  }

  const supabase = await createClient()

  const data = {
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  }
  // Same-origin relative path only (open-redirect safe); null when absent.
  const next = safeNextPath(formData.get('next'), null);
  const explicitNext = next && !isDefaultLanding(next) ? next : null;

  const { error } = await supabase.auth.signInWithPassword(data)

  if (error) {
    return { error: error.message }
  }

  let destination = explicitNext ?? '/enterprise/dashboard';

  // Check if user has an organization
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    // Upsert user to ensure they exist in our users table
    // `user_metadata` is client-writable, so it is only safe as the role for a
    // brand-new row. Overwriting an existing user's role from it on every login
    // let anyone re-promote themselves after being demoted.
    // Admin is only ever given by creating a workspace or by a team invite.
    const metaRole = user.user_metadata?.role || 'candidate';
    const claimedRole = metaRole === 'admin' || metaRole === 'owner' ? 'manager' : metaRole;
    const allowedSelfAssignedRoles = new Set(['candidate', 'manager']);
    const seedRole = allowedSelfAssignedRoles.has(claimedRole) ? claimedRole : 'candidate';

    await db.insert(users).values({
      id: user.id,
      email: user.email!,
      fullName: user.user_metadata?.full_name || '',
      role: seedRole,
    }).onConflictDoUpdate({
      target: users.id,
      set: { email: user.email! }
    });

    // Authoritative role: whatever is persisted server-side, not the JWT claim.
    const persisted = await db.select({ role: users.role, organizationId: users.organizationId }).from(users).where(eq(users.id, user.id)).limit(1);
    const userRole = persisted[0]?.role ?? seedRole;

    if (userRole === 'candidate') {
      revalidatePath('/', 'layout')
      // A candidate following their room link (/join/<code>?token=...) or a
      // team invite signs in and goes straight back to it. Only the recruiter
      // dashboard is off limits.
      if (isCandidateAllowedTarget(explicitNext)) {
        return { redirect: explicitNext! }
      }
      return { redirect: '/login?error=candidate-login-restricted' }
    }

    if (userRole === 'manager' || userRole === 'admin') {
      const memberships = await db.select().from(organizationMembers).where(eq(organizationMembers.userId, user.id));
      let orgId: string | null = pickActiveMembership(memberships, persisted[0]?.organizationId)?.organizationId ?? null;

      if (!orgId) {
        // An owner whose membership row went missing still owns their
        // workspace. Previously this branch created a brand-new
        // "<name> Organization" on every such login, without looking at
        // organizations.owner_id, leaving the user with duplicate orgs.
        const owned = await db.select({ id: organizations.id }).from(organizations)
          .where(eq(organizations.ownerId, user.id))
          .orderBy(asc(organizations.createdAt))
          .limit(1);
        if (owned[0]) {
          orgId = owned[0].id;
          await db.insert(organizationMembers).values({
            organizationId: orgId,
            userId: user.id,
            role: 'admin',
            permissions: ["manage_team", "view_reports", "create_rooms"],
          }).onConflictDoNothing();
          await db.update(users).set({ organizationId: orgId }).where(eq(users.id, user.id));
        }
      }

      if (!orgId && !explicitNext) {
        // No workspace yet: same path as Google sign-in. Onboarding creates
        // the organization with a real name instead of a silent placeholder.
        destination = '/onboarding';
      } else if (!orgId && explicitNext?.startsWith('/enterprise')) {
        destination = '/onboarding';
      }

      await createAuditLog({
        userId: user.id,
        userEmail: user.email,
        organizationId: orgId,
        action: "login",
        targetType: "user",
        targetId: user.id,
        severity: "info",
        metadata: { method: "password" }
      });
    }
  }

  revalidatePath('/', 'layout')
  return { redirect: destination }
}

export async function signup(formData: FormData) {
  const supabase = await createClient()

  const data = {
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  }

  const { error } = await supabase.auth.signUp(data)

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/', 'layout')
  redirect('/enterprise/dashboard')
}

export async function signout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
