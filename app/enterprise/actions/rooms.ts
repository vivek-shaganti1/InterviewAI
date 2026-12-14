"use server";

import { db } from "@/lib/db/adapters/postgres";
import { candidateInvitations, interviewRooms, organizations, recruiters, users, candidates, roomCandidates } from "@/lib/db/schema";
import { withRoomCodeRetry } from "@/lib/enterprise/room-config";
import { eq, and, desc, sql, inArray } from "drizzle-orm";
import crypto from "crypto";
import { sendInterviewLinkEmail } from "@/lib/email/resend";
import { createClient } from "@/utils/supabase/server";

import { verifyUserPermission } from "@/lib/auth/rbac";
import { createAuditLog } from "@/lib/auth/audit";
import { revalidatePath } from "next/cache";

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
        // Paused, archived or expired rooms cannot take new candidates; the
        // email used to go out and the candidate then hit "room not active".
        if (room.status !== 'active') {
            return { success: false, error: `This room is ${room.status}. Reactivate it before inviting candidates.` };
        }
        if (room.expiresAt && new Date(room.expiresAt) < new Date()) {
            return { success: false, error: "This room has expired. Extend or duplicate it before inviting candidates." };
        }

        // Capacity counts candidates still in play. Bounced/failed invites do
        // not take a seat (matching the room page and the API invite path),
        // and re-inviting an email already in the room does not need a new seat.
        const allRoomCands = await dbClient.select().from(roomCandidates).where(eq(roomCandidates.roomId, roomId));
        const normalizedEmail = candidateEmail.trim().toLowerCase();
        const alreadyInRoom = allRoomCands.some(c => c.candidateEmail.toLowerCase() === normalizedEmail);
        const activeCount = alreadyInRoom ? 0 : allRoomCands.filter(c =>
            !['expired', 'cancelled', 'archived', 'rejected', 'bounced', 'failed'].includes(c.status)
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

        revalidatePath("/enterprise/rooms");
        revalidatePath(`/enterprise/rooms/${roomId}`);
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
        const authResult = await verifyUserPermission('invite_candidate');
        if (!authResult.authorized) {
            return { success: false, error: authResult.error };
        }

        // Confirm the room belongs to the caller's organization before touching its candidates.
        const ownedRooms = await db.select({ id: interviewRooms.id })
            .from(interviewRooms)
            .where(and(
                eq(interviewRooms.id, roomId),
                eq(interviewRooms.organizationId, authResult.orgId!)
            ))
            .limit(1);
        if (ownedRooms.length === 0) return { success: false, error: "Room not found" };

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
        // Server actions are publicly callable POST endpoints: this returns a live
        // join token, so it must be authenticated and org-scoped.
        const authResult = await verifyUserPermission('invite_candidate');
        if (!authResult.authorized) {
            return { success: false, error: authResult.error };
        }

        const email = candidateEmail.trim().toLowerCase();
        const invites = await db.select().from(candidateInvitations).where(and(
            eq(candidateInvitations.roomId, roomId),
            eq(candidateInvitations.candidateEmail, email),
            eq(candidateInvitations.organizationId, authResult.orgId!)
        )).orderBy(desc(candidateInvitations.createdAt)).limit(1);

        if (invites.length === 0) return { success: false, error: "Invitation not found" };

        const roomResult = await db.select().from(interviewRooms).where(and(
            eq(interviewRooms.id, roomId),
            eq(interviewRooms.organizationId, authResult.orgId!)
        )).limit(1);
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
        const authResult = await verifyUserPermission('invite_candidate');
        if (!authResult.authorized) {
            return { success: false, error: authResult.error };
        }

        // Join through the room so the mutation cannot cross organization boundaries.
        const cands = await db.select({ id: roomCandidates.id, roomId: roomCandidates.roomId, email: roomCandidates.candidateEmail })
            .from(roomCandidates)
            .innerJoin(interviewRooms, eq(roomCandidates.roomId, interviewRooms.id))
            .where(and(
                eq(roomCandidates.id, candidateId),
                eq(interviewRooms.organizationId, authResult.orgId!)
            ))
            .limit(1);

        if (cands.length === 0) return { success: false, error: "Candidate not found" };

        const roomId = cands[0].roomId;
        await db.update(roomCandidates).set({ status: 'expired' }).where(eq(roomCandidates.id, candidateId));
        // Also revoke the invite link itself; marking the row alone left the
        // emailed link working, and joining reset the row to "joined".
        await db.update(candidateInvitations)
            .set({ status: 'revoked' })
            .where(and(
                eq(candidateInvitations.roomId, roomId),
                sql`lower(${candidateInvitations.candidateEmail}) = ${cands[0].email.toLowerCase()}`,
                inArray(candidateInvitations.status, ['pending', 'accepted'])
            ));
        revalidatePath("/enterprise/rooms");
        revalidatePath(`/enterprise/rooms/${roomId}`);
        return { success: true };
    } catch (e: any) {
        console.error("Failed to mark candidate invalid:", e);
        return { success: false, error: e.message || "Failed to update status" };
    }
}

export async function updateRoomConfigAction(roomId: string, updates: { name?: string; maxCandidates?: number; status?: string; roomConfig?: any }) {
    try {
        const authResult = await verifyUserPermission('create_room');
        if (!authResult.authorized) {
            return { success: false, error: authResult.error };
        }

        const dbClient = db!;
        const currentRooms = await dbClient.select().from(interviewRooms).where(and(
            eq(interviewRooms.id, roomId),
            eq(interviewRooms.organizationId, authResult.orgId!)
        ));
        if (currentRooms.length === 0) return { success: false, error: "Room not found" };
        const room = currentRooms[0];

        const valuesToSet: any = {
            updatedAt: new Date(),
        };
        if (updates.name !== undefined) valuesToSet.name = updates.name;
        if (updates.maxCandidates !== undefined) valuesToSet.maxCandidates = updates.maxCandidates;
        if (updates.status !== undefined) valuesToSet.status = updates.status;
        if (updates.roomConfig !== undefined) {
            valuesToSet.roomConfig = {
                ...(room.roomConfig as any || {}),
                ...updates.roomConfig
            };
        }

        const [updatedRoom] = await dbClient.update(interviewRooms)
            .set(valuesToSet)
            .where(and(
                eq(interviewRooms.id, roomId),
                eq(interviewRooms.organizationId, authResult.orgId!)
            ))
            .returning();

        await createAuditLog({
            userId: authResult.user?.id,
            userEmail: authResult.userEmail,
            organizationId: authResult.orgId,
            action: "update_room_config",
            targetType: "room",
            targetId: roomId,
            severity: "info",
            metadata: { updates }
        });

        revalidatePath("/enterprise/rooms");
        revalidatePath(`/enterprise/rooms/${roomId}`);
        return { success: true, room: updatedRoom };
    } catch (e: any) {
        console.error("Failed to update room config:", e);
        return { success: false, error: e.message || "Failed to update room" };
    }
}

export async function duplicateRoomAction(roomId: string) {
    try {
        const authResult = await verifyUserPermission('create_room');
        if (!authResult.authorized) {
            return { success: false, error: authResult.error };
        }

        const dbClient = db!;
        const rooms = await dbClient.select().from(interviewRooms).where(and(
            eq(interviewRooms.id, roomId),
            eq(interviewRooms.organizationId, authResult.orgId!)
        ));
        if (rooms.length === 0) return { success: false, error: "Room not found" };
        const room = rooms[0];

        const newName = `${room.name} (Copy)`;

        // interview_rooms.created_by FKs to recruiters.id, and a recruiters row
        // only exists for 'manager' signups — ensure one before inserting.
        await dbClient.insert(recruiters).values({ id: authResult.user!.id }).onConflictDoNothing();

        const duplicated = await withRoomCodeRetry(async (roomCode) => {
            const [row] = await dbClient.insert(interviewRooms).values({
                organizationId: room.organizationId,
                createdBy: authResult.user!.id,
                name: newName,
                roomCode,
                status: 'active',
                templateId: room.templateId,
                roomConfig: room.roomConfig,
                maxCandidates: room.maxCandidates,
                expiresAt: room.expiresAt
            }).returning();
            return row;
        });

        await createAuditLog({
            userId: authResult.user?.id,
            userEmail: authResult.userEmail,
            organizationId: authResult.orgId,
            action: "duplicate_room",
            targetType: "room",
            targetId: roomId,
            severity: "info",
            metadata: { newRoomId: duplicated.id }
        });

        return { success: true, room: duplicated };
    } catch (e: any) {
        console.error("Failed to duplicate room:", e);
        return { success: false, error: e.message || "Failed to duplicate room" };
    }
}

export async function archiveRoomAction(roomId: string) {
    try {
        const authResult = await verifyUserPermission('create_room');
        if (!authResult.authorized) {
            return { success: false, error: authResult.error };
        }

        const dbClient = db!;
        const [updatedRoom] = await dbClient.update(interviewRooms)
            .set({ status: 'archived', updatedAt: new Date() })
            .where(and(
                eq(interviewRooms.id, roomId),
                eq(interviewRooms.organizationId, authResult.orgId!)
            ))
            .returning();

        if (!updatedRoom) return { success: false, error: "Room not found" };

        await createAuditLog({
            userId: authResult.user?.id,
            userEmail: authResult.userEmail,
            organizationId: authResult.orgId,
            action: "archive_room",
            targetType: "room",
            targetId: roomId,
            severity: "info",
            metadata: { roomId }
        });

        return { success: true, room: updatedRoom };
    } catch (e: any) {
        console.error("Failed to archive room:", e);
        return { success: false, error: e.message || "Failed to archive room" };
    }
}

export async function deleteRoomAction(roomId: string) {
    try {
        const authResult = await verifyUserPermission('delete_room');
        if (!authResult.authorized) {
            return { success: false, error: authResult.error };
        }

        const dbClient = db!;

        // Verify the room belongs to the caller's organization before destroying anything.
        const ownedRooms = await dbClient.select({ id: interviewRooms.id })
            .from(interviewRooms)
            .where(and(
                eq(interviewRooms.id, roomId),
                eq(interviewRooms.organizationId, authResult.orgId!)
            ))
            .limit(1);
        if (ownedRooms.length === 0) return { success: false, error: "Room not found" };

        // Remove room candidate references first or let foreign keys handle if cascading is enabled
        // To be safe, we delete candidate invitations and room candidates associated with this room.
        await dbClient.delete(candidateInvitations).where(eq(candidateInvitations.roomId, roomId));
        await dbClient.delete(roomCandidates).where(eq(roomCandidates.roomId, roomId));
        await dbClient.delete(interviewRooms).where(and(
            eq(interviewRooms.id, roomId),
            eq(interviewRooms.organizationId, authResult.orgId!)
        ));

        await createAuditLog({
            userId: authResult.user?.id,
            userEmail: authResult.userEmail,
            organizationId: authResult.orgId,
            action: "delete_room",
            targetType: "room",
            targetId: roomId,
            severity: "warning",
            metadata: { roomId }
        });

        return { success: true };
    } catch (e: any) {
        console.error("Failed to delete room:", e);
        return { success: false, error: e.message || "Failed to delete room" };
    }
}

