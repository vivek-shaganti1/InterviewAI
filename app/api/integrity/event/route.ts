import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { assessmentIntegrityEvents } from "@/lib/db/schema";

export async function POST(req: Request) {
  try {
    const { sessionId, userId, eventType, eventData } = await req.json();

    if (!sessionId || !eventType) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const [newEvent] = await db.insert(assessmentIntegrityEvents).values({
      sessionId,
      userId: userId || null,
      eventType,
      eventData: eventData || {},
    }).returning();

    return NextResponse.json({ success: true, event: newEvent });
  } catch (err: any) {
    console.error("Failed to store integrity event:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
