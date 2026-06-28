import { NextResponse } from "next/server";
import { InterviewIntelligenceBus } from "@/lib/orchestration/intelligenceBus";

export async function POST(req: Request) {
  try {
    const { sessionId, focusScore, stressLevel, cheatingRisk, eyeContact, readingSuspicion } = await req.json();

    if (!sessionId) {
      return NextResponse.json({ error: "Missing sessionId" }, { status: 400 });
    }

    await InterviewIntelligenceBus.publishTelemetry({
      sessionId,
      focusScore,
      stressLevel,
      cheatingRisk,
      eyeContact,
      readingSuspicion
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Telemetry endpoint ingestion failed:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
