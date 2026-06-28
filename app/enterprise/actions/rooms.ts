"use server";

import { db } from "@/lib/db/adapters/postgres";
import { candidateInvitations, interviewRooms, organizations, users, candidates, roomCandidates } from "@/lib/db/schema";
import { eq, and, desc } from "drizzle-orm";
import crypto from "crypto";
import { sendInterviewLinkEmail } from "@/lib/email/resend";
import { createClient } from "@/utils/supabase/server";

import { verifyUserPermission } from "@/lib/auth/rbac";
import { createAuditLog } from "@/lib/auth/audit";

export async function inviteCandidateAction(roomId: string, candidateEmail: string, candidateName: string) {
    try {
        const authResult = await verifyUserPermission('invite_candidate');
        if (!authResult.authorized) {
            return { success: false, error: authResult.error };
        }

        const dbClient = db!;

        // Fetch room and verify organizationId matches
        const roomResult = await dbClient.select().from(interviewRooms).where(and(
            eq(interviewRooms.id, roomId),
            eq(interviewRooms.organizationId, authResult.orgId!)
        ));
        if (!roomResult.length) return { success: false, error: "Room not found" };
        
        const room = roomResult[0];

        // Audit Capacity: Verify only active candidates count toward room capacity limit
        const allRoomCands = await dbClient.select().from(roomCandidates).where(eq(roomCandidates.roomId, roomId));
        const activeCount = allRoomCands.filter(c => 
            c.status !== 'expired' && 
            c.status !== 'bounced' && 
            c.status !== 'failed' && 
            c.pipelineStatus !== 'rejected' && 
            c.pipelineStatus !== 'archived'
        ).length;

        if (activeCount >= room.maxCandidates) {
            return { success: false, error: "Room Full: Capacity reached." };
        }
        
        // Generate secure token
        const token = crypto.randomBytes(32).toString('hex');
        
        // Normalize Email Casing (lowercase and trimmed)
        const email = candidateEmail.trim().toLowerCase();

        // Wrap insertions inside a single transaction to guarantee consistency
        const invite = await dbClient.transaction(async (tx) => {
            // 1. Ensure Candidate exists
            let candidateId: string;
            const existingCandidates = await tx.select().from(candidates).where(
                and(eq(candidates.email, email), eq(candidates.organizationId, room.organizationId))
            );

            if (existingCandidates.length > 0) {
                candidateId = existingCandidates[0].id;
            } else {
                const [newCand] = await tx.insert(candidates).values({
                    email,
                    fullName: candidateName,
                    organizationId: room.organizationId
                }).returning({ id: candidates.id });
                candidateId = newCand.id;
            }

            // 2. Ensure roomCandidates record exists (status defaults to 'invited')
            let roomCandId: string;
            const existingRoomCands = await tx.select().from(roomCandidates).where(
                and(eq(roomCandidates.roomId, room.id), eq(roomCandidates.candidateEmail, email))
            );

            if (existingRoomCands.length > 0) {
                roomCandId = existingRoomCands[0].id;
            } else {
                const [newRoomCand] = await tx.insert(roomCandidates).values({
                    roomId: room.id,
                    candidateEmail: email,
                    candidateName,
                    status: 'invited'
                }).returning({ id: roomCandidates.id });
                roomCandId = newRoomCand.id;
            }

            // 3. Create Invitation
            const [newInvite] = await tx.insert(candidateInvitations).values({
                organizationId: room.organizationId,
                roomId: room.id,
                candidateEmail: email,
                candidateName,
                token,
                status: 'pending',
                expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
            }).returning();

            return { invite: newInvite, candidateId, roomCandId };
        });

        await createAuditLog({
            userId: authResult.user?.id,
            userEmail: authResult.userEmail,
            organizationId: authResult.orgId,
            action: "invite_candidate",
            targetType: "candidate",
            targetId: invite.invite.id,
            severity: "info",
            metadata: { candidateEmail: email, candidateName, roomId }
        });

        // Get Org name
        const orgs = await dbClient.select().from(organizations).where(eq(organizations.id, room.organizationId));
        const orgName = orgs.length ? orgs[0].name : "InterviewAI";
        const roleTitle = room.roomConfig ? (room.roomConfig as any).roleTitle || room.name : room.name;
        
        const baseUrl = process.env.NEXT_PUBLIC_APP_URL;
        if (!baseUrl) throw new Error("NEXT_PUBLIC_APP_URL is not set");
        const inviteUrl = `${baseUrl}/join/${room.roomCode}?token=${token}`;
        
        // Pass candidateId and inviteId to the email dispatch to facilitate webhook tracking
        const emailResult = await sendInterviewLinkEmail(
            email,
            candidateName,
            orgName,
            roleTitle,
            inviteUrl,
            room.organizationId,
            invite.candidateId,
            authResult.userEmail || undefined,
            invite.invite.id,
            roomId
        );

        if (!emailResult.success) {
            // Update candidate status to failed since the recipient cannot receive it
            await dbClient.update(roomCandidates)
                .set({ status: 'failed' })
                .where(eq(roomCandidates.id, invite.roomCandId));

            return { success: false, error: `DELIVERY FAILED: ${emailResult.error || "Email delivery failed"}` };
        }

        return { success: true, invitation: invite.invite };
    } catch (e: any) {
        console.error("Failed to invite candidate:", e);
        return { success: false, error: e.message || "Failed to invite candidate" };
    }
}

export async function getRoomsAction() {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return { success: false, error: "Unauthorized" };

        const dbClient = db!;
        const userRecs = await dbClient.select().from(users).where(eq(users.id, user.id)).limit(1);
        const userRec = userRecs[0];
        if (!userRec || !userRec.organizationId) {
            return { success: false, error: "No organization found" };
        }

        const rooms = await dbClient.select().from(interviewRooms).where(eq(interviewRooms.organizationId, userRec.organizationId));
        return { success: true, rooms };
    } catch (e: any) {
        console.error("Failed to get rooms:", e);
        return { success: false, error: e.message || "Failed to get rooms" };
    }
}

export async function retryInviteAction(roomId: string, candidateEmail: string, candidateName: string) {
    try {
        const email = candidateEmail.trim().toLowerCase();
        // Reset roomCandidates status to 'invited' so we can retry cleanly
        await db.update(roomCandidates)
            .set({ status: 'invited', deliveredAt: null, openedAt: null, bouncedAt: null })
            .where(and(eq(roomCandidates.roomId, roomId), eq(roomCandidates.candidateEmail, email)));

        // Call the main invitation dispatch action
        return await inviteCandidateAction(roomId, email, candidateName);
    } catch (e: any) {
        console.error("Failed to retry invite:", e);
        return { success: false, error: e.message || "Failed to retry invitation" };
    }
}

export async function getInviteLinkAction(roomId: string, candidateEmail: string) {
    try {
        const email = candidateEmail.trim().toLowerCase();
        const invites = await db.select().from(candidateInvitations).where(and(
            eq(candidateInvitations.roomId, roomId),
            eq(candidateInvitations.candidateEmail, email)
        )).orderBy(desc(candidateInvitations.createdAt)).limit(1);

        if (invites.length === 0) return { success: false, error: "Invitation not found" };

        const roomResult = await db.select().from(interviewRooms).where(eq(interviewRooms.id, roomId)).limit(1);
        if (roomResult.length === 0) return { success: false, error: "Room not found" };
        const room = roomResult[0];

        const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://interviewai.qzz.io";
        const inviteUrl = `${baseUrl}/join/${room.roomCode}?token=${invites[0].token}`;
        return { success: true, inviteUrl };
    } catch (e: any) {
        console.error("Failed to get invite link:", e);
        return { success: false, error: e.message || "Failed to retrieve link" };
    }
}

export async function markCandidateInvalidAction(candidateId: string) {
    try {
        await db.update(roomCandidates).set({ status: 'expired' }).where(eq(roomCandidates.id, candidateId));
        return { success: true };
    } catch (e: any) {
        console.error("Failed to mark candidate invalid:", e);
        return { success: false, error: e.message || "Failed to update status" };
    }
}
