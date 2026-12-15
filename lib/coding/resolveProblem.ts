/**
 * The bank problem a submission is graded against, taken from the question the
 * server recorded when it asked it. The request never names the problem.
 */
import type { IssuedQuestion } from "@/lib/orchestration/sessionState";
import { findBankProblemByTitle, getBankProblem, type BankProblem } from "./problemBank";

export interface ResolvedProblem {
  problem: BankProblem | null;
  /** How the problem was found, recorded with the review for auditability. */
  source: "issued_question" | "issued_title" | "none";
}

export function resolveIssuedProblem(question: IssuedQuestion): ResolvedProblem {
  const m = question.codingMetadata as { problemId?: unknown; title?: unknown } | null;
  const byId = getBankProblem(typeof m?.problemId === "string" ? m.problemId : null);
  if (byId) return { problem: byId, source: "issued_question" };
  const byTitle = findBankProblemByTitle(typeof m?.title === "string" ? m.title : null);
  if (byTitle) return { problem: byTitle, source: "issued_title" };
  return { problem: null, source: "none" };
}
