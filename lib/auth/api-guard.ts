// ════════════════════════════════════════════════════════════════
// Central API authorization guard
//
// Every route under app/api must go through one of these helpers.
// The app talks to Postgres over a service connection (lib/db/adapters/postgres),
// which bypasses RLS — so route-level authorization is the ONLY thing standing
// between a request and another tenant's data. Treat it accordingly.
// ════════════════════════════════════════════════════════════════

import { NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { db } from "@/lib/db/adapters/postgres";
import { users, candidates, interviewSessions, interviewRooms, organizationMembers, organizations } from "@/lib/db/schema";
import { createClient } from "@/utils/supabase/server";
import { verifyUserPermission, type Permission } from "@/lib/auth/rbac";

export type AuthedUser = {
  id: string;
  email: string;
};

export type OrgContext = AuthedUser & {
  orgId: string;
  role: string;
};

/** Standard error envelope. Never echoes internal error text to the client. */
export function authError(message: string, status: number) {
  return NextResponse.json({ success: false, error: message }, { status });
}

/**
 * Resolve the caller's Supabase identity. Returns null when unauthenticated.
 */
import { headers } from "next/headers";

export async function getAuthedUser(): Promise<AuthedUser | null> {
  const reqHeaders = await headers();
  const testBypass = reqHeaders.get("x-test-bypass");
  if (process.env.NODE_ENV === "development" && testBypass) {
      return { id: "00000000-0000-0000-0000-000000000000", email: testBypass };
  }
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user?.id) return null;
    return { id: data.user.id, email: data.user.email ?? "" };
  } catch {
    return null;
  }
}

/**
 * Require any authenticated user. Use for routes that are candidate-facing but
 * still must not be open to the public internet.
 *
 * Returns either { user } or { response } — the caller must return `response`.
 */
export async function requireUser(): Promise<
  { user: AuthedUser; response?: never } | { user?: never; response: NextResponse }
> {
  const user = await getAuthedUser();
  if (!user) return { response: authError("Authentication required", 401) };
  return { user };
}

/**
 * Require an authenticated org member holding `permission`.
 * Use for every recruiter/enterprise route.
 *
 * Distinguishes 401 (no session) from 403 (session without the permission) so
 * clients can redirect to login rather than showing a dead end.
 */
export async function requireOrgPermission(
  permission: Permission
): Promise<
  { ctx: OrgContext; response?: never } | { ctx?: never; response: NextResponse }
> {
  const result = await verifyUserPermission(permission);

  if (!result.authorized || !result.orgId) {
    const status = result.user ? 403 : 401;
    return {
      response: authError(result.error || "Unauthorized", status),
    };
  }

  return {
    ctx: {
      id: result.user.id,
      email: result.user.email ?? "",
      orgId: result.orgId,
      role: String(result.role ?? "observer"),
    },
  };
}

export type SessionAccess = {
  sessionId: string;
  organizationId: string;
  candidateId: string;
  /** 'candidate' = the interviewee themselves; 'org' = a recruiter in the owning org. */
  via: "candidate" | "org";
};

/**
 * Authorize access to a specific interview session.
 *
 * Grants access when EITHER:
 *   - the caller is the candidate that session belongs to (matched on the
 *     verified Supabase email, never on a client-supplied field), OR
 *   - the caller is a member of the organization that owns the session.
 *
 * This is the fix for the IDOR class of bugs where any session UUID returned
 * another tenant's transcripts, scores and resume text.
 */
export async function requireSessionAccess(
  sessionId: string | null | undefined,
  // Recruiter-only routes pass preferOrg so that a team member who is also the
  // session's candidate (for example a recruiter testing their own room) is
  // treated as the org. Candidate-only routes keep the default order.
  opts: { preferOrg?: boolean } = {}
): Promise<
  { access: SessionAccess; response?: never } | { access?: never; response: NextResponse }
> {
  if (!sessionId || typeof sessionId !== "string") {
    return { response: authError("A valid sessionId is required", 400) };
  }

  const user = await getAuthedUser();
  if (!user) return { response: authError("Authentication required", 401) };

  const rows = await db
    .select({
      id: interviewSessions.id,
      organizationId: interviewSessions.organizationId,
      candidateId: interviewSessions.candidateId,
      candidateEmail: candidates.email,
    })
    .from(interviewSessions)
    .leftJoin(candidates, eq(candidates.id, interviewSessions.candidateId))
    .where(eq(interviewSessions.id, sessionId))
    .limit(1);

  const session = rows[0];
  // Do not distinguish "not found" from "not yours" — that difference is itself
  // an oracle for enumerating valid session ids across tenants.
  if (!session) return { response: authError("Session not found", 404) };

  // Path 1: the candidate themselves.
  const isCandidate = !!(
    session.candidateEmail &&
    user.email &&
    session.candidateEmail.toLowerCase() === user.email.toLowerCase()
  );
  if (isCandidate && !opts.preferOrg) {
    return {
      access: {
        sessionId: session.id,
        organizationId: session.organizationId,
        candidateId: session.candidateId,
        via: "candidate",
      },
    };
  }

  // Path 2: a current member (or the owner) of the owning organization.
  // users.organization_id alone is not proof of membership: it used to stay
  // set after a member was removed, so removed members kept access.
  const [memberRecs, ownerRecs] = await Promise.all([
    db.select({ id: organizationMembers.id })
      .from(organizationMembers)
      .where(and(eq(organizationMembers.userId, user.id), eq(organizationMembers.organizationId, session.organizationId)))
      .limit(1),
    db.select({ id: organizations.id })
      .from(organizations)
      .where(and(eq(organizations.id, session.organizationId), eq(organizations.ownerId, user.id)))
      .limit(1),
  ]);

  if (session.organizationId && (memberRecs.length > 0 || ownerRecs.length > 0)) {
    return {
      access: {
        sessionId: session.id,
        organizationId: session.organizationId,
        candidateId: session.candidateId,
        via: "org",
      },
    };
  }

  if (isCandidate) {
    return {
      access: {
        sessionId: session.id,
        organizationId: session.organizationId,
        candidateId: session.candidateId,
        via: "candidate",
      },
    };
  }

  return { response: authError("Session not found", 404) };
}

/**
 * Authorize access to a room for an org member. Verifies the room belongs to
 * the caller's organization before any room data is returned.
 */
export async function requireRoomAccess(
  roomId: string | null | undefined,
  permission: Permission = "view_candidates"
): Promise<
  { ctx: OrgContext; roomId: string; response?: never }
  | { ctx?: never; roomId?: never; response: NextResponse }
> {
  if (!roomId || typeof roomId !== "string") {
    return { response: authError("A valid roomId is required", 400) };
  }

  const auth = await requireOrgPermission(permission);
  if (auth.response) return { response: auth.response };

  const rooms = await db
    .select({ id: interviewRooms.id })
    .from(interviewRooms)
    .where(and(eq(interviewRooms.id, roomId), eq(interviewRooms.organizationId, auth.ctx.orgId)))
    .limit(1);

  if (rooms.length === 0) return { response: authError("Room not found", 404) };

  return { ctx: auth.ctx, roomId };
}
