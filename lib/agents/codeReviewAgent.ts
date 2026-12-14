import { AgentRegistry } from "@/lib/orchestration/agentRegistry";
import { ModelAbstractionLayer } from "@/lib/orchestration/modelAbstraction";
import { z } from "zod";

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
  status: z.enum(["complete", "unavailable"]).default("complete"),
  degraded_reason: z.string().nullable().default(null)
});

export type CodeReviewResult = z.infer<typeof CodeReviewResultSchema>;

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

    AUTOMATED TEST CASES:
    Passed: ${input.testCasesPassed ?? "N/A"} / Total: ${input.testCasesTotal ?? "N/A"}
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

      return CodeReviewResultSchema.parse(data);
    } catch (error) {
      // Re-thrown so the governor routes to the degraded fallback below rather
      // than this layer inventing 70/70/75/50 placeholder scores.
      console.error("CodeReviewAgent attempt failed:", error);
      throw error;
    }
  }, async () => {
    console.error("[CodeReviewAgent]: AI review unavailable after all governed attempts; returning flagged degraded review.");
    return buildDegradedReview(correctnessScore, "The AI code review did not complete after repeated attempts (timeout, rate limit, or malformed output).");
  });
}
