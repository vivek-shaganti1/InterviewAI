// Server-only: deletes old camera data. Off until a period is configured.
import { and, eq, exists, inArray, lt, or } from "drizzle-orm";
import { db } from "@/lib/db/adapters/postgres";
import { auditTrail, behavioralTelemetry, interviewSessions, replayEvents, sessionRecordings } from "@/lib/db/schema";
import { CLIP_BUCKET, CLIP_REPLAY_EVENT, GAZE_SUMMARY_EVENT, clipPathPrefix } from "@/lib/proctoring/clipConfig";
import { getClipStorageAdmin } from "@/lib/proctoring/clipStorage";

/** Sessions handled per run. The job runs daily and catches up over runs. */
const BATCH = 50;
/** Events that describe the camera feed or copy the live screen. */
const MONITORING_EVENTS = [CLIP_REPLAY_EVENT, GAZE_SUMMARY_EVENT, "autosave"];

/** Days to keep camera data, or null when no valid period is set. */
export function retentionDays(value: string | undefined): number | null {
  if (!value || !/^\d+$/.test(value.trim())) return null;
  const days = Number(value);
  return days >= 1 && days <= 3650 ? days : null;
}

export interface RetentionResult {
  sessions: number;
  clips: number;
  failed: number;
  dryRun: boolean;
}

/**
 * Delete video clips, camera measurements and screen autosaves of interviews
 * started more than `days` ago. Answers, scores, decisions and the list of
 * flagged events are kept.
 */
export async function deleteOldMonitoringData(days: number, dryRun: boolean): Promise<RetentionResult> {
  const cutoff = new Date(Date.now() - days * 86_400_000);
  const sessions = await db
    .select({ id: interviewSessions.id, organizationId: interviewSessions.organizationId, candidateId: interviewSessions.candidateId })
    .from(interviewSessions)
    .where(and(
      lt(interviewSessions.startedAt, cutoff),
      or(
        exists(db.select({ id: behavioralTelemetry.id }).from(behavioralTelemetry).where(eq(behavioralTelemetry.sessionId, interviewSessions.id))),
        exists(db.select({ id: sessionRecordings.id }).from(sessionRecordings).where(eq(sessionRecordings.sessionId, interviewSessions.id))),
        exists(db.select({ id: replayEvents.id }).from(replayEvents)
          .where(and(eq(replayEvents.sessionId, interviewSessions.id), inArray(replayEvents.eventType, MONITORING_EVENTS)))),
      ),
    ))
    .limit(BATCH);

  const result: RetentionResult = { sessions: 0, clips: 0, failed: 0, dryRun };
  for (const s of sessions) {
    try {
      const bucket = getClipStorageAdmin().storage.from(CLIP_BUCKET);
      const prefix = clipPathPrefix(s.organizationId, s.id);
      const { data, error } = await bucket.list(prefix.replace(/\/$/, ""), { limit: 1000 });
      if (error) throw new Error(error.message);
      const paths = (data ?? []).map((f) => prefix + f.name);
      if (!dryRun) {
        // Files first: if this fails the rows stay, so the next run retries.
        if (paths.length) {
          const { error: removeError } = await bucket.remove(paths);
          if (removeError) throw new Error(removeError.message);
        }
        await db.transaction(async (tx) => {
          await tx.delete(behavioralTelemetry).where(eq(behavioralTelemetry.sessionId, s.id));
          await tx.delete(sessionRecordings).where(eq(sessionRecordings.sessionId, s.id));
          await tx.delete(replayEvents).where(and(eq(replayEvents.sessionId, s.id), inArray(replayEvents.eventType, MONITORING_EVENTS)));
          await tx.insert(auditTrail).values({
            organizationId: s.organizationId,
            candidateId: s.candidateId,
            action: "monitoring_data_deleted",
            metadata: { sessionId: s.id, clips: paths.length, retentionDays: days },
          });
        });
      }
      result.sessions++;
      result.clips += paths.length;
    } catch (e) {
      result.failed++;
      console.error("[retention] session skipped:", s.id, e instanceof Error ? e.message : e);
    }
  }
  return result;
}
