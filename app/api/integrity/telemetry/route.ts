import { NextResponse } from "next/server";
import { InterviewIntelligenceBus } from "@/lib/orchestration/intelligenceBus";
import { requireSessionAccess } from "@/lib/auth/api-guard";

export async function POST(req: Request) {
  try {
    const { sessionId, focusScore, stressLevel, cheatingRisk, eyeContact, readingSuspicion } = await req.json();

    if (!sessionId) {
      return NextResponse.json({ error: "Missing sessionId" }, { status: 400 });
    }

    // AuthZ: telemetry rows feed the integrity score, so writes must be bound to
    // a session the caller actually owns or supervises.
    const auth = await requireSessionAccess(sessionId);
    if (auth.response) return auth.response;

    await InterviewIntelligenceBus.publishTelemetry({
      sessionId: auth.access.sessionId,
      focusScore,
      stressLevel,
      cheatingRisk,
      eyeContact,
      readingSuspicion
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Telemetry endpoint ingestion failed:", err);
    return NextResponse.json({ error: "Failed to ingest telemetry" }, { status: 500 });
  }
}
