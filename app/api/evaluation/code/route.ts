import { db } from "@/lib/db/adapters/postgres";
import { codingReviews, codingQuestions, codingAttempts } from "@/lib/db/schema";
import { NextResponse } from "next/server";
import Groq from "groq-sdk";
import { z } from "zod";
import { eq } from "drizzle-orm";

export const runtime = "edge";

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY || "gsk_dummy_key_for_build",
});

const CodeEvaluationSchema = z.object({
    score: z.number(), // Overall score
    correctness_score: z.number(),
    complexity_score: z.number(),
    code_quality_score: z.number(),
    problem_solving_score: z.number(),
    reasoning_score: z.number(),
    correctness: z.string(),
    complexity: z.string(),
    strengths: z.array(z.string()),
    weaknesses: z.array(z.string()),
    recommendations: z.array(z.string()),
    estimated_time_complexity: z.string(),
    estimated_space_complexity: z.string(),
    follow_up_questions: z.array(z.string())
});

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { question, source_code, language, execution, expected_output, attemptId, sessionId, candidateId } = body;

        if (!source_code || !language) {
            return NextResponse.json({ success: false, error: "Missing source_code or language" }, { status: 400 });
        }

        const SYSTEM_PROMPT = `You are a SENIOR STAFF SOFTWARE ENGINEER reviewing a candidate's coding interview submission.
You must analyze the code comprehensively, acting as an expert interviewer.

Analyze the following aspects:
1. Correctness (Did it pass tests? Are there edge cases missed?)
2. Time Complexity (Big O)
3. Space Complexity (Big O)
4. Readability and Code Quality
5. Scalability and Production Readiness

Your output MUST be valid JSON strictly matching this schema:
{
  "score": number (0 to 100),
  "correctness_score": number (0 to 100),
  "complexity_score": number (0 to 100),
  "code_quality_score": number (0 to 100),
  "problem_solving_score": number (0 to 100),
  "reasoning_score": number (0 to 100),
  "correctness": string (Detailed analysis of logical correctness),
  "complexity": string (Detailed analysis of algorithmic complexity),
  "strengths": [string],
  "weaknesses": [string],
  "recommendations": [string],
  "estimated_time_complexity": string (e.g., "O(N)"),
  "estimated_space_complexity": string (e.g., "O(1)"),
  "follow_up_questions": [string] (1-3 questions to ask the candidate next)
}`;

        const userPrompt = `
Question: ${question || "N/A"}
Language: ${language}
Expected Output: ${expected_output || "N/A"}

Candidate Code:
\`\`\`${language}
${source_code}
\`\`\`

Execution Metrics:
stdout: ${execution?.stdout || "N/A"}
stderr: ${execution?.stderr || "N/A"}
compileError: ${execution?.compileError || "N/A"}
exitCode: ${execution?.exitCode ?? "N/A"}
time: ${execution?.time || "N/A"}
memory: ${execution?.memory || "N/A"}
`;

        const res = await groq.chat.completions.create({
            messages: [
                { role: "system", content: SYSTEM_PROMPT },
                { role: "user", content: userPrompt }
            ],
            model: "llama-3.3-70b-versatile",
            temperature: 0.1,
            response_format: { type: "json_object" },
        });

        const evaluation = CodeEvaluationSchema.parse(JSON.parse(res.choices[0]?.message?.content || "{}"));

        let finalAttemptId = attemptId;
        if (!finalAttemptId && sessionId && candidateId) {
            try {
                let qId;
                const existingQ = await db.select({ id: codingQuestions.id }).from(codingQuestions).where(eq(codingQuestions.sessionId, sessionId)).limit(1);
                if (existingQ.length > 0) {
                    qId = existingQ[0].id;
                } else {
                    const [newQ] = await db.insert(codingQuestions).values({
                        sessionId,
                        questionText: question || "Coding Question",
                        category: "Coding",
                        difficulty: "Medium",
                    }).returning({ id: codingQuestions.id });
                    qId = newQ.id;
                }

                const [newAttempt] = await db.insert(codingAttempts).values({
                    questionId: qId,
                    sessionId,
                    candidateId,
                    sourceCode: source_code,
                    language,
                    executionResult: execution ? execution : null,
                }).returning({ id: codingAttempts.id });
                
                finalAttemptId = newAttempt.id;
            } catch (dbErr) {
                console.error("Failed to dynamically insert coding attempt:", dbErr);
            }
        }

        if (finalAttemptId && sessionId && candidateId) {
            try {
                await db.insert(codingReviews).values({
                    attemptId: finalAttemptId,
                    sessionId,
                    candidateId,
                    aiReview: evaluation,
                    overallScore: evaluation.score
                });
            } catch (dbErr) {
                console.error("Failed to insert coding review:", dbErr);
            }
        }

        return NextResponse.json({
            success: true,
            evaluation
        });

    } catch (e: any) {
        console.error("Code Evaluation Error:", e);
        return NextResponse.json({ success: false, error: e.message || "Failed to evaluate code" }, { status: 500 });
    }
}
