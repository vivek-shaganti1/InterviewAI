import { AgentRegistry } from "@/lib/orchestration/agentRegistry";
import { ModelAbstractionLayer } from "@/lib/orchestration/modelAbstraction";
import { z } from "zod";
import type { ComplexityReport } from "@/lib/coding/types";

export interface CodeReviewInput {
  question: string;
  sourceCode: string;
  language: string;
  executionResult: {
    stdout: string;
    stderr: string;
    compileError: string;
    exitCode: number;
    time?: string;
    memory?: string;
  } | null;
  expectedOutput?: string;
  explanation?: string;
  testCasesPassed?: number;
  testCasesTotal?: number;
  /** Deterministic complexity measurement from the test harness (lib/coding). */
  complexity?: ComplexityReport | null;
  /** Visible/hidden split of the test results, for the reviewer prompt. */
  testBreakdown?: { visiblePassed: number; visibleTotal: number; hiddenPassed: number; hiddenTotal: number; failures: string[] } | null;
}

export const CodeReviewResultSchema = z.object({
  correctness_score: z.number().min(0).max(100),
  time_complexity_score: z.number().min(0).max(100),
  space_complexity_score: z.number().min(0).max(100),
  code_quality_score: z.number().min(0).max(100),
  explanation_score: z.number().min(0).max(100),
  
  estimated_time_complexity: z.string(),
  estimated_space_complexity: z.string(),
  
  correctness_details: z.string(),
  complexity_details: z.string(),
  code_quality_details: z.string(),
  explanation_details: z.string(),
  
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  recommendations: z.array(z.string()),
  
  overall_score: z.number().min(0).max(100),

  // --- Degradation markers -------------------------------------------------
  // `degraded: true` means the AI review never completed. Only
  // `correctness_score` (computed deterministically from the test harness)
  // carries meaning; every AI-derived score is zeroed and must not be read as
  // a judgement of the submission.
  degraded: z.boolean().default(false),
  // "partial": the AI text review failed but real test results (and, where
  // measured, the deterministic complexity verdict) were scored. Not degraded:
  // the scores that exist are evidence; quality/explanation are excluded.
  status: z.enum(["complete", "partial", "unavailable"]).default("complete"),
  degraded_reason: z.string().nullable().default(null)
});

export type CodeReviewResult = z.infer<typeof CodeReviewResultSchema> & {
  /** Deterministic complexity analysis (measured vs optimal), shown to recruiters. */
  complexity_analysis?: ComplexityReport | null;
  /** Which score components carry evidence and where each came from. */
  scoring_basis?: Record<string, string>;
  ai_review_available?: boolean;
};

const WEIGHTS = { correctness: 0.40, time: 0.20, space: 0.10, quality: 0.15, explanation: 0.15 };

/** Blend an AI complexity score with the measured one (measured evidence gets half the weight). */
function blend(ai: number, measured: number | null | undefined): number {
  return measured === null || measured === undefined ? ai : Math.round((ai + measured) / 2);
}

/**
 * Degraded review: emitted when the AI review cannot be produced. It reports the
 * deterministic test-harness result and nothing else. Previously this shape was
 * unreachable — it lived inside the task function while the governor threw
 * outside it, so every coding submission 500'd.
 */
function buildDegradedReview(correctnessScore: number, reason: string): CodeReviewResult {
  const notice = "AI CODE REVIEW UNAVAILABLE - this submission was not assessed for complexity, quality or explanation.";
  return {
    correctness_score: correctnessScore,
    time_complexity_score: 0,
    space_complexity_score: 0,
    code_quality_score: 0,
    explanation_score: 0,
    estimated_time_complexity: "Not analysed",
    estimated_space_complexity: "Not analysed",
    correctness_details: `Automated test harness result only: ${correctnessScore}% of test cases passed. ${notice}`,
    complexity_details: notice,
    code_quality_details: notice,
    explanation_details: notice,
    strengths: [],
    weaknesses: [],
    recommendations: [],
    overall_score: 0,
    degraded: true,
    status: "unavailable",
    degraded_reason: reason
  };
}

function measuredFacts(input: CodeReviewInput): { tests: string; complexity: string } {
  const b = input.testBreakdown;
  const tests = input.testCasesTotal
    ? `Tests: ${input.testCasesPassed ?? 0}/${input.testCasesTotal} passed` + (b ? ` (visible ${b.visiblePassed}/${b.visibleTotal}, hidden ${b.hiddenPassed}/${b.hiddenTotal}).` : ".")
    : "";
  const c = input.complexity;
  const complexity = c && c.measured
    ? `Measured complexity: time ${c.candidate.estimatedTime ? `O(${c.candidate.estimatedTime})` : "n/a"} (${c.timeVerdict}, optimal ${c.optimal.time}); space ${c.candidate.estimatedSpace ? `O(${c.candidate.estimatedSpace})` : "not measured"} (${c.spaceVerdict}, optimal ${c.optimal.space}).`
    : "";
  return { tests, complexity };
}

/**
 * Review built without the AI text part, from real test results and the
 * deterministic complexity verdict. Overall score is re-weighted over the
 * components that were actually measured (correctness always; time/space when
 * the benchmark ran), so missing AI components neither count as zero nor get
 * invented.
 */
export function buildPartialReview(input: CodeReviewInput, correctnessScore: number, reason: string): CodeReviewResult {
  const c = input.complexity ?? null;
  const parts: Array<[number, number]> = [[correctnessScore, WEIGHTS.correctness]];
  if (c?.timeScore != null) parts.push([c.timeScore, WEIGHTS.time]);
  if (c?.spaceScore != null) parts.push([c.spaceScore, WEIGHTS.space]);
  const wsum = parts.reduce((a, [, w]) => a + w, 0);
  const overall = Math.round(parts.reduce((a, [v, w]) => a + v * w, 0) / wsum);
  const b = input.testBreakdown;
  const notice = "AI text review unavailable: code quality and explanation were not assessed and are excluded from the overall score.";
  return {
    correctness_score: correctnessScore,
    time_complexity_score: c?.timeScore ?? 0,
    space_complexity_score: c?.spaceScore ?? 0,
    code_quality_score: 0,
    explanation_score: 0,
    estimated_time_complexity: c?.candidate.estimatedTime ? `O(${c.candidate.estimatedTime}) (measured)` : "Not measured",
    estimated_space_complexity: c?.candidate.estimatedSpace ? `O(${c.candidate.estimatedSpace}) (measured)` : "Not measured",
    correctness_details:
      `${measuredFacts(input).tests}` +
      (b && b.failures.length ? ` Failures: ${b.failures.join("; ")}.` : "") +
      (measuredFacts(input).complexity ? ` ${measuredFacts(input).complexity}` : "") +
      ` ${notice}`,
    complexity_details: c ? c.summary : "Complexity was not measured.",
    code_quality_details: notice,
    explanation_details: notice,
    strengths: [],
    weaknesses: [],
    recommendations: [],
    overall_score: overall,
    degraded: false,
    status: "partial",
    degraded_reason: reason,
    complexity_analysis: c,
    ai_review_available: false,
    scoring_basis: {
      correctness: "test harness",
      time_complexity: c?.timeScore != null ? "measured (deterministic)" : "not measured - excluded",
      space_complexity: c?.spaceScore != null ? "measured (deterministic)" : "not measured - excluded",
      code_quality: "not assessed - excluded",
      explanation: "not assessed - excluded",
    },
  };
}

export async function runCodeReviewAgent(input: CodeReviewInput): Promise<CodeReviewResult> {
  // Determine correctness automatically if test cases are provided.
  // Computed outside the governed task so the fallback can report it too.
  // With real test results, correctness is measured. Without them, a clean
  // exit (exit code 0) says nothing about whether the code solves the problem:
  // the untouched "pass" template exits 0 and used to score 100. In that case
  // the reviewer judges correctness from the code, capped when it fails to run.
  const hasTests = !!(input.testCasesTotal && input.testCasesTotal > 0);
  const ranAndFailed = !!input.executionResult && (input.executionResult.exitCode !== 0 || !!input.executionResult.compileError);
  let correctnessScore = 0;
  if (hasTests) {
    const passed = input.testCasesPassed ?? 0;
    correctnessScore = Math.round((passed / (input.testCasesTotal as number)) * 100);
  }

  return await AgentRegistry.runControlledTask("CodeReview", async () => {
    const SYSTEM_PROMPT = `You are the enterprise CodeReviewAgent.
    Your job is to analyze a candidate's code submission, its execution metrics, test case pass rates, and the candidate's explanation.

    Evaluate across five strict criteria:
    1. Correctness (40% weight): Standard runtime validation.
    2. Time Complexity (20% weight): Deduce Big-O (O(N), O(N log N), O(N^2), etc.). Enforce optimal solutions.
    3. Space Complexity (10% weight): Enforce memory conservation and optimal aux space.
    4. Code Quality (15% weight): Inspect readability, structure, and variable naming conventions.
    5. Explanation (15% weight): Score how clearly the candidate explains their algorithmic choices.

    Judge correctness from whether the code actually solves the QUESTION (a stub,
    placeholder or empty function scores 0), using the execution result as evidence.

    Output strictly one JSON object with exactly these fields, no markdown:
    {
      "correctness_score": number 0-100,
      "time_complexity_score": number 0-100,
      "space_complexity_score": number 0-100,
      "code_quality_score": number 0-100,
      "explanation_score": number 0-100,
      "estimated_time_complexity": "string, e.g. O(n log n)",
      "estimated_space_complexity": "string",
      "correctness_details": "string",
      "complexity_details": "string",
      "code_quality_details": "string",
      "explanation_details": "string",
      "strengths": ["string"],
      "weaknesses": ["string"],
      "recommendations": ["string"]
    }
    `;

    const userPrompt = `
    QUESTION:
    ${input.question}

    LANGUAGE: ${input.language}

    SOURCE CODE:
    \`\`\`${input.language}
    ${input.sourceCode}
    \`\`\`

    EXECUTION RESULT:
    Stdout: ${input.executionResult?.stdout || "N/A"}
    Stderr: ${input.executionResult?.stderr || "N/A"}
    Compile Error: ${input.executionResult?.compileError || "N/A"}
    Exit Code: ${input.executionResult?.exitCode ?? "N/A"}

    CANDIDATE EXPLANATION:
    ${input.explanation || "No explanation provided."}

    AUTOMATED TEST CASES (executed on the server; authoritative for correctness):
    Passed: ${input.testCasesPassed ?? "N/A"} / Total: ${input.testCasesTotal ?? "N/A"}
    ${input.testBreakdown ? `Visible ${input.testBreakdown.visiblePassed}/${input.testBreakdown.visibleTotal}, hidden ${input.testBreakdown.hiddenPassed}/${input.testBreakdown.hiddenTotal}. ${input.testBreakdown.failures.slice(0, 5).join("; ")}` : ""}

    MEASURED COMPLEXITY (empirical benchmark vs a reference optimal solution):
    ${input.complexity ? input.complexity.summary : "Not measured."}
    `;

    try {
      const responseText = await ModelAbstractionLayer.executeCompletion([
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt }
      ], { responseFormat: "json_object", maxTokens: 1200 });

      const data = JSON.parse(responseText);
      
      for (const k of ["correctness_score", "time_complexity_score", "space_complexity_score", "code_quality_score", "explanation_score"]) {
        data[k] = Math.max(0, Math.min(100, Number(data[k])));
      }
      // Measured test results override the reviewer's estimate; code that
      // failed to compile or crashed cannot be mostly correct.
      if (hasTests) data.correctness_score = correctnessScore;
      else if (ranAndFailed) data.correctness_score = Math.min(data.correctness_score, 30);
      // Measured complexity is evidence too: blend it with the reviewer's estimate.
      data.time_complexity_score = blend(data.time_complexity_score, input.complexity?.timeScore);
      data.space_complexity_score = blend(data.space_complexity_score, input.complexity?.spaceScore);
      
      // Deterministic overall score calculation based on strict weights:
      // Correctness 40%, Time 20%, Space 10%, Quality 15%, Explanation 15%
      const computedOverall = Math.round(
        (data.correctness_score * 0.40) +
        (data.time_complexity_score * 0.20) +
        (data.space_complexity_score * 0.10) +
        (data.code_quality_score * 0.15) +
        (data.explanation_score * 0.15)
      );
      
      data.overall_score = computedOverall;

      const parsed: CodeReviewResult = CodeReviewResultSchema.parse(data);
      parsed.complexity_analysis = input.complexity ?? null;
      parsed.ai_review_available = true;
      // Recruiter views show these text fields; prepend the measured facts so
      // they are visible next to the reviewer's prose.
      const facts = measuredFacts(input);
      if (facts.tests) parsed.correctness_details = `${facts.tests} ${parsed.correctness_details}`;
      if (facts.complexity) {
        parsed.correctness_details = `${parsed.correctness_details} ${facts.complexity}`;
        parsed.complexity_details = `${parsed.complexity_details} [Measured: ${input.complexity!.summary}]`;
      }
      parsed.scoring_basis = {
        correctness: hasTests ? "test harness" : "AI review",
        time_complexity: input.complexity?.timeScore != null ? "AI review blended 50/50 with measurement" : "AI review",
        space_complexity: input.complexity?.spaceScore != null ? "AI review blended 50/50 with measurement" : "AI review",
        code_quality: "AI review",
        explanation: "AI review",
      };
      return parsed;
    } catch (error) {
      // Re-thrown so the governor routes to the degraded fallback below rather
      // than this layer inventing 70/70/75/50 placeholder scores.
      console.error("CodeReviewAgent attempt failed:", error);
      throw error;
    }
  }, async () => {
    const reason = "The AI code review did not complete after repeated attempts (timeout, rate limit, or malformed output).";
    // Real test results are evidence on their own: return a partial (not
    // degraded) review so the decision still counts this submission.
    if (hasTests) {
      console.error("[CodeReviewAgent]: AI review unavailable; returning partial review from test harness + measured complexity.");
      return buildPartialReview(input, correctnessScore, reason);
    }
    console.error("[CodeReviewAgent]: AI review unavailable after all governed attempts; returning flagged degraded review.");
    return { ...buildDegradedReview(correctnessScore, reason), complexity_analysis: input.complexity ?? null, ai_review_available: false };
  });
}
