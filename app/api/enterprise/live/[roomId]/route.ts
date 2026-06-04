import { NextResponse } from 'next/server';
import { db } from "@/lib/db/adapters/postgres";
import { interviewSessions, replayEvents, roomCandidates, candidates } from "@/lib/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  try {
    const { roomId } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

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
      return NextResponse.json({ activeSessions: [] });
    }

    const activeSessions = await Promise.all(activeCandidates.map(async (cand) => {
      if (!cand.sessionId) return null;

      // Fetch latest autosave event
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

      return {
        sessionId: cand.sessionId,
        candidateName: cand.candidateName,
        latestState: latestEvents.length > 0 ? latestEvents[0].metadata : null,
        lastUpdated: latestEvents.length > 0 ? latestEvents[0].createdAt : null,
      };
    }));

    return NextResponse.json({ activeSessions: activeSessions.filter(Boolean) });

  } catch (error) {
    console.error("Live monitoring error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
