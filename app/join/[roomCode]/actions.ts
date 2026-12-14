"use server";

import { db } from "@/lib/db/adapters/postgres";
import { candidateInvitations, roomCandidates, interviewRooms, candidates, interviewSessions } from "@/lib/db/schema";
import { eq, and, inArray } from "drizzle-orm";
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

        // Verify token in candidateInvitations. `accepted` is allowed through as
        // well so a reload, back-navigation or network blip does not permanently
        // lock the candidate out - identity and session state are re-checked below.
        const invites = await db.select().from(candidateInvitations).where(
            and(
                eq(candidateInvitations.token, token),
                inArray(candidateInvitations.status, ['pending', 'accepted'])
            )
        );

        if (!invites.length) {
            return { success: false, error: "Invitation not found, expired, or already used." };
        }

        const invite = invites[0];
        const isReEntry = invite.status === 'accepted';

        if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
            await db.update(candidateInvitations).set({ status: 'expired' }).where(eq(candidateInvitations.id, invite.id));
            return { success: false, error: "This invitation has expired." };
        }


        if (invite.candidateEmail.toLowerCase() !== user.email?.toLowerCase()) {
            return { success: false, error: "This invitation was sent to a different email address." };
        }

        // Verify room
        const rooms = await db.select().from(interviewRooms).where(eq(interviewRooms.id, invite.roomId));
        if (!rooms.length || rooms[0].status !== 'active') {
            return { success: false, error: "Interview room is no longer active." };
        }
        if (rooms[0].expiresAt && new Date(rooms[0].expiresAt) < new Date()) {
            return { success: false, error: "This interview room has expired." };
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
            // A recruiter marked this candidate invalid (or the slot was cancelled).
            if (['expired', 'cancelled', 'archived', 'rejected'].includes(existingRoomCand[0].status)) {
                return { success: false, error: "This invitation is no longer valid. Please contact the hiring team." };
            }
            if (existingRoomCand[0].status === 'completed') {
                return { success: false, error: "This interview has already been completed." };
            }

            // The invite flow always pre-creates this row, so this is the normal
            // path. Without these fields the recruiter's live SSE feed (which
            // filters on pipelineStatus) never shows the candidate.
            await db.update(roomCandidates).set({
                status: 'joined',
                pipelineStatus: 'interview_in_progress',
                joinedAt: existingRoomCand[0].joinedAt ?? new Date()
            }).where(eq(roomCandidates.id, roomCandidateId));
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

        // Re-entry: if this candidate already has an in-progress session for this
        // room, resume it instead of starting a second interview.
        if (isReEntry) {
            const existingSessionId = existingRoomCand[0]?.sessionId;
            if (existingSessionId) {
                const existingSessions = await db.select().from(interviewSessions).where(
                    eq(interviewSessions.id, existingSessionId)
                );
                const existingSession = existingSessions[0];
                if (existingSession && existingSession.status === "in_progress") {
                    await db.update(roomCandidates).set({
                        status: 'joined',
                        pipelineStatus: 'interview_in_progress',
                        joinedAt: existingRoomCand[0].joinedAt ?? new Date()
                    }).where(eq(roomCandidates.id, roomCandidateId));

                    return { success: true, sessionId: existingSession.id };
                }
                if (existingSession && existingSession.status !== "in_progress") {
                    return { success: false, error: "This interview has already been completed." };
                }
            }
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
        await db.update(roomCandidates).set({
            sessionId: session[0].id,
            status: 'joined',
            pipelineStatus: 'interview_in_progress',
            joinedAt: new Date()
        }).where(eq(roomCandidates.id, roomCandidateId));
        await db.update(candidateInvitations).set({ status: 'accepted' }).where(eq(candidateInvitations.id, invite.id));

        return { success: true, sessionId: session[0].id };
    } catch (error: any) {
        console.error("Failed to join room:", error);
        return { success: false, error: error.message || "Failed to join room" };
    }
}
