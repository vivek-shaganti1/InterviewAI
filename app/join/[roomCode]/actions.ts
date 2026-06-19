"use server";

import { db } from "@/lib/db/adapters/postgres";
import { candidateInvitations, roomCandidates, interviewRooms, candidates, interviewSessions } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";

export async function joinRoomAction(roomCode: string, token: string) {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            return { success: false, error: "auth_required" };
        }

        if (!token) {
            return { success: false, error: "Invalid invitation link. Missing token." };
        }

        // Verify token in candidateInvitations
        const invites = await db.select().from(candidateInvitations).where(
            and(eq(candidateInvitations.token, token), eq(candidateInvitations.status, 'pending'))
        );

        if (!invites.length) {
            return { success: false, error: "Invitation not found, expired, or already used." };
        }

        const invite = invites[0];

        if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
            await db.update(candidateInvitations).set({ status: 'expired' }).where(eq(candidateInvitations.id, invite.id));
            return { success: false, error: "This invitation has expired." };
        }

        console.log("[Join Room Identity Verification]", JSON.stringify({
            invitedEmail: invite.candidateEmail,
            authenticatedEmail: user.email,
            userId: user.id,
            token,
            roomCode
        }, null, 2));

        if (invite.candidateEmail.toLowerCase() !== user.email?.toLowerCase()) {
            return { success: false, error: "This invitation was sent to a different email address." };
        }

        // Verify room
        const rooms = await db.select().from(interviewRooms).where(eq(interviewRooms.id, invite.roomId));
        if (!rooms.length || rooms[0].status !== 'active') {
            return { success: false, error: "Interview room is no longer active." };
        }
        
        const room = rooms[0];

        // Ensure candidate exists in `candidates` table (create if not)
        let candidateId: string;
        const existingCandidates = await db.select().from(candidates).where(
            and(eq(candidates.email, invite.candidateEmail), eq(candidates.organizationId, room.organizationId))
        );

        if (existingCandidates.length > 0) {
            candidateId = existingCandidates[0].id;
        } else {
            const newCandidate = await db.insert(candidates).values({
                email: invite.candidateEmail,
                fullName: invite.candidateName,
                organizationId: room.organizationId
            }).returning();
            candidateId = newCandidate[0].id;
        }

        // Create Room Candidate (if they don't already exist for this room)
        let roomCandidateId: string;
        const existingRoomCand = await db.select().from(roomCandidates).where(
            and(eq(roomCandidates.roomId, room.id), eq(roomCandidates.candidateEmail, invite.candidateEmail))
        );

        if (existingRoomCand.length > 0) {
            roomCandidateId = existingRoomCand[0].id;
        } else {
            const newRoomCand = await db.insert(roomCandidates).values({
                roomId: room.id,
                candidateEmail: invite.candidateEmail,
                candidateName: invite.candidateName,
                status: 'joined',
                pipelineStatus: 'interview_in_progress',
                joinedAt: new Date()
            }).returning();
            roomCandidateId = newRoomCand[0].id;
        }

        // Create Interview Session
        const session = await db.insert(interviewSessions).values({
            candidateId,
            organizationId: room.organizationId,
            status: "in_progress",
            roleAppliedFor: room.roomConfig ? (room.roomConfig as any).roleTitle || room.name : room.name,
            startedAt: new Date()
        }).returning();

        // Update RoomCandidate with sessionId and mark invite as accepted
        await db.update(roomCandidates).set({ sessionId: session[0].id }).where(eq(roomCandidates.id, roomCandidateId));
        await db.update(candidateInvitations).set({ status: 'accepted' }).where(eq(candidateInvitations.id, invite.id));

        return { success: true, sessionId: session[0].id };
    } catch (error: any) {
        console.error("Failed to join room:", error);
        return { success: false, error: error.message || "Failed to join room" };
    }
}
