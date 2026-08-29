import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
// The client you created from the Server-Side Auth instructions
import { createClient } from '@/utils/supabase/server'
import { db } from "@/lib/db/adapters/postgres";
import { organizationMembers, users, recruiters } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

/**
 * Only same-origin *paths* are acceptable redirect targets. Without this a
 * crafted `?next=https://evil.com` (or `//evil.com`) turns the post-login
 * redirect into an open redirect — a convincing phishing pivot, because the
 * user has just authenticated.
 */
function safeNextPath(raw: string | null): string {
  const fallback = '/dashboard';
  if (!raw) return fallback;
  // Must be a relative path, and must not be protocol-relative ("//host").
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return fallback;
  return raw;
}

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
  const next = safeNextPath(searchParams.get('next'))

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
        // OAuth cannot carry user_metadata, so the signup page stashes the
        // chosen role in a short-lived cookie. Fall back to user_metadata for
        // the email/password flow, which can set it directly.
        const cookieStore = await cookies();
        const pendingRole = cookieStore.get('iv_pending_role')?.value;

        // Legacy role compatibility mapping
        let userRole = user.user_metadata?.role || pendingRole || 'candidate';
        if (userRole === "owner") userRole = "admin";
        if (userRole === "recruiter") userRole = "manager";
        if (userRole === "viewer") userRole = "candidate";

        const allowedSelfAssignedRoles = new Set(['candidate', 'manager', 'admin']);
        if (!allowedSelfAssignedRoles.has(userRole)) userRole = 'candidate';

        await db.transaction(async (tx) => {
          // IMPORTANT: `role` is set only on INSERT. `user_metadata` is fully
          // client-writable (a user can call supabase.auth.updateUser from the
          // browser console), so updating `users.role` from it on every login
          // would let anyone re-promote themselves after an admin demoted them.
          // Authoritative role resolution lives in organization_members and is
          // done by verifyUserPermission().
          await tx.insert(users).values({
            id: user.id,
            email: user.email!,
            fullName: user.user_metadata?.full_name || '',
            role: userRole,
          }).onConflictDoUpdate({
            target: users.id,
            set: { email: user.email! }
          });

          if (userRole === 'manager') {
            await tx.insert(recruiters).values({
              id: user.id
            }).onConflictDoNothing();
          }
        });

        // Re-read the persisted role rather than trusting the JWT claim.
        const persisted = await db
          .select({ role: users.role })
          .from(users)
          .where(eq(users.id, user.id))
          .limit(1);
        const effectiveRole = persisted[0]?.role ?? userRole;

        if (effectiveRole === 'manager' || effectiveRole === 'admin') {
          const memberships = await db.select().from(organizationMembers).where(eq(organizationMembers.userId, user.id));
          if (memberships.length === 0) {
            redirectUrl = '/onboarding';
          }
        } else if (effectiveRole === 'candidate' && (redirectUrl === '/dashboard' || redirectUrl === '/enterprise/dashboard')) {
          // Candidates should never be sent to recruiter dashboards
          redirectUrl = '/';
        }
      }

      const base = resolveRedirectBase(request, origin);
      const response = NextResponse.redirect(`${base}${redirectUrl}`);
      // One-shot: it has been consumed (or was irrelevant for an existing user).
      response.cookies.set('iv_pending_role', '', { path: '/', maxAge: 0 });
      return response;
    }
  }

  // Log the failure reason only — never the auth code, user id, email, or the
  // full user_metadata blob, all of which previously went to stdout here.
  console.error("[Auth Callback] Exchange failed:", exchangeError?.message || "missing code");

  return NextResponse.redirect(`${origin}/login?error=auth-callback-failed`)
}
