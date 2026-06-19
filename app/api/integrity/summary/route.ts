import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { assessmentIntegritySummary } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(req: Request) {
  try {
    const {
      sessionId,
      userId,
      integrityScore,
      riskLevel,
      tabSwitches,
      fullscreenExits,
      copyAttempts,
      pasteAttempts,
      focusLossDuration,
    } = await req.json();

    if (!sessionId) {
      return NextResponse.json({ error: "Missing sessionId" }, { status: 400 });
    }

    const payload = {
      sessionId,
      userId: userId || null,
      integrityScore,
      riskLevel,
      tabSwitches,
      fullscreenExits,
      copyAttempts,
      pasteAttempts,
      focusLossDuration,
      updatedAt: new Date(),
    };

    // Upsert logic using Drizzle onConflictDoUpdate
    const existing = await db
      .select()
      .from(assessmentIntegritySummary)
      .where(eq(assessmentIntegritySummary.sessionId, sessionId))
      .limit(1);

    if (existing.length > 0) {
      const [updated] = await db
        .update(assessmentIntegritySummary)
        .set(payload)
        .where(eq(assessmentIntegritySummary.sessionId, sessionId))
        .returning();
      return NextResponse.json({ success: true, summary: updated });
    } else {
      const [inserted] = await db
        .insert(assessmentIntegritySummary)
        .values({
          ...payload,
          createdAt: new Date(),
        })
        .returning();
      return NextResponse.json({ success: true, summary: inserted });
    }
  } catch (err: any) {
    console.error("Failed to upsert integrity summary:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
