import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { candidateInvitations, auditTrail } from "@/lib/db/schema";
import { randomUUID } from "crypto";
import { sendEmail, emailTemplates } from "@/lib/email/resend";
import { organizations, interviewRooms } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(req: Request) {
    try {
        const { organizationId, roomId, candidateEmail, candidateName } = await req.json();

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
        const host = req.headers.get('host') || 'localhost:3000';
        const protocol = host.includes('localhost') ? 'http' : 'https';
        const baseUrl = process.env.NEXT_PUBLIC_APP_URL || `${protocol}://${host}`;
        const inviteUrl = `${baseUrl}/join/${roomCode}?token=${token}`;

        // 4. Send Email via Resend
        let emailSent = false;
        try {
            const emailResult = await sendEmail({
                to: candidateEmail,
                subject: `You've been invited to interview at ${orgName}`,
                html: emailTemplates.invitation(candidateName, orgName, role, inviteUrl),
                type: 'invitation',
                organizationId
            });
            emailSent = emailResult.success;
        } catch (emailErr) {
            console.error("Failed to send invitation email (non-blocking):", emailErr);
        }

        // 5. Send Notification to Recruiter
        // In a real app we'd fetch the recruiter's email
        // For now we simulate it if we had their email.

        return NextResponse.json({
            success: true,
            inviteToken: token,
            inviteUrl,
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
