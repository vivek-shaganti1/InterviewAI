'use server'

import { db } from "@/lib/db/adapters/postgres";
import { users, organizationMembers, organizations, candidateInvitations, candidates } from "@/lib/db/schema";
import { eq, and, or, inArray, sql } from "drizzle-orm";
import { sendOrganizationInviteEmail } from "@/lib/email/resend";
import { createClient } from "@/utils/supabase/server";
import { teamInvitations } from "@/lib/enterprise/team-invitations";

export async function getTeamData() {
  try {
    const dbClient = db!;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { data: null, error: "Unauthorized" };
    }

    const userRecs = await dbClient.select().from(users).where(eq(users.id, user.id)).limit(1);
    let userRec = userRecs[0];
    let orgId = userRec?.organizationId;

    if (!orgId) {
      const memberships = await dbClient.select().from(organizationMembers).where(eq(organizationMembers.userId, user.id)).limit(1);
      if (memberships.length > 0) {
        orgId = memberships[0].organizationId;
        await dbClient.update(users).set({ organizationId: orgId }).where(eq(users.id, user.id));
      }
    }

    if (!orgId) {
      return { data: null, error: "No organization configured" };
    }

    const orgs = await dbClient.select().from(organizations).where(eq(organizations.id, orgId)).limit(1);
    const org = orgs[0];
    if (!org) {
      return { data: null, error: "No organization found" };
    }

    // Get all recruiter members from organization_members for this organization
    const members = await dbClient.select({
      id: organizationMembers.id,
      role: organizationMembers.role,
      joinedAt: organizationMembers.createdAt,
      userId: organizationMembers.userId,
      name: users.fullName,
      email: users.email,
    })
    .from(organizationMembers)
    .innerJoin(users, eq(organizationMembers.userId, users.id))
    .where(eq(organizationMembers.organizationId, org.id));

    // Map roles: if member is the owner of the organization, they get the 'admin' role
    const mappedMembers = members.map(m => {
      let role = m.role;
      if (m.userId === org.ownerId) {
        role = 'admin';
      }
      return {
        ...m,
        role
      };
    });

    // Pending invites live in their own table — they are NOT users/members yet.
    const pending = await dbClient.select()
      .from(teamInvitations)
      .where(and(
        eq(teamInvitations.organizationId, org.id),
        eq(teamInvitations.status, 'pending')
      ));

    // Calculate metrics
    const totalMembers = mappedMembers.length;
    const admins = mappedMembers.filter(m => m.role === 'admin').length;
    const pendingInvites = pending.length;

    // Get candidate count
    const candidateRecs = await dbClient.select({ id: candidates.id }).from(candidates).where(eq(candidates.organizationId, org.id));
    const totalCandidates = candidateRecs.length;

    return {
      data: {
        organization: org,
        members: [
          ...mappedMembers.map(m => ({
            id: m.id,
            name: m.name || m.email,
            email: m.email,
            role: m.role,
            status: "active",
            joinedAt: m.joinedAt ? (typeof m.joinedAt === 'string' ? new Date(m.joinedAt).toISOString() : m.joinedAt.toISOString()) : new Date().toISOString()
          })),
          ...pending.map(p => ({
            id: p.id,
            name: "Pending Invite",
            email: p.email,
            role: p.role,
            status: "pending",
            joinedAt: p.createdAt ? (typeof p.createdAt === 'string' ? new Date(p.createdAt).toISOString() : p.createdAt.toISOString()) : new Date().toISOString()
          }))
        ],
        metrics: {
          totalMembers,
          admins,
          pendingInvites,
          totalCandidates
        }
      },
      error: null
    };

  } catch (err: any) {
    console.error("Failed to fetch team data:", err);
    return { data: null, error: err.message || "Failed to fetch team data" };
  }
}

import { verifyUserPermission } from "@/lib/auth/rbac";
import { createAuditLog } from "@/lib/auth/audit";

export async function inviteTeamMemberAction(email: string, role: string) {
  try {
    const authResult = await verifyUserPermission('manage_team');
    if (!authResult.authorized) {
      return { success: false, error: authResult.error };
    }

    const dbClient = db!;
    const orgs = await dbClient.select().from(organizations).where(eq(organizations.id, authResult.orgId!)).limit(1);
    const org = orgs[0];
    if (!org) {
      return { success: false, error: "No organization found" };
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Check if user already exists
    const existingUsers = await dbClient.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);
    let auditTargetId: string;

    if (existingUsers.length > 0) {
      const existingUser = existingUsers[0];
      // Check if already in organizationMembers for this org
      const existingMembers = await dbClient.select()
        .from(organizationMembers)
        .where(and(
          eq(organizationMembers.organizationId, org.id),
          eq(organizationMembers.userId, existingUser.id)
        ))
        .limit(1);

      if (existingMembers.length > 0) {
        return { success: false, error: "User is already a member of this organization." };
      }

      // The account already exists, so membership can be granted immediately.
      await dbClient.insert(organizationMembers).values({
        organizationId: org.id,
        userId: existingUser.id,
        role: role
      });
      auditTargetId = existingUser.id;
    } else {
      // No account yet. Record a pending invite ONLY — never a placeholder
      // `users` row: users.email is NOT NULL UNIQUE, and a placeholder row
      // makes the invitee's eventual signup fail in the auth callback,
      // locking them out of creating an account entirely.
      const existingInvites = await dbClient.select()
        .from(teamInvitations)
        .where(and(
          eq(teamInvitations.organizationId, org.id),
          sql`lower(${teamInvitations.email}) = ${normalizedEmail}`
        ))
        .limit(1);

      if (existingInvites.length > 0 && existingInvites[0].status === 'pending') {
        // Re-inviting refreshes the role rather than creating a duplicate.
        await dbClient.update(teamInvitations)
          .set({ role, invitedBy: authResult.user?.id ?? null, createdAt: new Date() })
          .where(eq(teamInvitations.id, existingInvites[0].id));
        auditTargetId = existingInvites[0].id;
      } else if (existingInvites.length > 0) {
        await dbClient.update(teamInvitations)
          .set({ role, status: 'pending', acceptedAt: null, invitedBy: authResult.user?.id ?? null, createdAt: new Date() })
          .where(eq(teamInvitations.id, existingInvites[0].id));
        auditTargetId = existingInvites[0].id;
      } else {
        const [invite] = await dbClient.insert(teamInvitations).values({
          organizationId: org.id,
          email: normalizedEmail,
          role,
          status: 'pending',
          invitedBy: authResult.user?.id ?? null,
        }).returning({ id: teamInvitations.id });
        auditTargetId = invite.id;
      }
    }

    await createAuditLog({
      userId: authResult.user?.id,
      userEmail: authResult.userEmail,
      organizationId: authResult.orgId,
      action: "invite_team_member",
      targetType: "user",
      targetId: auditTargetId,
      severity: "info",
      metadata: { email: normalizedEmail, role }
    });

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (!baseUrl) throw new Error("NEXT_PUBLIC_APP_URL is not set");
    const inviteLink = `${baseUrl}/signup?org=${org.id}&email=${encodeURIComponent(email)}`;
    let emailSent = true;

    // Send invitation email
    try {
      const emailResult = await sendOrganizationInviteEmail(email, role, org.name, inviteLink, org.id);
      if (!emailResult.success) {
        emailSent = false;
        console.error("[Email Error] Failed to send team invitation email:", emailResult.error);
      }
    } catch (emailErr) {
      console.error("[Email Error] Exception while sending team invitation email:", emailErr);
      emailSent = false;
    }

    return { success: true, inviteLink, emailSent, error: null };

  } catch (err: any) {
    console.error("Failed to invite team member:", err);
    return { success: false, error: err.message || "Failed to invite team member" };
  }
}

export async function removeTeamMemberAction(memberId: string) {
  try {
    const authResult = await verifyUserPermission('manage_team');
    if (!authResult.authorized) {
      return { success: false, error: authResult.error };
    }

    const dbClient = db!;
    // Find the member record and verify organization bounds
    const memberRecs = await dbClient.select()
      .from(organizationMembers)
      .where(and(
        eq(organizationMembers.id, memberId),
        eq(organizationMembers.organizationId, authResult.orgId!)
      ))
      .limit(1);

    if (memberRecs.length === 0) {
      // The id may instead refer to a pending invite, which has no user row.
      const inviteRecs = await dbClient.select()
        .from(teamInvitations)
        .where(and(
          eq(teamInvitations.id, memberId),
          eq(teamInvitations.organizationId, authResult.orgId!)
        ))
        .limit(1);

      if (inviteRecs.length === 0) {
        return { success: false, error: "Member not found in organization" };
      }

      await dbClient.update(teamInvitations)
        .set({ status: 'revoked' })
        .where(eq(teamInvitations.id, memberId));

      await createAuditLog({
        userId: authResult.user?.id,
        userEmail: authResult.userEmail,
        organizationId: authResult.orgId,
        action: "revoke_team_invite",
        targetType: "invitation",
        targetId: memberId,
        severity: "warning",
        metadata: { email: inviteRecs[0].email }
      });

      return { success: true, error: null };
    }

    const member = memberRecs[0];

    // Resolve the organization once so the owner check compares a user id
    // against a user id (it previously compared member.userId to the ORG id,
    // so the guard could never fire).
    const ownerOrgs = await dbClient.select({ ownerId: organizations.ownerId })
      .from(organizations)
      .where(eq(organizations.id, authResult.orgId!))
      .limit(1);
    const isOwner = Boolean(ownerOrgs[0]?.ownerId && ownerOrgs[0].ownerId === member.userId);

    // Count how many admins there are to prevent deleting the last admin
    if (member.role === 'admin' || isOwner) {
      const allMembers = await dbClient.select().from(organizationMembers).where(eq(organizationMembers.organizationId, authResult.orgId!));
      let adminCount = 0;
      for (const m of allMembers) {
        if (m.role === 'admin') adminCount++;
      }
      
      // The owner is implicitly an admin and cannot be removed without
      // transferring ownership first.
      if (isOwner && adminCount <= 1) {
        return { success: false, error: "Cannot remove the organization owner or the last administrator." };
      }

      if (member.role === 'admin' && adminCount <= 1) {
        return { success: false, error: "Cannot remove the last administrator." };
      }
    }

    // Delete recruiter member record
    await dbClient.delete(organizationMembers).where(eq(organizationMembers.id, memberId));

    await createAuditLog({
      userId: authResult.user?.id,
      userEmail: authResult.userEmail,
      organizationId: authResult.orgId,
      action: "remove_team_member",
      targetType: "user",
      targetId: member.userId,
      severity: "warning",
      metadata: { memberId }
    });

    return { success: true, error: null };

  } catch (err: any) {
    console.error("Failed to remove team member:", err);
    return { success: false, error: err.message || "Failed to remove team member" };
  }
}

export async function getEnterpriseUser() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { data: null, error: "Unauthorized" };
    }

    const dbClient = db!;
    const userRecs = await dbClient.select().from(users).where(eq(users.id, user.id)).limit(1);
    let userRec = userRecs[0];
    
    if (!userRec) {
      const [newUser] = await dbClient.insert(users).values({
        id: user.id,
        email: user.email!,
        fullName: user.user_metadata?.full_name || user.user_metadata?.name || '',
        avatarUrl: user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
        role: 'manager',
      }).onConflictDoUpdate({
        target: users.id,
        set: { email: user.email! }
      }).returning();
      userRec = newUser || (await dbClient.select().from(users).where(eq(users.id, user.id)).limit(1))[0];
    }

    if (!userRec) {
      return { data: null, error: "User record not found" };
    }

    // Resolve the workspace from membership, not from users.organizationId
    // alone. That column was trusted first before, so a stale value (an org
    // the user was removed from, or one deleted by cleanup) won over the
    // user's real membership and the workspace failed to load. An owner whose
    // membership row is missing is also repaired here, not sent to onboarding.
    let memberRole = userRec.role || "manager";
    const memberships = await dbClient.select().from(organizationMembers)
      .where(eq(organizationMembers.userId, user.id));

    const membership =
      memberships.find((m) => m.organizationId === userRec.organizationId) ?? memberships[0];
    let orgId: string | null = membership?.organizationId ?? null;

    if (!orgId) {
      const owned = await dbClient.select({ id: organizations.id }).from(organizations)
        .where(eq(organizations.ownerId, user.id))
        .limit(1);
      if (owned[0]) {
        orgId = owned[0].id;
        await dbClient.insert(organizationMembers).values({
          organizationId: orgId,
          userId: user.id,
          role: 'admin',
          permissions: ["manage_team", "view_reports", "create_rooms"],
        }).onConflictDoNothing();
        memberRole = 'admin';
      }
    } else if (membership) {
      memberRole = membership.role;
    }

    if (!orgId) {
      return { data: null, error: "No organization configured" };
    }

    if (userRec.organizationId !== orgId) {
      await dbClient.update(users).set({ organizationId: orgId }).where(eq(users.id, user.id));
    }

    // Get organization details
    const orgs = await dbClient.select().from(organizations).where(eq(organizations.id, orgId)).limit(1);
    const org = orgs[0];
    if (!org) {
      return { data: null, error: "No organization configured" };
    }

    if (org.ownerId === user.id) {
      memberRole = "admin";
    }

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
