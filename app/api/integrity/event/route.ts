import { NextResponse } from "next/server";
import { InterviewIntelligenceBus } from "@/lib/orchestration/intelligenceBus";

export async function POST(req: Request) {
  try {
    const { sessionId, userId, eventType, eventData } = await req.json();

    if (!sessionId || !eventType) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Publish to the central Intelligence Bus
    await InterviewIntelligenceBus.publishEvent({
      sessionId,
      eventType,
      metadata: { ...eventData, userId }
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Failed to route integrity event through Bus:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
