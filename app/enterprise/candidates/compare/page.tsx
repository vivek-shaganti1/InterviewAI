import { db } from "@/lib/db";
import { and, eq, sql } from "drizzle-orm";
import { candidates, evaluationReports, interviewSessions, users } from "@/lib/db/schema";
import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { CompareCandidatesClient, type ComparableCandidate } from "./CompareCandidatesClient";

export const dynamic = 'force-dynamic';

export default async function CompareCandidatesPage() {
  const dbClient = db!;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  const userRecs = await dbClient.select().from(users).where(eq(users.id, user.id)).limit(1);
  const userRec = userRecs[0];
  if (!userRec || !userRec.organizationId) {
    redirect("/onboarding");
  }

  let comparable: ComparableCandidate[] = [];
  let loadError: string | null = null;

  try {
    // Real completed sessions for this organization only, with the per-skill
    // averages taken from the evaluation reports the AI actually produced.
    // Sessions with no reports yield nulls, which the UI renders as "—".
    const rows = await dbClient.select({
      sessionId: interviewSessions.id,
      candidateId: candidates.id,
      candidateName: candidates.fullName,
      candidateEmail: candidates.email,
      overallScore: interviewSessions.overallScore,
      integrityStatus: interviewSessions.integrityStatus,
      technicalScore: sql<number | null>`avg(${evaluationReports.technicalScore})`,
      communicationScore: sql<number | null>`avg(${evaluationReports.communicationScore})`,
      architectureScore: sql<number | null>`avg(${evaluationReports.architectureScore})`,
      authenticityScore: sql<number | null>`avg(${evaluationReports.authenticityScore})`,
      reportCount: sql<number>`count(${evaluationReports.id})`,
    })
      .from(interviewSessions)
      .innerJoin(candidates, eq(interviewSessions.candidateId, candidates.id))
      .leftJoin(evaluationReports, eq(evaluationReports.sessionId, interviewSessions.id))
      .where(and(
        eq(interviewSessions.organizationId, userRec.organizationId),
        eq(interviewSessions.status, 'completed')
      ))
      .groupBy(
        interviewSessions.id,
        candidates.id,
        candidates.fullName,
        candidates.email
      )
      .limit(200);

    const toScore = (v: number | string | null) =>
      v === null || v === undefined ? null : Math.round(Number(v));

    comparable = rows.map(r => ({
      id: r.sessionId,
      candidateId: r.candidateId,
      candidateName: r.candidateName,
      candidateEmail: r.candidateEmail,
      overallScore: r.overallScore ?? null,
      technicalScore: toScore(r.technicalScore as any),
      communicationScore: toScore(r.communicationScore as any),
      architectureScore: toScore(r.architectureScore as any),
      authenticityScore: toScore(r.authenticityScore as any),
      hasEvaluations: Number(r.reportCount) > 0,
      integrityFlagged: r.integrityStatus === 'FLAGGED',
    }));
  } catch (e: any) {
    console.error("Failed to load comparable candidates:", e);
    loadError = "Could not load candidates for comparison.";
  }

  return <CompareCandidatesClient candidates={comparable} loadError={loadError} />;
}
