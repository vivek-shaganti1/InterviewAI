'use server'

import { db } from "@/lib/db/adapters/postgres";
import { users, organizationMembers, organizations, candidateInvitations, candidates } from "@/lib/db/schema";
import { eq, and, or, inArray } from "drizzle-orm";
import { sendEmail, emailTemplates } from "@/lib/email/resend";
import { randomUUID } from "crypto";
import { createClient } from "@/utils/supabase/server";

export async function getTeamData() {
  try {
    const dbClient = db!;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { data: null, error: "Unauthorized" };
    }

    const userRecs = await dbClient.select().from(users).where(eq(users.id, user.id)).limit(1);
    const userRec = userRecs[0];
    if (!userRec || !userRec.organizationId) {
      return { data: null, error: "No organization configured" };
    }

    const orgs = await dbClient.select().from(organizations).where(eq(organizations.id, userRec.organizationId)).limit(1);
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

    // Calculate metrics
    const totalMembers = mappedMembers.filter(m => m.name !== "Pending Invite").length;
    const admins = mappedMembers.filter(m => 
      m.role === 'admin' && m.name !== "Pending Invite"
    ).length;
    const pendingInvites = mappedMembers.filter(m => m.name === "Pending Invite").length;

    // Get candidate count
    const candidateRecs = await dbClient.select({ id: candidates.id }).from(candidates).where(eq(candidates.organizationId, org.id));
    const totalCandidates = candidateRecs.length;

    return {
      data: {
        organization: org,
        members: mappedMembers.map(m => ({
          id: m.id,
          name: m.name || "Pending Invite",
          email: m.email,
          role: m.role,
          status: m.name === "Pending Invite" ? "pending" : "active",
          joinedAt: m.joinedAt.toISOString()
        })),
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

export async function inviteTeamMemberAction(email: string, role: string) {
  try {
    const dbClient = db!;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const userRecs = await dbClient.select().from(users).where(eq(users.id, user.id)).limit(1);
    const userRec = userRecs[0];
    if (!userRec || !userRec.organizationId) {
      return { success: false, error: "No organization configured" };
    }

    const orgs = await dbClient.select().from(organizations).where(eq(organizations.id, userRec.organizationId)).limit(1);
    const org = orgs[0];
    if (!org) {
      return { success: false, error: "No organization found" };
    }

    // Check if user already exists
    const existingUsers = await dbClient.select().from(users).where(eq(users.email, email)).limit(1);
    let userIdToLink = "";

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

      userIdToLink = existingUser.id;
    } else {
      // Generate a temporary user ID
      userIdToLink = randomUUID();

      // Create the user placeholder
      await dbClient.insert(users).values({
        id: userIdToLink,
        email,
        fullName: "Pending Invite",
        role: "manager",
        organizationId: org.id
      });
    }

    // Create the recruiter member record in organization_members
    await dbClient.insert(organizationMembers).values({
      organizationId: org.id,
      userId: userIdToLink,
      role: role
    });

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (!baseUrl) throw new Error("NEXT_PUBLIC_APP_URL is not set");
    const inviteLink = `${baseUrl}/signup?org=${org.id}&email=${encodeURIComponent(email)}`;
    let emailSent = true;

    // Send invitation email
    try {
      await sendEmail({
        to: email,
        subject: `You have been invited to join ${org.name}`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f19; color: #f4f4f5; border-radius: 24px; border: 1px solid rgba(255,255,255,0.05); padding: 40px;">
            <h2 style="color: #ffffff; text-align: center;">Join ${org.name}</h2>
            <p>Hi,</p>
            <p>You have been invited to join the manager team for <strong>${org.name}</strong> as a <strong>${role}</strong>.</p>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${inviteLink}" style="display: inline-block; background-color: #00FF87; color: #000; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;">Accept Invitation</a>
            </div>
            <p style="font-size: 12px; color: #71717a;">If you did not expect this invitation, please ignore this email.</p>
          </div>
        `,
        type: "invitation",
        organizationId: org.id
      });
    } catch (emailErr) {
      console.error("Failed to send team invitation email:", emailErr);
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
    const dbClient = db!;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const userRecs = await dbClient.select().from(users).where(eq(users.id, user.id)).limit(1);
    const userRec = userRecs[0];
    if (!userRec || !userRec.organizationId) {
      return { success: false, error: "No organization configured" };
    }

    // Find the member record and verify organization bounds
    const memberRecs = await dbClient.select()
      .from(organizationMembers)
      .where(and(
        eq(organizationMembers.id, memberId),
        eq(organizationMembers.organizationId, userRec.organizationId)
      ))
      .limit(1);
    if (memberRecs.length === 0) {
      return { success: false, error: "Member not found in organization" };
    }
    const member = memberRecs[0];

    // Count how many admins there are to prevent deleting the last admin
    if (member.role === 'admin' || member.userId === userRec.organizationId) { // owner is implicitly admin, but just checking role
      const allMembers = await dbClient.select().from(organizationMembers).where(eq(organizationMembers.organizationId, userRec.organizationId));
      let adminCount = 0;
      for (const m of allMembers) {
        if (m.role === 'admin') adminCount++;
      }
      
      // Also consider the owner as an admin
      const orgs = await dbClient.select().from(organizations).where(eq(organizations.id, userRec.organizationId)).limit(1);
      const org = orgs[0];
      if (org && org.ownerId && org.ownerId === member.userId) {
         // The owner is implicitly an admin and cannot be removed without transferring ownership first
         if (adminCount <= 1) {
            return { success: false, error: "Cannot remove the organization owner or the last administrator." };
         }
      }

      if (member.role === 'admin' && adminCount <= 1) {
        return { success: false, error: "Cannot remove the last administrator." };
      }
    }

    // Delete recruiter member record
    await dbClient.delete(organizationMembers).where(eq(organizationMembers.id, memberId));

    // Clean up placeholder user if it was a pending invite
    const userRecsForCleanup = await dbClient.select().from(users).where(eq(users.id, member.userId)).limit(1);
    if (userRecsForCleanup.length > 0 && userRecsForCleanup[0].fullName === "Pending Invite") {
      await dbClient.delete(users).where(eq(users.id, member.userId));
    }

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
    const userRec = userRecs[0];
    if (!userRec) {
      return { data: null, error: "User record not found" };
    }

    // Get organization details if any
    let org = null;
    if (userRec.organizationId) {
      const orgs = await dbClient.select().from(organizations).where(eq(organizations.id, userRec.organizationId)).limit(1);
      org = orgs[0] || null;
    }

    // Get role in organizationMembers
    let role = "Manager";
    if (userRec.organizationId) {
      const members = await dbClient.select().from(organizationMembers)
        .where(and(
          eq(organizationMembers.organizationId, userRec.organizationId),
          eq(organizationMembers.userId, user.id)
        ))
        .limit(1);
      if (members.length > 0) {
        const member = members[0];
        role = member.role;
        // If owner of organization, override to admin
        if (org && org.ownerId === user.id) {
          role = "admin";
        }
      }
    }

    return {
      data: {
        id: userRec.id,
        email: userRec.email,
        name: userRec.fullName || "Recruiter",
        fullName: userRec.fullName,
        jobTitle: userRec.jobTitle,
        bio: userRec.bio,
        linkedIn: userRec.linkedIn,
        phoneNumber: userRec.phoneNumber,
        role: role.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase()),
        avatarUrl: userRec.avatarUrl,
        timeZone: userRec.timeZone || "UTC",
        notificationPreferences: (userRec.notificationPreferences as any) || { email: true, sms: false },
        joinedAt: userRec.createdAt.toLocaleDateString(),
        organization: org ? {
          id: org.id,
          name: org.name,
          logoUrl: org.logoUrl,
          website: org.website,
          industry: org.industry,
          companySize: org.companySize,
          description: org.description,
          brandColor: org.brandColor,
          aiConfiguration: org.aiConfiguration,
          plan: org.plan.toUpperCase()
        } : null
      },
      error: null
    };
  } catch (err: any) {
    console.error("Failed to get enterprise user:", err);
    return { data: null, error: err.message || "Failed to get user details" };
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
