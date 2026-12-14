import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/adapters/postgres";
import { organizationMembers, organizations, recruiters, users } from "@/lib/db/schema";
import { teamInvitations, type TeamInvitation } from "@/lib/enterprise/team-invitations";
import {
  evaluateInvite,
  hashInviteToken,
  inviteExpiresAt,
  isWellFormedInviteToken,
  normalizeEmail,
  type InviteRejection,
} from "@/lib/enterprise/invite-token";
import { createAuditLog } from "@/lib/auth/audit";

class SeatLimitError extends Error {
  constructor() {
    super("seat-limit");
  }
}

export interface InvitePreview {
  organizationName: string;
  role: string;
  inviterName: string | null;
  email: string;
  expiresAt: string;
}

export type PreviewResult =
  | { ok: true; invite: InvitePreview }
  | { ok: false; reason: InviteRejection; invite?: InvitePreview };

/** Look an invite up by the hash of its raw token. */
async function findInviteByToken(token: string): Promise<TeamInvitation | null> {
  if (!isWellFormedInviteToken(token)) return null;
  const hash = hashInviteToken(token);
  const rows = await db
    .select()
    .from(teamInvitations)
    .where(sql`${teamInvitations.metadata}->>'tokenHash' = ${hash}`)
    .limit(1);
  return rows[0] ?? null;
}

async function toPreview(invite: TeamInvitation): Promise<InvitePreview> {
  const [orgRows, inviterRows] = await Promise.all([
    db.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, invite.organizationId)).limit(1),
    invite.invitedBy
      ? db.select({ fullName: users.fullName, email: users.email }).from(users).where(eq(users.id, invite.invitedBy)).limit(1)
      : Promise.resolve([] as { fullName: string | null; email: string }[]),
  ]);
  const inviter = inviterRows[0];
  return {
    organizationName: orgRows[0]?.name ?? "an organization",
    role: invite.role,
    inviterName: inviter ? inviter.fullName || inviter.email : null,
    email: invite.email,
    expiresAt: inviteExpiresAt(invite).toISOString(),
  };
}

/** Public preview for the accept page (no sign-in required). */
export async function getInvitePreview(token: string): Promise<PreviewResult> {
  const invite = await findInviteByToken(token);
  const verdict = evaluateInvite(invite, token, null);
  if (!invite) return { ok: false, reason: "invalid" };
  const preview = await toPreview(invite);
  if (!verdict.ok) {
    // Do not reveal who/where for links that were rotated or never existed.
    return verdict.reason === "invalid" ? { ok: false, reason: "invalid" } : { ok: false, reason: verdict.reason, invite: preview };
  }
  return { ok: true, invite: preview };
}

export type AcceptResult =
  | { ok: true; organizationId: string; alreadyMember: boolean }
  | { ok: false; reason: InviteRejection | "seat-limit" | "unauthorized" };

/**
 * Accept an invitation for the signed-in user. Checks token, status, expiry
 * and that the signed-in email matches the invited email; then, atomically:
 * marks the invite accepted (single-use, conditional on still being pending
 * with the same token hash), adds the membership, sets users.organization_id
 * if the user has no organization yet, and makes sure the user can act as a
 * recruiter (users.role, recruiters row).
 */
export async function acceptTeamInvite(
  token: string,
  authUser: { id: string; email?: string | null; user_metadata?: Record<string, unknown> },
): Promise<AcceptResult> {
  if (!authUser?.email) return { ok: false, reason: "unauthorized" };
  const invite = await findInviteByToken(token);
  const verdict = evaluateInvite(invite, token, authUser.email);
  if (!verdict.ok || !invite) return { ok: false, reason: verdict.ok ? "invalid" : verdict.reason };

  const hash = hashInviteToken(token);
  const email = normalizeEmail(authUser.email);

  const result = await db.transaction(async (tx) => {
    // Single-use claim. Only one concurrent request can flip pending -> accepted
    // for this exact token; everyone else sees zero rows.
    const claimed = await tx
      .update(teamInvitations)
      .set({
        status: "accepted",
        acceptedAt: new Date(),
        metadata: sql`coalesce(${teamInvitations.metadata}, '{}'::jsonb) || jsonb_build_object('acceptedBy', ${authUser.id}::text)`,
      })
      .where(
        and(
          eq(teamInvitations.id, invite.id),
          eq(teamInvitations.status, "pending"),
          sql`${teamInvitations.metadata}->>'tokenHash' = ${hash}`,
          sql`lower(${teamInvitations.email}) = ${email}`,
        ),
      )
      .returning({ id: teamInvitations.id });
    if (claimed.length === 0) return { ok: false as const, reason: "already-accepted" as const };

    const [org] = await tx
      .select({ id: organizations.id, maxSeats: organizations.maxSeats })
      .from(organizations)
      .where(eq(organizations.id, invite.organizationId))
      .limit(1);
    if (!org) return { ok: false as const, reason: "invalid" as const };

    // Make sure the users row exists (the auth callback normally creates it,
    // but it tolerates a failed sync).
    const meta = authUser.user_metadata ?? {};
    const fullName = String(meta.full_name || meta.name || "");
    await tx
      .insert(users)
      .values({ id: authUser.id, email: authUser.email!, fullName, role: "manager" })
      .onConflictDoNothing();

    const existing = await tx
      .select({ id: organizationMembers.id })
      .from(organizationMembers)
      .where(and(eq(organizationMembers.organizationId, org.id), eq(organizationMembers.userId, authUser.id)))
      .limit(1);

    if (existing.length === 0) {
      if (org.maxSeats > 0) {
        const [{ count }] = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(organizationMembers)
          .where(eq(organizationMembers.organizationId, org.id));
        if (count >= org.maxSeats) {
          // Throwing rolls back the claim, so the invite stays usable once a
          // seat is freed.
          throw new SeatLimitError();
        }
      }
      await tx
        .insert(organizationMembers)
        .values({ organizationId: org.id, userId: authUser.id, role: invite.role })
        .onConflictDoNothing();
    }

    // Candidate-role accounts become recruiters on joining a team; the
    // invitation (sent by an org admin, accepted from the invited mailbox) is
    // the authorisation. Existing admin/manager roles are left alone.
    await tx
      .update(users)
      .set({
        role: sql`CASE WHEN ${users.role} = 'candidate' THEN 'manager' ELSE ${users.role} END`,
        organizationId: sql`COALESCE(${users.organizationId}, ${org.id}::uuid)`,
      })
      .where(eq(users.id, authUser.id));
    await tx.insert(recruiters).values({ id: authUser.id }).onConflictDoNothing();

    return { ok: true as const, organizationId: org.id, alreadyMember: existing.length > 0 };
  }).catch((err) => {
    if (err instanceof SeatLimitError) return { ok: false as const, reason: "seat-limit" as const };
    throw err;
  });

  if (result.ok) {
    await createAuditLog({
      userId: authUser.id,
      userEmail: authUser.email,
      organizationId: result.organizationId,
      action: "accept_team_invite",
      targetType: "invitation",
      targetId: invite.id,
      severity: "info",
      metadata: { role: invite.role, alreadyMember: result.alreadyMember },
    });
  }
  return result;
}
