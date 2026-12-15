import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
// The client you created from the Server-Side Auth instructions
import { createClient } from '@/utils/supabase/server'
import { db } from "@/lib/db/adapters/postgres";
import { organizationMembers, organizations, users, recruiters } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import {
  safeNextPath,
  isDefaultLanding,
  isCandidateJoinPath,
  isTeamInvitePath,
} from "@/lib/enterprise/safe-next";
import { pickActiveMembership } from "@/lib/enterprise/active-org";

// Same-origin path validation lives in lib/enterprise/safe-next.ts (shared
// with password login and covered by lib/enterprise/__tests__/team-auth.test.mjs). It
// rejects absolute URLs, "//host", "/\\host" and control characters, which
// would otherwise make the post-login redirect an open redirect.

/**
 * `x-forwarded-host` is client-supplied at the edge of many proxy setups, so
 * building the final redirect from it unvalidated lets an attacker land a
 * freshly-authenticated user on their own host. Only honour it when it matches
 * the host we actually serve from.
 */
function resolveRedirectBase(request: Request, origin: string): string {
  if (process.env.NODE_ENV === 'development') return origin;

  const forwardedHost = request.headers.get('x-forwarded-host');
  if (!forwardedHost) return origin;

  const allowedHosts = new Set<string>();
  try {
    if (process.env.NEXT_PUBLIC_APP_URL) {
      allowedHosts.add(new URL(process.env.NEXT_PUBLIC_APP_URL).host);
    }
  } catch {
    // Malformed NEXT_PUBLIC_APP_URL — fall through to the request origin.
  }
  try {
    allowedHosts.add(new URL(origin).host);
  } catch {
    // ignore
  }

  return allowedHosts.has(forwardedHost) ? `https://${forwardedHost}` : origin;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = safeNextPath(searchParams.get('next'), '/dashboard')

  // Google can bounce the user back with an error and no code at all (consent
  // denied, redirect_uri mismatch, provider misconfiguration). That previously
  // fell through to "missing code" and told the user nothing useful.
  const providerError = searchParams.get('error')
  if (providerError) {
    console.error(
      "[Auth Callback] Provider returned an error:",
      providerError,
      searchParams.get('error_description') || ''
    );
    return NextResponse.redirect(
      `${origin}/login?error=oauth-provider&detail=${encodeURIComponent(providerError)}`
    );
  }

  let exchangeError: any = null;
  let sessionData: any = null;

  if (code) {
    const supabase = await createClient()
    const res = await supabase.auth.exchangeCodeForSession(code)
    exchangeError = res.error;
    sessionData = res.data;

    if (!exchangeError) {
      // Check if user has an organization
      const { data: { user } } = await supabase.auth.getUser();
      let redirectUrl = next;
      if (user) {
        // The session is already established at this point. If syncing our own
        // tables fails (pool saturated, statement timeout), the route used to
        // throw a 500, the session cookie never reached the browser and the
        // user had to sign in a second time. Log it and continue instead: the
        // enterprise layout repeats the sync on its first load.
        try {
          // OAuth cannot carry user_metadata, so the signup page stashes the
          // chosen role in a short-lived cookie. Fall back to user_metadata for
          // the email/password flow, which can set it directly.
          //
          // The hint is ignored when the user is heading to a candidate room
          // (/join/...) or a team invite: a candidate following their
          // interview link used to pick up the recruiter login page's
          // `iv_pending_role=manager`, get promoted to manager and be sent to
          // /onboarding instead of their interview.
          const isJoinFlow = isCandidateJoinPath(next);
          const isInviteFlow = isTeamInvitePath(next);
          const cookieStore = await cookies();
          const rawPendingRole = cookieStore.get('iv_pending_role')?.value;
          const pendingRole = isJoinFlow || isInviteFlow ? undefined : rawPendingRole;

          // Check if user already exists in DB
          const existingUsers = await db
            .select()
            .from(users)
            .where(eq(users.id, user.id))
            .limit(1);
          const existingUser = existingUsers[0];

          const normalizeRole = (r: unknown): string | undefined => {
            if (typeof r !== 'string') return undefined;
            // Admin is only ever given by creating a workspace or by a team invite.
            if (r === 'owner' || r === 'admin' || r === 'recruiter') return 'manager';
            if (r === 'viewer') return 'candidate';
            return r;
          };
          const allowedSelfAssignedRoles = new Set(['candidate', 'manager']);

          let userRole: string;
          if (existingUser) {
            // The persisted role is authoritative. user_metadata is
            // client-writable and must not re-role an existing account.
            userRole = existingUser.role;
            // Deliberate recruiter sign-in (login/signup page, not a room link)
            // by a candidate account that has no workspace yet.
            if (existingUser.role === 'candidate' && pendingRole === 'manager' && !existingUser.organizationId) {
              userRole = 'manager';
            }
          } else {
            const claim =
              normalizeRole(user.user_metadata?.role) ??
              normalizeRole(pendingRole) ??
              (isJoinFlow ? 'candidate' : 'manager');
            userRole = allowedSelfAssignedRoles.has(claim) ? claim : (isJoinFlow ? 'candidate' : 'manager');
          }

          const fullName = user.user_metadata?.full_name || user.user_metadata?.name || existingUser?.fullName || '';
          const avatarUrl = user.user_metadata?.avatar_url || user.user_metadata?.picture || existingUser?.avatarUrl || null;

          await db.transaction(async (tx) => {
            await tx.insert(users).values({
              id: user.id,
              email: user.email!,
              fullName,
              avatarUrl,
              role: userRole,
            }).onConflictDoUpdate({
              target: users.id,
              set: {
                email: user.email!,
                fullName: sql`COALESCE(NULLIF(${users.fullName}, ''), ${fullName})`,
                avatarUrl: sql`COALESCE(${users.avatarUrl}, ${avatarUrl})`,
                role: userRole,
              }
            });

            if (userRole === 'manager' || userRole === 'admin') {
              await tx.insert(recruiters).values({
                id: user.id
              }).onConflictDoNothing();
            }
          });

          // Re-read memberships and organization
          const memberships = await db.select().from(organizationMembers).where(eq(organizationMembers.userId, user.id));
          // An owner whose membership row is missing still has a workspace;
          // the enterprise layout repairs the row. Do not send them to
          // onboarding, which would create a second organization.
          const ownedOrgs = memberships.length === 0
            ? await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.ownerId, user.id)).limit(1)
            : [];
          const hasWorkspace = memberships.length > 0 || ownedOrgs.length > 0;
          // Keep the user's chosen active org; only repair it when it no
          // longer points at one of their memberships (same rule as RBAC).
          const active = pickActiveMembership(memberships, existingUser?.organizationId);
          if (active && active.organizationId !== existingUser?.organizationId) {
            await db.update(users).set({ organizationId: active.organizationId }).where(eq(users.id, user.id));
          }

          // An explicit destination (password reset's /update-password, a
          // /join room link, a team invite, a deep link) is honoured as is.
          // Only the generic landings are replaced by a role-specific one.
          const explicitTarget = !isDefaultLanding(redirectUrl);
          if (userRole === 'manager' || userRole === 'admin') {
            if (explicitTarget) {
              if (!hasWorkspace && redirectUrl.startsWith('/enterprise')) redirectUrl = '/onboarding';
            } else {
              redirectUrl = hasWorkspace ? '/enterprise/dashboard' : '/onboarding';
            }
          } else if (!explicitTarget) {
            redirectUrl = hasWorkspace ? '/enterprise/dashboard' : '/';
          }
        } catch (syncErr: any) {
          console.error("[Auth Callback] Profile sync failed:", syncErr?.message || syncErr);
          if (redirectUrl === '/' || redirectUrl === '/login' || redirectUrl === '/dashboard') {
            redirectUrl = '/enterprise/dashboard';
          }
        }
      }

      const base = resolveRedirectBase(request, origin);
      const response = NextResponse.redirect(`${base}${redirectUrl}`);
      // One-shot: it has been consumed (or was irrelevant for an existing user).
      response.cookies.set('iv_pending_role', '', { path: '/', maxAge: 0 });
      return response;
    }
  }

  // A second hit on the same callback (browser retry, back button, a code
  // already consumed) fails the exchange even though the first one signed the
  // user in. If a valid session exists, continue instead of showing an error.
  try {
    const supabase = await createClient()
    const { data: { user: existing } } = await supabase.auth.getUser()
    if (existing) {
      const target = isDefaultLanding(next) ? '/enterprise/dashboard' : next
      return NextResponse.redirect(`${resolveRedirectBase(request, origin)}${target}`)
    }
  } catch {
    // fall through to the error redirect
  }

  // Log the failure reason only — never the auth code, user id, email, or the
  // full user_metadata blob, all of which previously went to stdout here.
  console.error("[Auth Callback] Exchange failed:", exchangeError?.message || "missing code");

  return NextResponse.redirect(`${origin}/login?error=auth-callback-failed`)
}
