import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { hiringDecisions, candidates, interviewSessions } from "@/lib/db/schema";
import { createClient } from "@/lib/supabase/server";
import { eq, desc } from "drizzle-orm";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const dbClient = db!;
    const { users } = await import("@/lib/db/schema");
    const userRecs = await dbClient.select().from(users).where(eq(users.id, user.id)).limit(1);
    const userRec = userRecs[0];
    if (!userRec || !userRec.organizationId) {
      return NextResponse.json({ error: "No organization found" }, { status: 403 });
    }

    const reportsList = await dbClient
      .select({
        id: hiringDecisions.sessionId,
        candidateName: candidates.fullName,
        roleAppliedFor: interviewSessions.roleAppliedFor,
        score: hiringDecisions.confidenceScore,
        decision: hiringDecisions.decision,
        createdAt: hiringDecisions.createdAt,
      })
      .from(hiringDecisions)
      .innerJoin(interviewSessions, eq(hiringDecisions.sessionId, interviewSessions.id))
      .innerJoin(candidates, eq(hiringDecisions.candidateId, candidates.id))
      .where(eq(hiringDecisions.organizationId, userRec.organizationId))
      .orderBy(desc(hiringDecisions.createdAt));

    return NextResponse.json({
      success: true,
      data: reportsList.map(r => ({
        id: r.id,
        candidate: r.candidateName,
        role: r.roleAppliedFor || "Software Engineer",
        score: r.score || 0,
        date: r.createdAt.toLocaleDateString(),
        status: r.decision
      }))
    });
  } catch (error: any) {
    console.error("Failed to query reports endpoint:", error);
    return NextResponse.json({ error: error.message || "Failed to query reports" }, { status: 500 });
  }
}
