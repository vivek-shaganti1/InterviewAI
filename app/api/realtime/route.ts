import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { roomCandidates, emailLogs } from "@/lib/db/schema";
import { and, desc, eq, inArray } from "drizzle-orm";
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
            let closed = false;

            const safeClose = () => {
                if (closed) return;
                closed = true;
                try { controller.close(); } catch { /* already closed by the runtime */ }
            };

            const fetchAndUpdate = async () => {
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

                // Only the logs for the recipients actually in this room. This
                // previously selected EVERY email log in the organization on a
                // 1.5s timer and filtered in JS — the payload grew without bound
                // as the org aged, and the per-candidate filter made it O(n*m).
                const recipients = Array.from(
                    new Set(cands.map(c => c.candidateEmail?.trim().toLowerCase()).filter(Boolean) as string[])
                );

                const latestByRecipient = new Map<string, { metadata: unknown; deliveryStatus: string | null }>();
                if (recipients.length > 0) {
                    const logs = await db
                        .select({
                            recipient: emailLogs.recipient,
                            metadata: emailLogs.metadata,
                            deliveryStatus: emailLogs.deliveryStatus,
                            createdAt: emailLogs.createdAt,
                        })
                        .from(emailLogs)
                        .where(and(
                            eq(emailLogs.organizationId, organizationId),
                            inArray(emailLogs.recipient, recipients)
                        ))
                        .orderBy(desc(emailLogs.createdAt))
                        .limit(500);

                    // Rows arrive newest-first, so the first hit per recipient wins.
                    for (const log of logs) {
                        if (!log.recipient || latestByRecipient.has(log.recipient)) continue;
                        latestByRecipient.set(log.recipient, {
                            metadata: log.metadata,
                            deliveryStatus: log.deliveryStatus,
                        });
                    }
                }

                const candidatesWithEmails = cands.map(c => {
                    const latest = latestByRecipient.get(c.candidateEmail?.trim().toLowerCase() ?? "");
                    return {
                        ...c,
                        emailLogMetadata: latest ? latest.metadata : {},
                        emailLogStatus: latest ? latest.deliveryStatus : null
                    };
                });

                candidatesWithEmails.sort((a, b) => (b.overallScore || 0) - (a.overallScore || 0));

                const currentJson = JSON.stringify(candidatesWithEmails);
                if (currentJson !== lastChecksum) {
                    lastChecksum = currentJson;
                    controller.enqueue(encoder.encode(`data: ${currentJson}\n\n`));
                }
            };

            // A self-scheduling loop, NOT setInterval. setInterval fired every
            // 1500ms whether or not the previous database round-trip had
            // finished, so a slow query caused executions to overlap and pending
            // work to pile up without bound until the process ran out of memory.
            const POLL_MS = 2000;
            let timer: ReturnType<typeof setTimeout> | null = null;
            let consecutiveFailures = 0;

            const tick = async () => {
                if (closed || req.signal.aborted) return safeClose();

                try {
                    await fetchAndUpdate();
                    consecutiveFailures = 0;
                } catch (err) {
                    consecutiveFailures++;
                    console.error(`[SSE] update failed (${consecutiveFailures}):`, err);
                    // Do not spin forever against a database that is down.
                    if (consecutiveFailures >= 5) {
                        console.error("[SSE] giving up after 5 consecutive failures");
                        return safeClose();
                    }
                }

                if (closed || req.signal.aborted) return safeClose();
                // Scheduled only after the previous cycle settled.
                timer = setTimeout(tick, POLL_MS * Math.max(1, consecutiveFailures));
            };

            req.signal.addEventListener("abort", () => {
                if (timer) clearTimeout(timer);
                safeClose();
            });

            await tick();
        },
        cancel() {
            // The consumer went away; the abort listener above stops the loop.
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
