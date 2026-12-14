'use server'

import { db } from "@/lib/db/adapters/postgres";
import { users, organizationMembers, organizations, candidates } from "@/lib/db/schema";
import { eq, and, asc, ne, sql } from "drizzle-orm";
import { sendOrganizationInviteEmail } from "@/lib/email/resend";
import { createClient } from "@/utils/supabase/server";
import { teamInvitations, type TeamInvitation } from "@/lib/enterprise/team-invitations";
import { getOrgContext } from "@/lib/enterprise/org-context";
import { verifyUserPermission } from "@/lib/auth/rbac";
import { createAuditLog } from "@/lib/auth/audit";
import { pickActiveMembership } from "@/lib/enterprise/active-org";
import { isUniqueViolation } from "@/lib/enterprise/room-config";
import {
  INVITE_TTL_DAYS,
  buildInviteLink,
  buildInviteMetadata,
  generateInviteToken,
  hashInviteToken,
  inviteExpiresAt,
  isInvitableRole,
  isPlausibleEmail,
  normalizeEmail,
  type InviteMetadata,
} from "@/lib/enterprise/invite-token";

/*
 * Team management server actions.
 *
 * Invariants enforced here:
 *  - Every invite, existing account or not, is a pending team_invitations row
 *    that the invitee must accept from the invited mailbox (see
 *    lib/enterprise/team-invite-service.ts). Membership is never granted
 *    directly, so an admin cannot silently pull someone into an org.
 *  - Invite links carry a random 32-byte token; only its SHA-256 hash is
 *    stored (team_invitations.metadata.tokenHash). Resend rotates it.
 *  - Only admins (manage_team) change roles, invite, revoke or remove.
 *  - Nobody changes their own role. The owner cannot be demoted or removed,
 *    and the last admin cannot be demoted or removed. The owner counts as an
 *    admin whatever their membership row says.
 *  - Every mutation writes an audit log entry.
 */

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  manager: "Recruiter",
  recruiter: "Recruiter",
  hiring_manager: "Hiring Manager",
  observer: "Observer",
};

function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role;
}

function toIso(d: Date | string | null | undefined): string {
  if (!d) return new Date().toISOString();
  return (typeof d === "string" ? new Date(d) : d).toISOString();
}

async function loadOrg(orgId: string) {
  const rows = await db.select().from(organizations).where(eq(organizations.id, orgId)).limit(1);
  return rows[0] ?? null;
}

async function loadMembers(orgId: string) {
  return db
    .select({
      id: organizationMembers.id,
      role: organizationMembers.role,
      userId: organizationMembers.userId,
      createdAt: organizationMembers.createdAt,
      name: users.fullName,
      email: users.email,
    })
    .from(organizationMembers)
    .innerJoin(users, eq(organizationMembers.userId, users.id))
    .where(eq(organizationMembers.organizationId, orgId))
    .orderBy(asc(organizationMembers.createdAt));
}

function isAdminMember(m: { role: string; userId: string }, ownerId: string | null) {
  return m.role === "admin" || (!!ownerId && m.userId === ownerId);
}

function countAdmins(members: { role: string; userId: string }[], ownerId: string | null) {
  return members.filter((m) => isAdminMember(m, ownerId)).length;
}

function isInviteLive(inv: TeamInvitation, now = new Date()) {
  return inv.status === "pending" && inviteExpiresAt(inv).getTime() > now.getTime();
}

function appBaseUrl(): string {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!baseUrl) throw new Error("NEXT_PUBLIC_APP_URL is not set");
  return baseUrl;
}

/**
 * Rotate the invite's token (invalidating any earlier link), reset its
 * expiry and email the new link. Returns the link so the admin can copy it
 * if email delivery is not configured. The raw token is never logged.
 */
async function issueInviteLink(
  invite: TeamInvitation,
  org: { id: string; name: string },
  invitedBy: string | null,
  role: string,
) {
  const token = generateInviteToken();
  const now = new Date();
  const metadata = buildInviteMetadata(invite.metadata, hashInviteToken(token), now);
  await db
    .update(teamInvitations)
    .set({ role, status: "pending", acceptedAt: null, invitedBy, metadata, createdAt: now })
    .where(eq(teamInvitations.id, invite.id));

  const inviteLink = buildInviteLink(appBaseUrl(), token);
  let emailSent = true;
  try {
    const emailResult = await sendOrganizationInviteEmail(invite.email, roleLabel(role), org.name, inviteLink, org.id);
    if (!emailResult.success) {
      emailSent = false;
      console.error("[Email Error] Failed to send team invitation email:", emailResult.error);
    }
  } catch (emailErr: any) {
    console.error("[Email Error] Exception while sending team invitation email:", emailErr?.message || emailErr);
    emailSent = false;
  }
  return { inviteLink, emailSent, expiresAt: metadata.expiresAt as string };
}

export async function getTeamData() {
  try {
    const ctx = await getOrgContext();
    if (!ctx.ok) {
      return { data: null, error: ctx.reason === "unauthorized" ? "Unauthorized" : "No organization configured" };
    }
    const org = ctx.org;
    const viewerId = ctx.authUser.id;

    const [members, invites, candidateCount, myMemberships] = await Promise.all([
      loadMembers(org.id),
      db.select().from(teamInvitations).where(and(
        eq(teamInvitations.organizationId, org.id),
        eq(teamInvitations.status, "pending"),
      )).orderBy(asc(teamInvitations.createdAt)),
      db.select({ count: sql<number>`count(*)::int` }).from(candidates).where(eq(candidates.organizationId, org.id)),
      db.select({ id: organizations.id, name: organizations.name })
        .from(organizationMembers)
        .innerJoin(organizations, eq(organizations.id, organizationMembers.organizationId))
        .where(eq(organizationMembers.userId, viewerId))
        .orderBy(asc(organizationMembers.createdAt)),
    ]);

    const now = new Date();
    const mappedMembers = members.map((m) => ({
      id: m.id,
      userId: m.userId,
      name: m.name || m.email,
      email: m.email,
      // The owner is always shown (and treated) as an admin.
      role: m.userId === org.ownerId ? "admin" : m.role,
      status: "active",
      isOwner: m.userId === org.ownerId,
      isSelf: m.userId === viewerId,
      joinedAt: toIso(m.createdAt),
      expiresAt: null as string | null,
      needsResend: false,
    }));
    const mappedInvites = invites.map((inv) => {
      const meta = (inv.metadata ?? {}) as InviteMetadata;
      const expired = !isInviteLive(inv, now);
      return {
        id: inv.id,
        userId: null as string | null,
        name: "Pending Invite",
        email: inv.email,
        role: inv.role,
        status: expired ? "expired" : "pending",
        isOwner: false,
        isSelf: false,
        joinedAt: toIso(inv.createdAt),
        expiresAt: inviteExpiresAt(inv).toISOString(),
        // Invites created before tokenised links cannot be accepted until
        // they are resent with a fresh link.
        needsResend: expired || typeof meta.tokenHash !== "string",
      };
    });

    const viewerRole = ctx.role;
    const canManage = viewerRole === "admin";

    return {
      data: {
        organization: org,
        members: [...mappedMembers, ...mappedInvites],
        metrics: {
          totalMembers: mappedMembers.length,
          admins: countAdmins(members, org.ownerId),
          pendingInvites: mappedInvites.filter((i) => i.status === "pending").length,
          totalCandidates: candidateCount[0]?.count ?? 0,
          maxSeats: org.maxSeats,
        },
        viewer: {
          userId: viewerId,
          role: viewerRole,
          isOwner: org.ownerId === viewerId,
          canManage,
        },
        organizations: myMemberships,
        inviteTtlDays: INVITE_TTL_DAYS,
      },
      error: null,
    };
  } catch (err: any) {
    console.error("Failed to fetch team data:", err?.message || err);
    return { data: null, error: err?.message || "Failed to fetch team data" };
  }
}

export async function inviteTeamMemberAction(email: string, role: string) {
  try {
    const authResult = await verifyUserPermission('manage_team');
    if (!authResult.authorized) {
      return { success: false, error: authResult.error };
    }

    const normalizedEmail = normalizeEmail(email);
    if (!isPlausibleEmail(normalizedEmail)) {
      return { success: false, error: "Enter a valid email address." };
    }
    if (!isInvitableRole(role)) {
      return { success: false, error: "Invalid role." };
    }

    const org = await loadOrg(authResult.orgId!);
    if (!org) {
      return { success: false, error: "No organization found" };
    }

    // Already a member? (Existing accounts are NOT added directly any more:
    // they receive the same invite and must accept it.)
    const existingMember = await db
      .select({ id: organizationMembers.id })
      .from(organizationMembers)
      .innerJoin(users, eq(users.id, organizationMembers.userId))
      .where(and(
        eq(organizationMembers.organizationId, org.id),
        sql`lower(${users.email}) = ${normalizedEmail}`,
      ))
      .limit(1);
    if (existingMember.length > 0) {
      return { success: false, error: "This person is already a member of the organization." };
    }

    const existingInvites = await db
      .select()
      .from(teamInvitations)
      .where(and(
        eq(teamInvitations.organizationId, org.id),
        sql`lower(${teamInvitations.email}) = ${normalizedEmail}`,
      ))
      .limit(1);
    const existing = existingInvites[0];
    const resent = !!existing && existing.status === "pending";

    // Seat limit: active members plus live invites (other than this one).
    if (org.maxSeats > 0) {
      const [{ members }] = await db.select({ members: sql<number>`count(*)::int` })
        .from(organizationMembers).where(eq(organizationMembers.organizationId, org.id));
      const liveInvites = await db.select().from(teamInvitations).where(and(
        eq(teamInvitations.organizationId, org.id),
        eq(teamInvitations.status, "pending"),
      ));
      const otherLive = liveInvites.filter((i) => isInviteLive(i) && i.id !== existing?.id).length;
      if (members + otherLive >= org.maxSeats) {
        return {
          success: false,
          error: `Seat limit reached (${org.maxSeats} seats on this plan, including pending invites). Revoke a pending invite or remove a member first.`,
        };
      }
    }

    let invite: TeamInvitation;
    if (existing) {
      invite = existing;
    } else {
      try {
        const [inserted] = await db.insert(teamInvitations).values({
          organizationId: org.id,
          email: normalizedEmail,
          role,
          status: "pending",
          invitedBy: authResult.user?.id ?? null,
          metadata: {},
        }).returning();
        invite = inserted;
      } catch (err) {
        if (isUniqueViolation(err)) {
          return { success: false, error: "An invite for this email was just created. Refresh and use Resend." };
        }
        throw err;
      }
    }

    const issued = await issueInviteLink(invite, org, authResult.user?.id ?? null, role);

    await createAuditLog({
      userId: authResult.user?.id,
      userEmail: authResult.userEmail,
      organizationId: org.id,
      action: resent ? "resend_team_invite" : "invite_team_member",
      targetType: "invitation",
      targetId: invite.id,
      severity: "info",
      metadata: { email: normalizedEmail, role, previousStatus: existing?.status ?? null },
    });

    return { success: true, inviteLink: issued.inviteLink, emailSent: issued.emailSent, expiresAt: issued.expiresAt, resent, error: null };
  } catch (err: any) {
    console.error("Failed to invite team member:", err?.message || err);
    return { success: false, error: err?.message || "Failed to invite team member" };
  }
}

/** Resend a pending (or expired) invite with a fresh link; the old link stops working. */
export async function resendTeamInviteAction(inviteId: string) {
  try {
    const authResult = await verifyUserPermission('manage_team');
    if (!authResult.authorized) return { success: false, error: authResult.error };

    const org = await loadOrg(authResult.orgId!);
    if (!org) return { success: false, error: "No organization found" };

    const rows = await db.select().from(teamInvitations).where(and(
      eq(teamInvitations.id, inviteId),
      eq(teamInvitations.organizationId, org.id),
    )).limit(1);
    const invite = rows[0];
    if (!invite || invite.status !== "pending") {
      return { success: false, error: "Invite not found or no longer pending." };
    }

    const issued = await issueInviteLink(invite, org, authResult.user?.id ?? null, invite.role);

    await createAuditLog({
      userId: authResult.user?.id,
      userEmail: authResult.userEmail,
      organizationId: org.id,
      action: "resend_team_invite",
      targetType: "invitation",
      targetId: invite.id,
      severity: "info",
      metadata: { email: invite.email, role: invite.role },
    });

    return { success: true, inviteLink: issued.inviteLink, emailSent: issued.emailSent, expiresAt: issued.expiresAt, error: null };
  } catch (err: any) {
    console.error("Failed to resend team invite:", err?.message || err);
    return { success: false, error: err?.message || "Failed to resend invite" };
  }
}

/** Revoke a pending invite. Its link stops working immediately. */
export async function revokeTeamInviteAction(inviteId: string) {
  try {
    const authResult = await verifyUserPermission('manage_team');
    if (!authResult.authorized) return { success: false, error: authResult.error };

    const revoked = await db.update(teamInvitations)
      .set({ status: "revoked" })
      .where(and(
        eq(teamInvitations.id, inviteId),
        eq(teamInvitations.organizationId, authResult.orgId!),
        eq(teamInvitations.status, "pending"),
      ))
      .returning({ id: teamInvitations.id, email: teamInvitations.email });
    if (revoked.length === 0) return { success: false, error: "Invite not found or no longer pending." };

    await createAuditLog({
      userId: authResult.user?.id,
      userEmail: authResult.userEmail,
      organizationId: authResult.orgId,
      action: "revoke_team_invite",
      targetType: "invitation",
      targetId: inviteId,
      severity: "warning",
      metadata: { email: revoked[0].email },
    });
    return { success: true, error: null };
  } catch (err: any) {
    console.error("Failed to revoke team invite:", err?.message || err);
    return { success: false, error: err?.message || "Failed to revoke invite" };
  }
}

/**
 * Remove a member (or, for backwards compatibility with callers that pass an
 * invite id, revoke a pending invite).
 */
export async function removeTeamMemberAction(memberId: string) {
  try {
    const authResult = await verifyUserPermission('manage_team');
    if (!authResult.authorized) {
      return { success: false, error: authResult.error };
    }
    const orgId = authResult.orgId!;

    const memberRecs = await db.select()
      .from(organizationMembers)
      .where(and(
        eq(organizationMembers.id, memberId),
        eq(organizationMembers.organizationId, orgId)
      ))
      .limit(1);

    if (memberRecs.length === 0) {
      const inviteRecs = await db.select({ id: teamInvitations.id })
        .from(teamInvitations)
        .where(and(eq(teamInvitations.id, memberId), eq(teamInvitations.organizationId, orgId)))
        .limit(1);
      if (inviteRecs.length === 0) {
        return { success: false, error: "Member not found in organization" };
      }
      return revokeTeamInviteAction(memberId);
    }

    const member = memberRecs[0];
    if (member.userId === authResult.user?.id) {
      return { success: false, error: "Use \"Leave organization\" to remove yourself." };
    }

    const org = await loadOrg(orgId);
    const ownerId = org?.ownerId ?? null;
    if (ownerId && member.userId === ownerId) {
      return { success: false, error: "The organization owner cannot be removed. Transfer ownership first." };
    }

    const allMembers = await db.select({ role: organizationMembers.role, userId: organizationMembers.userId })
      .from(organizationMembers).where(eq(organizationMembers.organizationId, orgId));
    if (isAdminMember(member, ownerId) && countAdmins(allMembers, ownerId) <= 1) {
      return { success: false, error: "Cannot remove the last administrator." };
    }

    // Delete the membership and detach the user's active organization. Several
    // read paths resolve the org from users.organization_id, so leaving it set
    // let a removed member keep reading candidates, sessions and reports.
    await db.transaction(async (tx) => {
      await tx.delete(organizationMembers).where(eq(organizationMembers.id, memberId));
      await tx.update(users)
        .set({ organizationId: null })
        .where(and(eq(users.id, member.userId), eq(users.organizationId, orgId)));
    });

    await createAuditLog({
      userId: authResult.user?.id,
      userEmail: authResult.userEmail,
      organizationId: orgId,
      action: "remove_team_member",
      targetType: "user",
      targetId: member.userId,
      severity: "warning",
      metadata: { memberId, role: member.role }
    });

    return { success: true, error: null };

  } catch (err: any) {
    console.error("Failed to remove team member:", err?.message || err);
    return { success: false, error: err?.message || "Failed to remove team member" };
  }
}

/** Change a member's role. Admins only; never your own role, the owner's, or the last admin's. */
export async function changeMemberRoleAction(memberId: string, newRole: string) {
  try {
    const authResult = await verifyUserPermission('manage_team');
    if (!authResult.authorized) return { success: false, error: authResult.error };
    if (!isInvitableRole(newRole)) return { success: false, error: "Invalid role." };
    const orgId = authResult.orgId!;

    const rows = await db.select().from(organizationMembers).where(and(
      eq(organizationMembers.id, memberId),
      eq(organizationMembers.organizationId, orgId),
    )).limit(1);
    const member = rows[0];
    if (!member) return { success: false, error: "Member not found in organization" };
    if (member.userId === authResult.user?.id) {
      return { success: false, error: "You cannot change your own role." };
    }

    const org = await loadOrg(orgId);
    const ownerId = org?.ownerId ?? null;
    if (ownerId && member.userId === ownerId) {
      return { success: false, error: "The owner's role cannot be changed. Transfer ownership first." };
    }
    if (member.role === newRole) return { success: true, error: null };

    if (member.role === "admin" && newRole !== "admin") {
      const allMembers = await db.select({ role: organizationMembers.role, userId: organizationMembers.userId })
        .from(organizationMembers).where(eq(organizationMembers.organizationId, orgId));
      if (countAdmins(allMembers, ownerId) <= 1) {
        return { success: false, error: "Cannot demote the last administrator." };
      }
    }

    await db.update(organizationMembers)
      .set({ role: newRole })
      .where(eq(organizationMembers.id, memberId));

    await createAuditLog({
      userId: authResult.user?.id,
      userEmail: authResult.userEmail,
      organizationId: orgId,
      action: "change_member_role",
      targetType: "user",
      targetId: member.userId,
      severity: "warning",
      metadata: { memberId, from: member.role, to: newRole },
    });
    return { success: true, error: null };
  } catch (err: any) {
    console.error("Failed to change member role:", err?.message || err);
    return { success: false, error: err?.message || "Failed to change role" };
  }
}

/** Owner only: hand ownership to an existing admin member. */
export async function transferOwnershipAction(memberId: string) {
  try {
    const authResult = await verifyUserPermission('manage_team');
    if (!authResult.authorized) return { success: false, error: authResult.error };
    const orgId = authResult.orgId!;
    const callerId = authResult.user?.id as string | undefined;

    const org = await loadOrg(orgId);
    if (!org || !callerId || org.ownerId !== callerId) {
      return { success: false, error: "Only the organization owner can transfer ownership." };
    }

    const rows = await db.select().from(organizationMembers).where(and(
      eq(organizationMembers.id, memberId),
      eq(organizationMembers.organizationId, orgId),
    )).limit(1);
    const target = rows[0];
    if (!target) return { success: false, error: "Member not found in organization" };
    if (target.userId === callerId) return { success: false, error: "You already own this organization." };
    if (target.role !== "admin") {
      return { success: false, error: "Ownership can only be transferred to an admin. Make them an admin first." };
    }

    await db.transaction(async (tx) => {
      const updated = await tx.update(organizations)
        .set({ ownerId: target.userId })
        .where(and(eq(organizations.id, orgId), eq(organizations.ownerId, callerId)))
        .returning({ id: organizations.id });
      if (updated.length === 0) throw new Error("Ownership changed concurrently. Refresh and try again.");
      // The previous owner stays on as an admin with a real membership row.
      await tx.insert(organizationMembers)
        .values({ organizationId: orgId, userId: callerId, role: "admin" })
        .onConflictDoUpdate({
          target: [organizationMembers.organizationId, organizationMembers.userId],
          set: { role: "admin" },
        });
    });

    await createAuditLog({
      userId: callerId,
      userEmail: authResult.userEmail,
      organizationId: orgId,
      action: "transfer_ownership",
      targetType: "user",
      targetId: target.userId,
      severity: "critical",
      metadata: { fromUserId: callerId, toUserId: target.userId, memberId },
    });
    return { success: true, error: null };
  } catch (err: any) {
    console.error("Failed to transfer ownership:", err?.message || err);
    return { success: false, error: err?.message || "Failed to transfer ownership" };
  }
}

/** Leave the active organization. The owner must transfer ownership first. */
export async function leaveOrganizationAction() {
  try {
    const ctx = await getOrgContext();
    if (!ctx.ok) return { success: false, error: ctx.reason === "unauthorized" ? "Unauthorized" : "No organization configured", nextPath: null };
    const userId = ctx.authUser.id;
    const org = ctx.org;

    if (org.ownerId === userId) {
      return { success: false, error: "The owner cannot leave. Transfer ownership to another admin first.", nextPath: null };
    }

    const allMembers = await db.select().from(organizationMembers)
      .where(eq(organizationMembers.organizationId, org.id));
    const mine = allMembers.find((m) => m.userId === userId);
    if (!mine) return { success: false, error: "You are not a member of this organization.", nextPath: null };
    if (isAdminMember(mine, org.ownerId) && countAdmins(allMembers, org.ownerId) <= 1) {
      return { success: false, error: "You are the last administrator. Promote someone else to admin first.", nextPath: null };
    }

    const remaining = await db.select().from(organizationMembers)
      .where(and(eq(organizationMembers.userId, userId), ne(organizationMembers.organizationId, org.id)));
    const nextActive = pickActiveMembership(remaining, null);

    await db.transaction(async (tx) => {
      await tx.delete(organizationMembers).where(eq(organizationMembers.id, mine.id));
      await tx.update(users)
        .set({ organizationId: nextActive?.organizationId ?? null })
        .where(eq(users.id, userId));
    });

    await createAuditLog({
      userId,
      userEmail: ctx.authUser.email,
      organizationId: org.id,
      action: "leave_organization",
      targetType: "user",
      targetId: userId,
      severity: "warning",
      metadata: { role: mine.role, nextOrganizationId: nextActive?.organizationId ?? null },
    });

    return { success: true, error: null, nextPath: nextActive ? "/enterprise/dashboard" : "/onboarding" };
  } catch (err: any) {
    console.error("Failed to leave organization:", err?.message || err);
    return { success: false, error: err?.message || "Failed to leave organization", nextPath: null };
  }
}

/**
 * Switch the active organization for a user who belongs to several. The
 * choice is stored in users.organization_id, which both RBAC and the page
 * context honour (lib/enterprise/active-org.ts).
 */
export async function switchActiveOrganizationAction(organizationId: string) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const membership = await db.select({ id: organizationMembers.id })
      .from(organizationMembers)
      .where(and(eq(organizationMembers.userId, user.id), eq(organizationMembers.organizationId, organizationId)))
      .limit(1);
    if (membership.length === 0) return { success: false, error: "You are not a member of that organization." };

    await db.update(users).set({ organizationId }).where(eq(users.id, user.id));

    await createAuditLog({
      userId: user.id,
      userEmail: user.email,
      organizationId,
      action: "switch_organization",
      targetType: "organization",
      targetId: organizationId,
      severity: "info",
    });
    return { success: true, error: null };
  } catch (err: any) {
    console.error("Failed to switch organization:", err?.message || err);
    return { success: false, error: err?.message || "Failed to switch organization" };
  }
}

export async function getEnterpriseUser() {
  try {
    let ctx = await getOrgContext();
    if (!ctx.ok && ctx.reason === "unauthorized") {
      return { data: null, error: "Unauthorized" };
    }

    // First visit after sign-up: the users row may not exist yet.
    if (!ctx.ok && ctx.authUser && !ctx.user) {
      const authUser = ctx.authUser;
      await db!.insert(users).values({
        id: authUser.id,
        email: authUser.email!,
        fullName: authUser.user_metadata?.full_name || authUser.user_metadata?.name || '',
        avatarUrl: authUser.user_metadata?.avatar_url || authUser.user_metadata?.picture || null,
        role: 'manager',
      }).onConflictDoUpdate({
        target: users.id,
        set: { email: authUser.email! }
      });
      return { data: null, error: "No organization configured" };
    }

    if (!ctx.ok) {
      return { data: null, error: "No organization configured" };
    }

    const user = ctx.authUser;
    const org = ctx.org;
    const memberRole = ctx.role;
    const userRec = ctx.user ?? {
      id: user.id, email: user.email ?? "", fullName: null, jobTitle: null, bio: null, linkedIn: null,
      phoneNumber: null, avatarUrl: null, timeZone: null, notificationPreferences: null, createdAt: null,
    } as any;


    const joinedDateStr = userRec.createdAt 
      ? (typeof userRec.createdAt === 'string' ? new Date(userRec.createdAt).toLocaleDateString() : userRec.createdAt.toLocaleDateString())
      : new Date().toLocaleDateString();

    return {
      data: {
        id: userRec.id,
        email: userRec.email,
        name: userRec.fullName || user.user_metadata?.full_name || user.user_metadata?.name || "Recruiter",
        fullName: userRec.fullName || user.user_metadata?.full_name || user.user_metadata?.name || "",
        jobTitle: userRec.jobTitle,
        bio: userRec.bio,
        linkedIn: userRec.linkedIn,
        phoneNumber: userRec.phoneNumber,
        role: memberRole.replace('_', ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
        avatarUrl: userRec.avatarUrl || user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
        timeZone: userRec.timeZone || "UTC",
        notificationPreferences: (userRec.notificationPreferences as any) || { email: true, sms: false },
        joinedAt: joinedDateStr,
        organization: {
          id: org.id,
          name: org.name,
          logoUrl: org.logoUrl,
          website: org.website,
          industry: org.industry,
          companySize: org.companySize,
          description: org.description,
          brandColor: org.brandColor,
          aiConfiguration: org.aiConfiguration,
          plan: (org.plan || 'pro').toUpperCase()
        }
      },
      error: null
    };
  } catch (err: any) {
    console.error("Failed to get enterprise user:", err);
    return { data: null, error: err?.message || "Failed to get user details" };
  }
}

export async function updateProfileNameAction(name: string) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const dbClient = db!;
    await dbClient.update(users)
      .set({ fullName: name })
      .where(eq(users.id, user.id));

    return { success: true, error: null };
  } catch (err: any) {
    console.error("Failed to update profile name:", err);
    return { success: false, error: err.message || "Failed to update profile name" };
  }
}
