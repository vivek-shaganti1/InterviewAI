import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { candidateInvitations, auditTrail } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export const runtime = "edge";

export async function POST(req: Request) {
    try {
        const { token, candidateEmail } = await req.json();

        if (!token || !candidateEmail) {
            return NextResponse.json({ error: "Missing token or email" }, { status: 400 });
        }

        // 1. Fetch Invite
        const invites = await db.select().from(candidateInvitations).where(eq(candidateInvitations.token, token));
        
        if (invites.length === 0) {
            return NextResponse.json({ error: "Invalid token" }, { status: 401 });
        }

        const invite = invites[0];

        // 2. Expiration Check
        if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
            await db.update(candidateInvitations).set({ status: 'expired' }).where(eq(candidateInvitations.id, invite.id));
            return NextResponse.json({ error: "Token has expired" }, { status: 401 });
        }

        // 3. Status / Replay Check
        if (invite.status === 'revoked') {
            return NextResponse.json({ error: "Invite has been revoked" }, { status: 403 });
        }
        
        if (invite.status === 'accepted') {
            // Replay attack prevention: token is single use for initial bind.
            // If they are logging in again, they should use a session cookie, not the token URL.
            // For now, we'll reject it if they try to reuse the invite link.
            return NextResponse.json({ error: "Invite has already been accepted. Please log in directly." }, { status: 403 });
        }

        // 4. Strict Email Match (Account Linking)
        if (invite.candidateEmail.toLowerCase() !== candidateEmail.toLowerCase()) {
            return NextResponse.json({ error: "Email mismatch. You must log in with the invited email address." }, { status: 403 });
        }

        // 5. Accept Invite (Single-use consume)
        await db.update(candidateInvitations)
            .set({ status: 'accepted' })
            .where(eq(candidateInvitations.id, invite.id));

        // 6. Audit Logging
        await db.insert(auditTrail).values({
            candidateEmail: invite.candidateEmail,
            organizationId: invite.organizationId,
            roomId: invite.roomId,
            inviteId: invite.id,
            action: 'candidate_verified',
            metadata: { message: "Candidate successfully bound invite to verified email" }
        });

        return NextResponse.json({
            success: true,
            invite: {
                id: invite.id,
                organizationId: invite.organizationId,
                roomId: invite.roomId,
                candidateName: invite.candidateName,
                candidateEmail: invite.candidateEmail
            }
        });

    } catch (error: any) {
        console.error("Invite Verification Error:", error);
        if (error.detail) console.error("Error Detail:", error.detail);
        if (error.code) console.error("Error Code:", error.code);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
