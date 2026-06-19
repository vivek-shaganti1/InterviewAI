import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { candidateInvitations, auditTrail } from "@/lib/db/schema";
import { randomUUID } from "crypto";
import { sendInterviewLinkEmail } from "@/lib/email/resend";
import { organizations, interviewRooms } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(req: Request) {
    try {
        const { organizationId, roomId, candidateEmail, candidateName, recruiterEmail } = await req.json();

        if (!organizationId || !roomId || !candidateEmail || !candidateName) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        const token = randomUUID();
        
        // 1. Create Invite
        const [invite] = await db.insert(candidateInvitations).values({
            organizationId,
            roomId,
            candidateEmail,
            candidateName,
            token,
            status: 'pending',
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days expiration
        }).returning();

        console.log("[INVITE_CREATED] Invitation record written to database", {
            inviteId: invite.id,
            organizationId,
            roomId,
            candidateEmail
        });

        // 2. Audit Trail
        await db.insert(auditTrail).values({
            candidateEmail,
            organizationId,
            roomId,
            inviteId: invite.id,
            action: 'invite_created',
            metadata: { message: "Recruiter generated single-use invite token" }
        });

        // 3. Fetch Organization and Room for email template
        const orgRes = await db.select().from(organizations).where(eq(organizations.id, organizationId)).limit(1);
        const orgName = orgRes[0]?.name || "An Organization";

        const roomRes = await db.select().from(interviewRooms).where(eq(interviewRooms.id, roomId)).limit(1);
        const role = roomRes[0]?.name || "a position";
        const roomCode = roomRes[0]?.roomCode || "";

        // Fallback resolution strategy for base URL:
        // Priority 1: process.env.NEXT_PUBLIC_APP_URL
        // Priority 2: req.headers.get("origin")
        // Priority 3: req.headers.get("host")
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
            candidateEmail,
            inviteUrl
        });

        // 4. Send Email via Resend
        let emailSent = false;
        console.log("[EMAIL_DISPATCH_STARTED] Initiating email delivery via Resend provider", {
            inviteId: invite.id,
            organizationId,
            roomId,
            candidateEmail
        });

        try {
            const emailResult = await sendInterviewLinkEmail(
                candidateEmail,
                candidateName,
                orgName,
                role,
                inviteUrl,
                organizationId,
                undefined,
                recruiterEmail || undefined
            );
            
            emailSent = emailResult.success;
            if (emailSent) {
                console.log("[EMAIL_DISPATCH_SUCCESS] Email dispatched successfully", {
                    inviteId: invite.id,
                    organizationId,
                    roomId,
                    candidateEmail,
                    providerId: emailResult.id
                });
            } else {
                console.warn("[EMAIL_DISPATCH_FAILED] Email dispatch failed", {
                    inviteId: invite.id,
                    organizationId,
                    roomId,
                    candidateEmail,
                    error: emailResult.error || "Unknown provider error"
                });
            }
        } catch (emailErr: any) {
            console.error("[EMAIL_DISPATCH_FAILED] Email dispatch threw exception", {
                inviteId: invite.id,
                organizationId,
                roomId,
                candidateEmail,
                error: emailErr instanceof Error ? emailErr.message : String(emailErr)
            });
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
