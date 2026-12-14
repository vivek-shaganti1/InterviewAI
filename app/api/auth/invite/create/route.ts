import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { candidateInvitations, auditTrail, candidates, roomCandidates, organizations, interviewRooms } from "@/lib/db/schema";
import { randomUUID } from "crypto";
import { sendInterviewLinkEmail } from "@/lib/email/resend";
import { eq, and } from "drizzle-orm";
import { requireOrgPermission } from "@/lib/auth/api-guard";

export async function POST(req: Request) {
    try {
        const { roomId, candidateEmail, candidateName, recruiterEmail } = await req.json();

        // AuthZ: this endpoint injects candidates into a tenant and sends branded
        // email from a verified domain. It was previously unauthenticated and took
        // the target organization straight from the request body (spam relay +
        // cross-tenant write). The org is now derived from the caller's session and
        // any body-supplied `organizationId` is deliberately ignored.
        const auth = await requireOrgPermission("invite_candidate");
        if (auth.response) return auth.response;
        const organizationId = auth.ctx.orgId;

        if (!roomId || !candidateEmail) {
            return NextResponse.json({ error: "Missing roomId or candidateEmail" }, { status: 400 });
        }

        // Fetch Room to verify capacity — scoped to the caller's organization so a
        // recruiter cannot invite into another tenant's room.
        const roomRes = await db
            .select()
            .from(interviewRooms)
            .where(and(eq(interviewRooms.id, roomId), eq(interviewRooms.organizationId, organizationId)))
            .limit(1);
        const room = roomRes[0];
        if (!room) {
            return NextResponse.json({ error: "Room not found" }, { status: 404 });
        }
        if (room.status !== 'active' || (room.expiresAt && new Date(room.expiresAt) < new Date())) {
            return NextResponse.json({ error: "This room is not accepting candidates (paused, archived or expired)." }, { status: 400 });
        }

        // Audit Capacity: Verify only active candidates count toward room capacity limit
        const allRoomCands = await db.select().from(roomCandidates).where(eq(roomCandidates.roomId, roomId));
        const activeCount = allRoomCands.filter(c => 
            c.status !== 'expired' && 
            c.status !== 'bounced' && 
            c.status !== 'failed' && 
            c.pipelineStatus !== 'rejected' && 
            c.pipelineStatus !== 'archived'
        ).length;

        if (activeCount >= room.maxCandidates) {
            return NextResponse.json({ error: "Room Full: Capacity reached." }, { status: 400 });
        }

        const token = randomUUID();
        const email = candidateEmail.trim().toLowerCase();

        // Wrap operations inside a single transaction to prevent inconsistencies
        const { invite, candidateId, roomCandId } = await db.transaction(async (tx) => {
            // 1. Ensure Candidate exists
            let candidateId: string;
            const existingCandidates = await tx.select().from(candidates).where(
                and(eq(candidates.email, email), eq(candidates.organizationId, organizationId))
            );

            if (existingCandidates.length > 0) {
                candidateId = existingCandidates[0].id;
            } else {
                const [newCand] = await tx.insert(candidates).values({
                    email,
                    fullName: candidateName,
                    organizationId
                }).returning({ id: candidates.id });
                candidateId = newCand.id;
            }

            // 2. Ensure roomCandidates record exists
            let roomCandId: string;
            const existingRoomCands = await tx.select().from(roomCandidates).where(
                and(eq(roomCandidates.roomId, roomId), eq(roomCandidates.candidateEmail, email))
            );

            if (existingRoomCands.length > 0) {
                roomCandId = existingRoomCands[0].id;
            } else {
                const [newRoomCand] = await tx.insert(roomCandidates).values({
                    roomId,
                    candidateEmail: email,
                    candidateName,
                    status: 'invited'
                }).returning({ id: roomCandidates.id });
                roomCandId = newRoomCand.id;
            }

            // 3. Create Invite
            const [newInvite] = await tx.insert(candidateInvitations).values({
                organizationId,
                roomId,
                candidateEmail: email,
                candidateName,
                token,
                status: 'pending',
                expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days expiration
            }).returning();

            // 4. Audit Trail
            await tx.insert(auditTrail).values({
                candidateEmail: email,
                organizationId,
                roomId,
                inviteId: newInvite.id,
                action: 'invite_created',
                metadata: { message: "Recruiter generated single-use invite token" }
            });

            return { invite: newInvite, candidateId, roomCandId };
        });

        console.log("[INVITE_CREATED] Invitation record and room candidate written transactional to database", {
            inviteId: invite.id,
            organizationId,
            roomId,
            candidateEmail: email
        });

        // 3. Fetch Organization and Room for email template
        const orgRes = await db.select().from(organizations).where(eq(organizations.id, organizationId)).limit(1);
        const orgName = orgRes[0]?.name || "An Organization";

        const roomRes2 = await db.select().from(interviewRooms).where(eq(interviewRooms.id, roomId)).limit(1);
        const role = roomRes2[0]?.name || "a position";
        const roomCode = roomRes2[0]?.roomCode || "";

        // Fallback resolution strategy for base URL:
        let baseUrl = process.env.NEXT_PUBLIC_APP_URL || req.headers.get("origin") || "";
        if (!baseUrl) {
            const host = req.headers.get("host");
            if (host) {
                baseUrl = `https://${host}`;
            } else {
                console.warn("[Invite Warning] Both origin and host headers are missing. Falling back to default URL.");
                baseUrl = "https://interviewai.qzz.io";
            }
        }

        const inviteUrl = `${baseUrl}/join/${roomCode}?token=${token}`;

        console.log("[INVITE_LINK_GENERATED] Verification URL generated", {
            inviteId: invite.id,
            organizationId,
            roomId,
            candidateEmail: email,
            inviteUrl
        });

        // 4. Send Email via Resend
        let emailSent = false;
        let dispatchError = "";
        console.log("[EMAIL_DISPATCH_STARTED] Initiating email delivery via Resend provider", {
            inviteId: invite.id,
            organizationId,
            roomId,
            candidateEmail: email
        });

        try {
            const emailResult = await sendInterviewLinkEmail(
                email,
                candidateName,
                orgName,
                role,
                inviteUrl,
                organizationId,
                candidateId,
                recruiterEmail || undefined,
                invite.id,
                roomId
            );
            
            emailSent = emailResult.success;
            if (emailSent) {
                console.log("[EMAIL_DISPATCH_SUCCESS] Email dispatched successfully", {
                    inviteId: invite.id,
                    organizationId,
                    roomId,
                    candidateEmail: email,
                    providerId: emailResult.id
                });
            } else {
                dispatchError = emailResult.error || "Unknown provider error";
                console.warn("[EMAIL_DISPATCH_FAILED] Email dispatch failed", {
                    inviteId: invite.id,
                    organizationId,
                    roomId,
                    candidateEmail: email,
                    error: dispatchError
                });
            }
        } catch (emailErr: any) {
            dispatchError = emailErr instanceof Error ? emailErr.message : String(emailErr);
            console.error("[EMAIL_DISPATCH_FAILED] Email dispatch threw exception", {
                inviteId: invite.id,
                organizationId,
                roomId,
                candidateEmail: email,
                error: dispatchError
            });
        }

        if (!emailSent) {
            // Update candidate status to failed since the recipient cannot receive it
            await db.update(roomCandidates)
                .set({ status: 'failed' })
                .where(eq(roomCandidates.id, roomCandId));

            return NextResponse.json({
                success: false,
                error: "DELIVERY FAILED",
                message: dispatchError || "Email dispatch failed"
            }, { status: 400 });
        }

        return NextResponse.json({
            success: true,
            inviteToken: token,
            inviteUrl,
            invitationCreated: true,
            emailSent
        });

    } catch (error: any) {
        console.error("Invite Creation Error:", error);
        console.error("Stringified Error:", JSON.stringify(error, null, 2));
        if (error.detail) console.error("Error Detail:", error.detail);
        if (error.code) console.error("Error Code:", error.code);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
