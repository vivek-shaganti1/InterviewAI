import { selectBankProblem, type BankProblem } from "@/lib/coding/problemBank";
import { toPublicProblem } from "@/lib/coding/publicProblem";
import type { HarnessLanguage, ProblemSignature } from "@/lib/coding/types";

/**
 * A coding problem as attached to a coding question.
 *
 * Problems now come from the structured bank in lib/coding/problemBank.ts, so
 * every issued problem has executable tests. `hiddenTestCases` is kept for
 * compatibility with older callers but is always empty for bank problems: the
 * hidden tests are looked up on the server by `problemId` when the candidate
 * submits, and never travel with the question.
 */
export interface CodingProblem {
  problemId?: string;
  title: string;
  description: string;
  difficulty: "Easy" | "Medium" | "Hard";
  category: string;
  visibleTestCases: Array<{ input: string; output: string }>;
  hiddenTestCases: Array<{ input: string; output: string }>;
  hiddenTestCount?: number;
  signature?: ProblemSignature;
  starterCode?: Partial<Record<HarnessLanguage, string>>;
}

export function bankProblemToCodingProblem(p: BankProblem): CodingProblem {
  return toPublicProblem(p);
}

/** Deterministic bank problem for a session (previously a templated placeholder with no real tests). */
export function getCodingQuestion(difficulty: string, category: string, sessionId?: string, index = 0): CodingProblem {
  const p = selectBankProblem({ difficulty, category, seed: `${sessionId || "default_session_seed_value"}:${index}` });
  return bankProblemToCodingProblem(p);
}
