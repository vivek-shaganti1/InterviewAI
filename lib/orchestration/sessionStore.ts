// Server-only database access for the interview state (see sessionState.ts).
import { asc, eq, and, sql } from "drizzle-orm";
import { db } from "@/lib/db/adapters/postgres";
import { codingAttempts, codingReviews, evaluationReports, interviewRooms, interviewSessions, replayEvents, roomCandidates } from "@/lib/db/schema";
import { buildProgress, parseIssued, type IssuedQuestion, type SessionProgress, type StoredAnswer } from "./sessionState";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Reader = typeof db | Tx;

export const QUESTION_ISSUED = "question_issued";

const indexOf = (v: unknown): number | null => (typeof v === "number" && Number.isInteger(v) ? v : null);

export async function loadProgress(sessionId: string, reader: Reader = db): Promise<SessionProgress> {
  const events = await reader
    .select({ metadata: replayEvents.metadata })
    .from(replayEvents)
    .where(and(eq(replayEvents.sessionId, sessionId), eq(replayEvents.eventType, QUESTION_ISSUED)))
    .orderBy(asc(replayEvents.createdAt));
  const reports = await reader
    .select({ question: evaluationReports.question, answer: evaluationReports.answer, score: evaluationReports.technicalScore, evidence: evaluationReports.evidence, createdAt: evaluationReports.createdAt })
    .from(evaluationReports)
    .where(eq(evaluationReports.sessionId, sessionId));
  const coding = await reader
    .select({ review: codingReviews.aiReview, code: codingAttempts.sourceCode, language: codingAttempts.language, createdAt: codingReviews.createdAt })
    .from(codingReviews)
    .innerJoin(codingAttempts, eq(codingAttempts.id, codingReviews.attemptId))
    .where(eq(codingReviews.sessionId, sessionId));

  const answers: StoredAnswer[] = [
    ...reports.map((r) => {
      const ev = (r.evidence ?? {}) as { degraded?: boolean; questionIndex?: unknown };
      return { index: indexOf(ev.questionIndex), question: r.question, answer: r.answer, score: ev.degraded ? null : r.score, createdAt: r.createdAt };
    }),
    ...coding.map((c) => {
      const rv = (c.review ?? {}) as { questionIndex?: unknown; problem?: { title?: string }; test_results?: { passed?: number; total?: number; unavailable?: boolean } };
      const t = rv.test_results;
      return {
        index: indexOf(rv.questionIndex),
        question: rv.problem?.title ?? "Coding question",
        answer: `[Code Submission: ${c.language}]\n${c.code}`,
        score: t && !t.unavailable && t.total ? Math.round(((t.passed ?? 0) / t.total) * 10) : null,
        createdAt: c.createdAt,
      };
    }),
  ];
  return buildProgress(parseIssued(events.map((e) => e.metadata)), answers);
}

/** Serialises every state change of one session, so two tabs cannot race. */
export async function withSessionLock<T>(sessionId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${"interview:" + sessionId}, 0))`);
    return fn(tx);
  });
}

/**
 * Record a question as asked. If another request got there first, that
 * question is returned instead, so both tabs show the same one.
 */
export async function issueQuestion(sessionId: string, question: IssuedQuestion): Promise<IssuedQuestion> {
  return withSessionLock(sessionId, async (tx) => {
    const progress = await loadProgress(sessionId, tx);
    if (progress.pending) return progress.pending;
    const index = progress.nextIndex;
    const [s] = await tx.select({ startedAt: interviewSessions.startedAt }).from(interviewSessions).where(eq(interviewSessions.id, sessionId)).limit(1);
    const seconds = s?.startedAt ? Math.max(0, Math.floor((Date.now() - new Date(s.startedAt).getTime()) / 1000)) : 0;
    const issued = { ...question, index };
    await tx.insert(replayEvents).values({
      sessionId,
      eventType: QUESTION_ISSUED,
      eventTimestamp: seconds,
      metadata: { message: issued.questionText, ...issued },
    });
    return issued;
  });
}

export interface SessionContext {
  status: string;
  startedAt: Date | null;
  roomStatus: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- stored jsonb
  roomConfig: any | null;
}

export async function loadSessionContext(sessionId: string): Promise<SessionContext | null> {
  const [row] = await db
    .select({ status: interviewSessions.status, startedAt: interviewSessions.startedAt, roomStatus: interviewRooms.status, roomConfig: interviewRooms.roomConfig })
    .from(interviewSessions)
    .leftJoin(roomCandidates, eq(roomCandidates.sessionId, interviewSessions.id))
    .leftJoin(interviewRooms, eq(interviewRooms.id, roomCandidates.roomId))
    .where(eq(interviewSessions.id, sessionId))
    .limit(1);
  return row ?? null;
}
