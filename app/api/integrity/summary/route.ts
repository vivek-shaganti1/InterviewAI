import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { assessmentIntegritySummary } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { requireSessionAccess } from "@/lib/auth/api-guard";

const counter = z.coerce.number().int().min(0).max(1_000_000).optional();

const SummarySchema = z.object({
  integrityScore: z.coerce.number().int().min(0).max(100).optional(),
  // Previously free text written straight into the risk column.
  riskLevel: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
  tabSwitches: counter,
  fullscreenExits: counter,
  copyAttempts: counter,
  pasteAttempts: counter,
  focusLossDuration: counter,
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { sessionId, userId } = body;

    if (!sessionId) {
      return NextResponse.json({ error: "Missing sessionId" }, { status: 400 });
    }

    // AuthZ: integrity verdicts were writable against any tenant's session.
    const auth = await requireSessionAccess(sessionId);
    if (auth.response) return auth.response;

    const parsed = SummarySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid integrity summary payload" }, { status: 400 });
    }

    // The integrity score and risk level are computed server-side from each
    // proctoring event (lib/orchestration/intelligenceBus.ts). Accepting them
    // here let the candidate's own browser post a perfect score over the
    // server's. Counters may only grow, never be reset by the client.
    const { integrityScore: _ignoredScore, riskLevel: _ignoredRisk, ...counters } = parsed.data;
    const payload = {
      sessionId: auth.access.sessionId,
      userId: userId || null,
      ...counters,
      updatedAt: new Date(),
    };

    // Upsert logic using Drizzle onConflictDoUpdate
    const existing = await db
      .select()
      .from(assessmentIntegritySummary)
      .where(eq(assessmentIntegritySummary.sessionId, auth.access.sessionId))
      .limit(1);

    if (existing.length > 0) {
      const grow = (col: any, v: number | undefined) =>
        v === undefined ? undefined : sql`GREATEST(${col}, ${v})`;
      const [updated] = await db
        .update(assessmentIntegritySummary)
        .set({
          userId: payload.userId ?? undefined,
          tabSwitches: grow(assessmentIntegritySummary.tabSwitches, counters.tabSwitches),
          fullscreenExits: grow(assessmentIntegritySummary.fullscreenExits, counters.fullscreenExits),
          copyAttempts: grow(assessmentIntegritySummary.copyAttempts, counters.copyAttempts),
          pasteAttempts: grow(assessmentIntegritySummary.pasteAttempts, counters.pasteAttempts),
          focusLossDuration: grow(assessmentIntegritySummary.focusLossDuration, counters.focusLossDuration),
          updatedAt: payload.updatedAt,
        })
        .where(eq(assessmentIntegritySummary.sessionId, auth.access.sessionId))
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
  } catch (err) {
    console.error("Failed to upsert integrity summary:", err);
    return NextResponse.json({ error: "Failed to save integrity summary" }, { status: 500 });
  }
}
