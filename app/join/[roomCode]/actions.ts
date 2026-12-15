"use server";

import { db } from "@/lib/db/adapters/postgres";
import { auditTrail, candidateInvitations, roomCandidates, interviewRooms, candidates, interviewSessions } from "@/lib/db/schema";
import { eq, and, inArray, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { CONSENT_TEXT, CONSENT_VERSION } from "@/lib/interviewConsent";

export async function joinRoomAction(roomCode: string, token: string, consentVersion?: string): Promise<{ success: boolean; sessionId?: string; error?: string }> {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            return { success: false, error: "auth_required" };
        }

        if (!token) {
            return { success: false, error: "Invalid invitation link. Missing token." };
        }

        // Checked here as well as on the page: no interview without consent to
        // the wording the candidate was shown.
        if (consentVersion !== CONSENT_VERSION) {
            return { success: false, error: "Please refresh this page, read the consent text and tick the box to continue." };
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
        const requestHeaders = await headers();

        // One transaction under one lock: a double click or a second tab waits
        // here and then resumes the session the first one created.
        return await db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`join:${room.id}:${invite.candidateEmail.toLowerCase()}`}, 0))`);
        const [freshInvite] = await tx.select({ status: candidateInvitations.status }).from(candidateInvitations).where(eq(candidateInvitations.id, invite.id));
        if (!freshInvite || !['pending', 'accepted'].includes(freshInvite.status)) {
            return { success: false, error: "Invitation not found, expired, or already used." };
        }
        const isReEntry = freshInvite.status === 'accepted';
        const recordConsent = (candidate: string, sessionId: string) => tx.insert(auditTrail).values({
            candidateId: candidate,
            candidateEmail: invite.candidateEmail,
            organizationId: room.organizationId,
            roomId: room.id,
            inviteId: invite.id,
            action: 'interview_consent',
            metadata: { sessionId, consentVersion: CONSENT_VERSION, consentText: CONSENT_TEXT },
            ipAddress: requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
            userAgent: requestHeaders.get('user-agent')?.slice(0, 500) || null,
        });

        // Ensure candidate exists in `candidates` table (create if not)
        let candidateId: string;
        const existingCandidates = await tx.select().from(candidates).where(
            and(eq(candidates.email, invite.candidateEmail), eq(candidates.organizationId, room.organizationId))
        );

        if (existingCandidates.length > 0) {
            candidateId = existingCandidates[0].id;
        } else {
            const newCandidate = await tx.insert(candidates).values({
                email: invite.candidateEmail,
                fullName: invite.candidateName,
                organizationId: room.organizationId
            }).returning();
            candidateId = newCandidate[0].id;
        }

        // Create Room Candidate (if they don't already exist for this room)
        let roomCandidateId: string;
        const existingRoomCand = await tx.select().from(roomCandidates).where(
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
            await tx.update(roomCandidates).set({
                status: 'joined',
                pipelineStatus: 'interview_in_progress',
                joinedAt: existingRoomCand[0].joinedAt ?? new Date()
            }).where(eq(roomCandidates.id, roomCandidateId));
        } else {
            const newRoomCand = await tx.insert(roomCandidates).values({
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
                const existingSessions = await tx.select().from(interviewSessions).where(
                    eq(interviewSessions.id, existingSessionId)
                );
                const existingSession = existingSessions[0];
                if (existingSession && existingSession.status === "in_progress") {
                    await tx.update(roomCandidates).set({
                        status: 'joined',
                        pipelineStatus: 'interview_in_progress',
                        joinedAt: existingRoomCand[0].joinedAt ?? new Date()
                    }).where(eq(roomCandidates.id, roomCandidateId));

                    await recordConsent(candidateId, existingSession.id);
                    return { success: true, sessionId: existingSession.id };
                }
                if (existingSession && existingSession.status !== "in_progress") {
                    return { success: false, error: "This interview has already been completed." };
                }
            }
        }

        // Create Interview Session
        const session = await tx.insert(interviewSessions).values({
            candidateId,
            organizationId: room.organizationId,
            status: "in_progress",
            roleAppliedFor: room.roomConfig ? (room.roomConfig as any).roleTitle || room.name : room.name,
            startedAt: new Date()
        }).returning();

        // Update RoomCandidate with sessionId and mark invite as accepted
        await tx.update(roomCandidates).set({
            sessionId: session[0].id,
            status: 'joined',
            pipelineStatus: 'interview_in_progress',
            joinedAt: new Date()
        }).where(eq(roomCandidates.id, roomCandidateId));
        await tx.update(candidateInvitations).set({ status: 'accepted' }).where(eq(candidateInvitations.id, invite.id));

        await recordConsent(candidateId, session[0].id);
        return { success: true, sessionId: session[0].id };
        });
    } catch (error) {
        console.error("Failed to join room:", error);
        return { success: false, error: "We could not open your interview. Please try again." };
    }
}
