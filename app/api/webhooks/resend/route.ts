import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { emailLogs, roomCandidates, candidateInvitations } from "@/lib/db/schema";
import { eq, desc, and } from "drizzle-orm";
import { Resend } from "resend";

export async function POST(req: Request) {
    try {
        const payload = await req.text();
        
        // 1. Extract signature headers
        const svixId = req.headers.get("svix-id");
        const svixTimestamp = req.headers.get("svix-timestamp");
        const svixSignature = req.headers.get("svix-signature");

        if (!svixId || !svixTimestamp || !svixSignature) {
            console.error("[Resend Webhook Error] Missing required Svix headers");
            return NextResponse.json({ error: "Missing signature headers" }, { status: 401 });
        }

        // 2. Validate webhook secret
        const webhookSecret = process.env.RESEND_WEBHOOK_SECRET;
        if (!webhookSecret) {
            console.error("[Resend Webhook Error] RESEND_WEBHOOK_SECRET is not configured in Vercel");
            return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });
        }

        // 3. Verify signature
        try {
            const resend = new Resend(process.env.RESEND_API_KEY);
            resend.webhooks.verify({
                payload,
                headers: {
                    id: svixId,
                    timestamp: svixTimestamp,
                    signature: svixSignature,
                },
                webhookSecret,
            });
            console.log("[Resend Webhook] Signature verified successfully");
        } catch (verifyError: any) {
            console.error("[Resend Webhook Error] Signature verification failed:", verifyError.message || verifyError);
            return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
        }

        const body = JSON.parse(payload);
        console.log("[Resend Webhook Received]", JSON.stringify(body, null, 2));

        const eventType = body.type; // e.g. "email.delivered", "email.opened", "email.bounced"
        const emailId = body.data?.email_id; // Resend's internal email ID (matches providerId)

        if (!emailId) {
            return NextResponse.json({ error: "Missing email_id" }, { status: 400 });
        }

        // 1. Locate the matching email log
        const logs = await db.select().from(emailLogs).where(eq(emailLogs.providerId, emailId)).limit(1);
        if (logs.length === 0) {
            console.warn(`[Resend Webhook] No matching email log found for providerId: ${emailId}`);
            return NextResponse.json({ success: false, message: "Log not found" }, { status: 404 });
        }

        const emailLog = logs[0];

        // Idempotency: skip processing if already marked as the target state
        let status = "sent";
        const updateData: any = { updatedAt: new Date() };

        if (eventType === "email.delivered") {
            status = "delivered";
        } else if (eventType === "email.opened") {
            status = "opened";
            updateData.openedAt = new Date();
        } else if (eventType === "email.clicked") {
            status = "clicked";
            updateData.clickedAt = new Date();
        } else if (eventType === "email.bounced") {
            status = "bounced";
            updateData.bouncedAt = new Date();

            const bouncePayload = body.data?.bounce || {};
            const bounceType = bouncePayload.bounceType || "";
            const bounceSubType = bouncePayload.bounceSubType || "";
            const recipients = bouncePayload.bouncedRecipients || [];
            const diagnosticCode = recipients[0]?.diagnosticCode || "";
            const statusStr = recipients[0]?.status || "";

            let reason = "Domain Rejected";
            const lowerDiag = diagnosticCode.toLowerCase();
            if (lowerDiag.includes("mailbox full") || lowerDiag.includes("quota exceeded") || lowerDiag.includes("space")) {
                reason = "Mailbox Full";
            } else if (lowerDiag.includes("5.1.1") || lowerDiag.includes("unknown") || lowerDiag.includes("invalid") || lowerDiag.includes("does not exist") || statusStr === "5.1.1") {
                reason = "Invalid Address";
            } else if (bounceType === "Transient") {
                reason = "Temporary Failure";
            } else if (lowerDiag.includes("spf") || lowerDiag.includes("dkim") || lowerDiag.includes("dmarc")) {
                reason = "DMARC Failure";
            } else if (lowerDiag.includes("spam") || lowerDiag.includes("blocked") || lowerDiag.includes("blacklisted")) {
                reason = "Spam Block";
            } else if (diagnosticCode.length > 0) {
                reason = "SMTP Error";
            }

            updateData.metadata = {
                ...(emailLog.metadata as any || {}),
                bounceType,
                bounceSubType,
                diagnosticCode,
                smtpStatus: statusStr,
                bounceReason: reason
            };
        } else if (eventType === "email.complained") {
            status = "complained";
        }

        updateData.deliveryStatus = status;

        if (emailLog.deliveryStatus === status && status !== "opened" && status !== "clicked") {
            console.log(`[Resend Webhook] Event ${eventType} already processed for log ${emailLog.id}. Skipping idempotently.`);
            return NextResponse.json({ success: true, message: "Event already processed" });
        }

        // Update email log
        await db.update(emailLogs).set(updateData).where(eq(emailLogs.id, emailLog.id));
        console.log(`[Resend Webhook] Updated email_logs row ${emailLog.id} status to ${status}`);

        // 2. Extract Resend Custom Metadata Tags
        const tags = body.data?.tags || {};
        const invitationId = tags.invitationId;
        const roomId = tags.roomId;
        const candidateId = tags.candidateId;
        const recipientEmail = (emailLog.recipient || "").trim().toLowerCase();

        let resolvedCandidateRecord = null;
        let resolvedStrategy = "none";

        // Strategy A: Resolve using invitationId tag metadata
        if (invitationId) {
            const invites = await db.select().from(candidateInvitations).where(eq(candidateInvitations.id, invitationId)).limit(1);
            if (invites.length > 0) {
                const invite = invites[0];
                const inviteEmail = invite.candidateEmail.trim().toLowerCase();
                const matchedCands = await db.select()
                    .from(roomCandidates)
                    .where(and(
                        eq(roomCandidates.roomId, invite.roomId),
                        eq(roomCandidates.candidateEmail, inviteEmail)
                    ))
                    .limit(1);
                
                if (matchedCands.length > 0) {
                    resolvedCandidateRecord = matchedCands[0];
                    resolvedStrategy = "invitation_metadata_match";
                }
            }
        }

        // Strategy B: Resolve using roomId and normalized email match
        if (!resolvedCandidateRecord && roomId && recipientEmail) {
            const matchedCands = await db.select()
                .from(roomCandidates)
                .where(and(
                    eq(roomCandidates.roomId, roomId),
                    eq(roomCandidates.candidateEmail, recipientEmail)
                ))
                .limit(1);

            if (matchedCands.length > 0) {
                resolvedCandidateRecord = matchedCands[0];
                resolvedStrategy = "room_and_email_match";
            }
        }

        // Strategy C: Fallback to normalized email lookup
        if (!resolvedCandidateRecord && recipientEmail) {
            const matchedCands = await db.select()
                .from(roomCandidates)
                .where(eq(roomCandidates.candidateEmail, recipientEmail))
                .orderBy(desc(roomCandidates.createdAt))
                .limit(1);

            if (matchedCands.length > 0) {
                resolvedCandidateRecord = matchedCands[0];
                resolvedStrategy = "email_fallback_match";
            }
        }

        // 3. Update room Candidate status.
        // Only the invite email speaks for the candidate's invite status, and
        // only before they have joined. The completion and report emails used
        // to reach this code too, so when they bounced a candidate who had
        // just finished was flipped to "bounced" (shown as "Delivery failed",
        // dropped from capacity and completion counts).
        const INVITE_EMAIL_TYPES = ["interview_link", "invitation", "reminder"];
        const PRE_JOIN_STATUSES = ["invited", "delivered", "opened", "bounced", "failed"];
        if (
            resolvedCandidateRecord &&
            (!INVITE_EMAIL_TYPES.includes(emailLog.emailType) || !PRE_JOIN_STATUSES.includes(resolvedCandidateRecord.status))
        ) {
            console.log(`[Resend Webhook] ${emailLog.emailType} event for candidate in status ${resolvedCandidateRecord.status}; candidate status left unchanged.`);
            resolvedCandidateRecord = null;
        }
        if (resolvedCandidateRecord) {
            const candidate = resolvedCandidateRecord;
            const candidateUpdate: any = {};

            if (eventType === "email.delivered") {
                if (candidate.status === "invited") {
                    candidateUpdate.status = "delivered";
                    candidateUpdate.deliveredAt = new Date();
                }
            } else if (eventType === "email.opened") {
                if (candidate.status === "invited" || candidate.status === "delivered") {
                    candidateUpdate.status = "opened";
                    candidateUpdate.openedAt = new Date();
                }
            } else if (eventType === "email.clicked") {
                if (candidate.status === "invited" || candidate.status === "delivered" || candidate.status === "opened") {
                    candidateUpdate.status = "opened";
                }
            } else if (eventType === "email.bounced") {
                candidateUpdate.status = "bounced";
                candidateUpdate.bouncedAt = new Date();
            }

            if (Object.keys(candidateUpdate).length > 0) {
                await db.update(roomCandidates).set(candidateUpdate).where(eq(roomCandidates.id, candidate.id));
                console.log(`[Resend Webhook Success] Updated roomCandidates row ${candidate.id} status to ${candidateUpdate.status || candidate.status}`);
            }

            // Structured logging diagnostics
            console.log("[Resend Webhook Detailed Resolve]", {
                invitationId: invitationId || null,
                candidateId: candidateId || null,
                roomId: roomId || null,
                recipientEmail,
                eventType,
                resolvedVia: resolvedStrategy,
                roomCandidateId: candidate.id,
                roomCandidateStatus: candidateUpdate.status || candidate.status,
                timestamp: new Date().toISOString()
            });

        } else {
            console.warn("[Resend Webhook Resolve Failure]", {
                invitationId: invitationId || null,
                candidateId: candidateId || null,
                roomId: roomId || null,
                recipientEmail,
                eventType,
                timestamp: new Date().toISOString()
            });
        }

        return NextResponse.json({ success: true });
    } catch (err: any) {
        console.error("[Resend Webhook Error]", err);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
