import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { roomCandidates, emailLogs } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { requireRoomAccess } from "@/lib/auth/api-guard";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url);
    const roomId = searchParams.get("roomId");

    if (!roomId) {
        return NextResponse.json({ error: "Missing roomId parameter" }, { status: 400 });
    }

    // AuthZ: this stream carries candidate emails, names and scores. Only a
    // member of the organization owning the room may subscribe.
    const auth = await requireRoomAccess(roomId, "view_candidates");
    if (auth.response) return auth.response;
    const organizationId = auth.ctx.orgId;

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
        async start(controller) {
            let lastChecksum = "";

            const fetchAndUpdate = async () => {
                try {
                    // Fetch candidates
                    const cands = await db.select({
                        id: roomCandidates.id,
                        roomId: roomCandidates.roomId,
                        candidateEmail: roomCandidates.candidateEmail,
                        candidateName: roomCandidates.candidateName,
                        status: roomCandidates.status,
                        pipelineStatus: roomCandidates.pipelineStatus,
                        sessionId: roomCandidates.sessionId,
                        overallScore: roomCandidates.overallScore,
                        joinedAt: roomCandidates.joinedAt,
                        completedAt: roomCandidates.completedAt,
                        createdAt: roomCandidates.createdAt,
                        openedAt: roomCandidates.openedAt,
                        deliveredAt: roomCandidates.deliveredAt,
                        bouncedAt: roomCandidates.bouncedAt,
                    })
                    .from(roomCandidates)
                    .where(eq(roomCandidates.roomId, roomId));

                    // For each candidate, grab their latest email log metadata to show bounce reasons
                    const emailLogsList = await db.select().from(emailLogs).where(eq(emailLogs.organizationId, organizationId));
                    
                    const candidatesWithEmails = cands.map(c => {
                        // Find matching email logs for this recipient
                        const matchingLogs = emailLogsList.filter(l => l.recipient === c.candidateEmail);
                        // Sort by createdAt desc to get latest
                        matchingLogs.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
                        const latestLog = matchingLogs[0];
                        return {
                            ...c,
                            emailLogMetadata: latestLog ? latestLog.metadata : {},
                            emailLogStatus: latestLog ? latestLog.deliveryStatus : null
                        };
                    });

                    // Sort by score desc or createdAt desc
                    candidatesWithEmails.sort((a, b) => (b.overallScore || 0) - (a.overallScore || 0));

                    const currentJson = JSON.stringify(candidatesWithEmails);
                    if (currentJson !== lastChecksum) {
                        lastChecksum = currentJson;
                        controller.enqueue(encoder.encode(`data: ${currentJson}\n\n`));
                    }
                } catch (err) {
                    console.error("[SSE Error] Failed to fetch updates:", err);
                }
            };

            // Initial fetch
            await fetchAndUpdate();

            // Setup polling interval
            const interval = setInterval(async () => {
                await fetchAndUpdate();
            }, 1500);

            // Cleanup on close
            req.signal.addEventListener("abort", () => {
                clearInterval(interval);
                controller.close();
            });
        }
    });

    return new Response(stream, {
        headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
        },
    });
}
