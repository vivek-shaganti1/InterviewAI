/**
 * Server-side lookup of the problem a submission is graded against.
 *
 * The browser never holds hidden tests, so it cannot send them. It may send a
 * `problemId`, but that id is only accepted when it matches a coding question
 * actually issued in this session (the `question_issued` replay events).
 * Otherwise the most recently issued coding problem is used.
 */
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/adapters/postgres";
import { replayEvents } from "@/lib/db/schema";
import { findBankProblemByTitle, getBankProblem, type BankProblem } from "./problemBank";

export interface ResolvedProblem {
  problem: BankProblem | null;
  /** How the problem was found, recorded with the review for auditability. */
  source: "issued_question" | "issued_title" | "requested_unverified" | "none";
}

export async function resolveSessionProblem(sessionId: string, requestedProblemId?: string | null): Promise<ResolvedProblem> {
  let issued: Array<{ problemId: string | null; title: string | null }> = [];
  try {
    const rows = await db
      .select({ metadata: replayEvents.metadata })
      .from(replayEvents)
      .where(and(eq(replayEvents.sessionId, sessionId), eq(replayEvents.eventType, "question_issued")))
      .orderBy(desc(replayEvents.createdAt))
      .limit(50);
    issued = rows
      .map((r) => (r.metadata as { codingMetadata?: { problemId?: unknown; title?: unknown } } | null)?.codingMetadata)
      .filter((m): m is { problemId?: unknown; title?: unknown } => !!m)
      .map((m) => ({ problemId: typeof m.problemId === "string" ? m.problemId : null, title: typeof m.title === "string" ? m.title : null }));
  } catch (e) {
    console.error("[resolveSessionProblem] could not read issued questions:", e);
  }

  if (requestedProblemId && issued.some((q) => q.problemId === requestedProblemId)) {
    const p = getBankProblem(requestedProblemId);
    if (p) return { problem: p, source: "issued_question" };
  }
  for (const q of issued) {
    const p = getBankProblem(q.problemId);
    if (p) return { problem: p, source: "issued_question" };
    const byTitle = findBankProblemByTitle(q.title);
    if (byTitle) return { problem: byTitle, source: "issued_title" };
  }
  // No issued-question record (e.g. it failed to save). Fall back to the
  // requested bank problem; flagged so a recruiter can see it was not verified.
  if (issued.length === 0 && requestedProblemId) {
    const p = getBankProblem(requestedProblemId);
    if (p) return { problem: p, source: "requested_unverified" };
  }
  return { problem: null, source: "none" };
}
