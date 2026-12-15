import { and, eq } from "drizzle-orm";
import { createClient } from "@supabase/supabase-js";
import { db } from "@/lib/db/adapters/postgres";
import {
  agentConsensusLogs, assessmentIntegritySummary, behavioralTelemetry, candidateResumes, candidates,
  codingReviews, evaluationReports, hiringDecisions, interviewSessions, replayEvents, savedReports,
} from "@/lib/db/schema";
import { buildReportData } from "../build-report-data";
import { isCurrentReport, REPORT_BUCKET, REPORT_FORMAT, REPORT_LINK_SECONDS, reportObjectName, reportStoragePath } from "../storage";
import { compileReportPdf } from "./compile-report";

export interface SessionReport {
  pdf: Buffer;
  candidateName: string;
  cached: boolean;
  /** Object path in the private reports bucket, or null if the file was not stored. */
  storagePath: string | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function storageAdmin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
}

/**
 * The PDF for a session: the saved copy when it is current, otherwise a new one
 * built from the stored rows. The caller must already have authorized `orgId`.
 * Returns null when the session is not in that organization.
 */
export async function getSessionReport(
  sessionId: string,
  orgId: string,
  opts: { refresh?: boolean } = {},
): Promise<SessionReport | null> {
  if (!UUID.test(sessionId) || !orgId) return null;

  const found = await db
    .select({ session: interviewSessions, candidate: candidates })
    .from(interviewSessions)
    .innerJoin(candidates, eq(candidates.id, interviewSessions.candidateId))
    .where(and(eq(interviewSessions.id, sessionId), eq(interviewSessions.organizationId, orgId)))
    .limit(1);
  if (found.length === 0) return null;
  const { session, candidate } = found[0];

  if (!opts.refresh) {
    const [saved] = await db.select().from(savedReports)
      .where(and(eq(savedReports.sessionId, sessionId), eq(savedReports.organizationId, orgId)))
      .limit(1);
    if (saved?.pdfBuffer && isCurrentReport(saved, session.completedAt)) {
      return {
        pdf: Buffer.from(saved.pdfBuffer, "base64"),
        candidateName: candidate.fullName,
        cached: true,
        storagePath: reportStoragePath(saved.reportPath),
      };
    }
  }

  const [resumes, evaluations, reviews, telemetry, events, integrity, decisions, consensus] = await Promise.all([
    db.select({ rawText: candidateResumes.rawText }).from(candidateResumes).where(eq(candidateResumes.candidateId, candidate.id)).limit(1),
    db.select().from(evaluationReports).where(eq(evaluationReports.sessionId, sessionId)),
    db.select().from(codingReviews).where(eq(codingReviews.sessionId, sessionId)),
    db.select().from(behavioralTelemetry).where(eq(behavioralTelemetry.sessionId, sessionId)),
    db.select().from(replayEvents).where(eq(replayEvents.sessionId, sessionId)),
    db.select().from(assessmentIntegritySummary).where(eq(assessmentIntegritySummary.sessionId, sessionId)).limit(1),
    db.select().from(hiringDecisions).where(eq(hiringDecisions.sessionId, sessionId)).limit(1),
    db.select().from(agentConsensusLogs).where(eq(agentConsensusLogs.sessionId, sessionId)),
  ]);

  const data = buildReportData({
    session, candidate, evaluations, codingReviews: reviews, telemetry, events, consensus,
    resumeText: resumes[0]?.rawText, integrity: integrity[0], decision: decisions[0],
  });
  const generatedAt = new Date();
  const pdf = await compileReportPdf(data);

  let storagePath: string | null = null;
  try {
    const objectName = reportObjectName(sessionId);
    const { error } = await storageAdmin().storage.from(REPORT_BUCKET)
      .upload(objectName, pdf, { contentType: "application/pdf", upsert: true });
    if (error) throw error;
    storagePath = objectName;
  } catch (err) {
    console.error("[Report PDF] Upload failed; the copy in the database is still served:", err);
  }

  try {
    const values = {
      reportPath: storagePath,
      pdfBuffer: pdf.toString("base64"),
      metadata: { format: REPORT_FORMAT, overallScore: data.overallScore, decision: data.recommendation.decision },
      generatedAt,
    };
    await db.insert(savedReports)
      .values({ candidateId: candidate.id, organizationId: session.organizationId, sessionId, ...values })
      .onConflictDoUpdate({ target: savedReports.sessionId, set: values });
  } catch (err) {
    console.error("[Report PDF] Could not save the report row:", err);
  }

  return { pdf, candidateName: candidate.fullName, cached: false, storagePath };
}

/** A short-lived link to a stored report, or null. The caller must already be authorized. */
export async function signReportLink(storagePath: string | null): Promise<string | null> {
  if (!storagePath) return null;
  try {
    const { data, error } = await storageAdmin().storage.from(REPORT_BUCKET).createSignedUrl(storagePath, REPORT_LINK_SECONDS);
    if (error) throw error;
    return data.signedUrl;
  } catch (err) {
    console.error("[Report PDF] Could not sign the report link:", err);
    return null;
  }
}
