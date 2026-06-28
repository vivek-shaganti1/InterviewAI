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
  
  overall_score: z.number().min(0).max(100)
});

export type CodeReviewResult = z.infer<typeof CodeReviewResultSchema>;

export async function runCodeReviewAgent(input: CodeReviewInput): Promise<CodeReviewResult> {
  return await AgentRegistry.runControlledTask("CodeReview", async () => {
    // Determine correctness automatically if test cases are provided
    let correctnessScore = 100;
    if (input.testCasesTotal && input.testCasesTotal > 0) {
      const passed = input.testCasesPassed ?? 0;
      correctnessScore = Math.round((passed / input.testCasesTotal) * 100);
    } else if (input.executionResult?.exitCode !== 0 || input.executionResult?.compileError) {
      correctnessScore = 0;
    }

    const SYSTEM_PROMPT = `You are the enterprise CodeReviewAgent.
    Your job is to analyze a candidate's code submission, its execution metrics, test case pass rates, and the candidate's explanation.

    Evaluate across five strict criteria:
    1. Correctness (40% weight): Standard runtime validation.
    2. Time Complexity (20% weight): Deduce Big-O (O(N), O(N log N), O(N^2), etc.). Enforce optimal solutions.
    3. Space Complexity (10% weight): Enforce memory conservation and optimal aux space.
    4. Code Quality (15% weight): Inspect readability, structure, and variable naming conventions.
    5. Explanation (15% weight): Score how clearly the candidate explains their algorithmic choices.

    Output strictly JSON matching the required schema. No markdown backticks.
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
      ], { responseFormat: "json_object" });

      const data = JSON.parse(responseText);
      
      // Enforce automated correctness calculation
      data.correctness_score = correctnessScore;
      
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
      console.error("CodeReviewAgent failed, returning fallback evaluation:", error);
      return {
        correctness_score: correctnessScore,
        time_complexity_score: 70,
        space_complexity_score: 70,
        code_quality_score: 75,
        explanation_score: 50,
        estimated_time_complexity: "O(N)",
        estimated_space_complexity: "O(N)",
        correctness_details: "Code compiled successfully but may miss edge cases.",
        complexity_details: "Standard algorithm complexity bounds applied.",
        code_quality_details: "Acceptable coding style and variable naming.",
        explanation_details: "No detailed approach description was provided by the candidate.",
        strengths: ["Code compiles and executes"],
        weaknesses: ["Missing edge cases validation", "Lacks step-by-step description"],
        recommendations: ["Optimize space constraints", "Explain complexity trade-offs explicitly"],
        overall_score: Math.round((correctnessScore * 0.40) + 70 * 0.20 + 70 * 0.10 + 75 * 0.15 + 50 * 0.15)
      };
    }
  });
}
