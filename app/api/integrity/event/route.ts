import { NextResponse } from "next/server";
import { InterviewIntelligenceBus } from "@/lib/orchestration/intelligenceBus";
import { requireSessionAccess } from "@/lib/auth/api-guard";

// Written only by the server. A browser must not be able to add them.
const SERVER_ONLY_EVENTS = new Set(["question_issued", "autosave", "interview_consent"]);

export async function POST(req: Request) {
  try {
    const { sessionId, userId, eventType, eventData } = await req.json();

    if (!sessionId || !eventType) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    if (typeof eventType !== "string" || !/^[a-z_]{3,40}$/.test(eventType) || SERVER_ONLY_EVENTS.has(eventType)) {
      return NextResponse.json({ error: "Invalid event type" }, { status: 400 });
    }
    if (JSON.stringify(eventData ?? {}).length > 10_000) {
      return NextResponse.json({ error: "Event data too large" }, { status: 413 });
    }

    // AuthZ: integrity events were previously writable against any sessionId.
    const auth = await requireSessionAccess(sessionId);
    if (auth.response) return auth.response;

    // Publish to the central Intelligence Bus
    await InterviewIntelligenceBus.publishEvent({
      sessionId: auth.access.sessionId,
      eventType,
      metadata: { ...eventData, userId }
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Failed to route integrity event through Bus:", err);
    return NextResponse.json({ error: "Failed to record integrity event" }, { status: 500 });
  }
}
