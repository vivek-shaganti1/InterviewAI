import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { interviewSessions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(req: Request) {
  try {
    const { sessionId, status } = await req.json();

    if (!sessionId || !status) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const [updatedSession] = await db
      .update(interviewSessions)
      .set({ integrityStatus: status })
      .where(eq(interviewSessions.id, sessionId))
      .returning();

    return NextResponse.json({ success: true, session: updatedSession });
  } catch (err: any) {
    console.error("Failed to flag session integrity status:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
