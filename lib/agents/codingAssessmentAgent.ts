import { AgentRegistry } from "@/lib/orchestration/agentRegistry";
import { CodingProblem, bankProblemToCodingProblem } from "@/lib/evaluation/codingRepository";
import { findBankProblemByTitle, selectBankProblem } from "@/lib/coding/problemBank";

/**
 * Picks the coding problem for a coding slot.
 *
 * Every problem comes from the structured bank (lib/coding/problemBank.ts), so
 * the round always has executable visible + hidden tests, a reference solution
 * and a known optimal complexity. Selection is deterministic per session and
 * slot, prefers the requested difficulty/category, and avoids repeating a
 * problem already asked in the session.
 *
 * When the planner (LLM) proposed a problem, it is used only if it matches a
 * bank problem by title; otherwise a bank problem of the planned difficulty is
 * used instead, because an LLM-written problem has no structured tests and the
 * round would silently have nothing to execute.
 */
export async function runCodingAssessmentAgent(
  difficulty: "Easy" | "Medium" | "Hard",
  category: string,
  sessionId: string,
  opts: {
    index?: number;
    excludeTitles?: string[];
    planned?: { title?: string; difficulty?: string; category?: string } | null;
    /** Set when the recruiter fixed the difficulty: a planned problem of another difficulty is not used. */
    requiredDifficulty?: "Easy" | "Medium" | "Hard" | null;
  } = {}
): Promise<CodingProblem> {
  return await AgentRegistry.runControlledTask("CodingAssessment", async () => {
    const planned = opts.planned ? findBankProblemByTitle(opts.planned.title) : null;
    const excluded = new Set((opts.excludeTitles || []).map((t) => t.toLowerCase()));
    const difficultyOk = !opts.requiredDifficulty || planned?.difficulty === opts.requiredDifficulty;
    if (planned && difficultyOk && !excluded.has(planned.title.toLowerCase())) {
      return bankProblemToCodingProblem(planned);
    }
    const p = selectBankProblem({
      difficulty: opts.requiredDifficulty || opts.planned?.difficulty || difficulty,
      category: opts.planned?.category || category,
      seed: `${sessionId}:${opts.index ?? 0}`,
      excludeTitles: opts.excludeTitles,
    });
    return bankProblemToCodingProblem(p);
  });
}
