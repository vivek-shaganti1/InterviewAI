import { db } from "@/lib/db/adapters/postgres";
import { interviewSessions, replayEvents, roomCandidates, behavioralTelemetry } from "@/lib/db/schema";
import { eq, and, desc, ne } from "drizzle-orm";
import { requireRoomAccess } from "@/lib/auth/api-guard";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  try {
    const { roomId } = await params;

    // AuthZ: only a member of the organization that owns this room may open the
    // live stream. Without this, any roomId leaked live candidate names,
    // transcripts and behavioural telemetry to the public internet.
    const auth = await requireRoomAccess(roomId, "view_candidates");
    if (auth.response) return auth.response;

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

        const fetchLiveState = async () => {
            // Fetch active candidates in this room
            const activeCandidates = await db.select({
              sessionId: roomCandidates.sessionId,
              candidateName: roomCandidates.candidateName,
              status: roomCandidates.status
            }).from(roomCandidates)
              .where(
                and(
                  eq(roomCandidates.roomId, roomId),
                  eq(roomCandidates.pipelineStatus, 'interview_in_progress')
                )
              );

            if (activeCandidates.length === 0) {
              const currentJson = JSON.stringify({ activeSessions: [] });
              if (currentJson !== lastChecksum) {
                lastChecksum = currentJson;
                controller.enqueue(encoder.encode(`data: ${currentJson}\n\n`));
              }
              return;
            }

            const activeSessions = await Promise.all(activeCandidates.map(async (cand) => {
              if (!cand.sessionId) return null;

              // 1. Fetch Session details
              const sessionRec = await db.select().from(interviewSessions).where(eq(interviewSessions.id, cand.sessionId)).limit(1);
              const sess = sessionRec[0];
              if (!sess) return null;

              // 2. Fetch latest autosave event
              const latestEvents = await db.select()
                .from(replayEvents)
                .where(
                  and(
                    eq(replayEvents.sessionId, cand.sessionId),
                    eq(replayEvents.eventType, 'autosave')
                  )
                )
                .orderBy(desc(replayEvents.createdAt))
                .limit(1);

              const latestState = latestEvents.length > 0 ? latestEvents[0].metadata : {};

              // 3. Fetch latest telemetry
              const latestTelemetryRec = await db.select()
                .from(behavioralTelemetry)
                .where(eq(behavioralTelemetry.sessionId, cand.sessionId))
                .orderBy(desc(behavioralTelemetry.timestamp))
                .limit(1);
              const latestTelemetry = latestTelemetryRec[0];

              // 4. Recent timeline events. This used to select EVERY replay
              // event for the session with no limit, on a 1.5s timer — the row
              // count grows for the whole interview, so both the query and the
              // JSON pushed to the browser grew without bound. Filter autosave
              // rows in SQL and cap the window.
              const normalEvents = await db.select()
                .from(replayEvents)
                .where(
                  and(
                    eq(replayEvents.sessionId, cand.sessionId),
                    ne(replayEvents.eventType, 'autosave')
                  )
                )
                .orderBy(desc(replayEvents.createdAt))
                .limit(200);

              return {
                sessionId: cand.sessionId,
                candidateName: cand.candidateName,
                pipelineStatus: cand.status,
                sessionState: sess.state,
                elapsedSeconds: Math.floor((Date.now() - (sess.startedAt ? new Date(sess.startedAt).getTime() : Date.now())) / 1000),
                latestState,
                telemetry: latestTelemetry || null,
                events: normalEvents,
                lastUpdated: latestEvents.length > 0 ? latestEvents[0].createdAt : null,
              };
            }));

            const filteredSessions = activeSessions.filter(Boolean);
            const currentJson = JSON.stringify({ activeSessions: filteredSessions });
            if (currentJson !== lastChecksum) {
              lastChecksum = currentJson;
              controller.enqueue(encoder.encode(`data: ${currentJson}\n\n`));
            }
        };

        // A self-scheduling loop, NOT setInterval. setInterval fired every
        // 1500ms regardless of whether the previous cycle had finished. Each
        // cycle runs four sequential queries PER active candidate, so on any
        // database latency the cycles overlapped and pending work accumulated
        // until the process exhausted memory.
        const POLL_MS = 2500;
        let timer: ReturnType<typeof setTimeout> | null = null;
        let consecutiveFailures = 0;

        const tick = async () => {
          if (closed || request.signal.aborted) return safeClose();

          try {
            await fetchLiveState();
            consecutiveFailures = 0;
          } catch (err) {
            consecutiveFailures++;
            console.error(`[Live SSE] update failed (${consecutiveFailures}):`, err);
            if (consecutiveFailures >= 5) {
              console.error("[Live SSE] giving up after 5 consecutive failures");
              return safeClose();
            }
          }

          if (closed || request.signal.aborted) return safeClose();
          timer = setTimeout(tick, POLL_MS * Math.max(1, consecutiveFailures));
        };

        request.signal.addEventListener("abort", () => {
          if (timer) clearTimeout(timer);
          safeClose();
        });

        await tick();
      },
      cancel() {
        // Consumer disconnected; the abort listener stops the loop.
      }
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        "Connection": "keep-alive",
      },
    });

  } catch (error) {
    console.error("Live monitoring endpoint configuration error:", error);
    return new Response(JSON.stringify({ error: "Internal Server Error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}
