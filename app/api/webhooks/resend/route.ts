import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { emailLogs, roomCandidates } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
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

        // 2. Map Resend event type to deliveryStatus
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
        } else if (eventType === "email.complained") {
            status = "complained";
        }

        updateData.deliveryStatus = status;

        // Update email log
        await db.update(emailLogs).set(updateData).where(eq(emailLogs.id, emailLog.id));
        console.log(`[Resend Webhook] Updated email_logs row ${emailLog.id} status to ${status}`);

        // 3. Find and update corresponding room candidate status
        const candidateRecs = await db.select()
            .from(roomCandidates)
            .where(eq(roomCandidates.candidateEmail, emailLog.recipient))
            .orderBy(desc(roomCandidates.createdAt))
            .limit(1);

        if (candidateRecs.length > 0) {
            const candidate = candidateRecs[0];
            const candidateUpdate: any = {};

            // Map candidate room status
            if (eventType === "email.delivered") {
                // Only update to delivered if not already joined or completed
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
                    candidateUpdate.status = "opened"; // Can treat clicked as opened or similar
                }
            } else if (eventType === "email.bounced") {
                candidateUpdate.status = "bounced";
                candidateUpdate.bouncedAt = new Date();
            }

            if (Object.keys(candidateUpdate).length > 0) {
                await db.update(roomCandidates).set(candidateUpdate).where(eq(roomCandidates.id, candidate.id));
                console.log(`[Resend Webhook] Updated roomCandidates row ${candidate.id} status to ${candidateUpdate.status || candidate.status}`);
            }
        } else {
            console.warn(`[Resend Webhook] No matching roomCandidates record found for recipient: ${emailLog.recipient}`);
        }

        return NextResponse.json({ success: true });
    } catch (err: any) {
        console.error("[Resend Webhook Error]", err);
        return NextResponse.json({ error: err.message || "Internal Server Error" }, { status: 500 });
    }
}
