import { db } from "@/lib/db/adapters/postgres";
import { codingReviews, codingQuestions, codingAttempts } from "@/lib/db/schema";
import { NextResponse } from "next/server";
import { runCodeReviewAgent } from "@/lib/agents/codeReviewAgent";
import { eq } from "drizzle-orm";
import { requireSessionAccess } from "@/lib/auth/api-guard";

export const runtime = "nodejs";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { 
            question, 
            source_code, 
            language, 
            execution, 
            expected_output, 
            attemptId, 
            sessionId, 
            candidateId,
            explanation,
            testCasesPassed,
            testCasesTotal
        } = body;

        if (!source_code || !language) {
            return NextResponse.json({ success: false, error: "Missing source_code or language" }, { status: 400 });
        }

        // AuthZ: coding reviews are written against a session; derive the session
        // and candidate from the authorized access, never from the request body.
        const auth = await requireSessionAccess(sessionId);
        if (auth.response) return auth.response;
        const authorizedSessionId = auth.access.sessionId;
        const authorizedCandidateId = auth.access.candidateId;

        // Call CodeReviewAgent to get weighted evaluation
        const evaluation = await runCodeReviewAgent({
            question: question || "Coding Question",
            sourceCode: source_code,
            language,
            executionResult: execution || null,
            expectedOutput: expected_output || "",
            explanation: explanation || "",
            testCasesPassed: testCasesPassed || 0,
            testCasesTotal: testCasesTotal || 0
        });

        let finalAttemptId = attemptId;
        if (!finalAttemptId) {
            try {
                let qId;
                const existingQ = await db.select({ id: codingQuestions.id }).from(codingQuestions).where(eq(codingQuestions.sessionId, authorizedSessionId)).limit(1);
                if (existingQ.length > 0) {
                    qId = existingQ[0].id;
                } else {
                    const [newQ] = await db.insert(codingQuestions).values({
                        sessionId: authorizedSessionId,
                        questionText: question || "Coding Question",
                        category: "Coding",
                        difficulty: "Medium",
                    }).returning({ id: codingQuestions.id });
                    qId = newQ.id;
                }

                const [newAttempt] = await db.insert(codingAttempts).values({
                    questionId: qId,
                    sessionId: authorizedSessionId,
                    candidateId: authorizedCandidateId,
                    sourceCode: source_code,
                    language,
                    executionResult: execution ? execution : null,
                }).returning({ id: codingAttempts.id });
                
                finalAttemptId = newAttempt.id;
            } catch (dbErr) {
                console.error("Failed to dynamically insert coding attempt:", dbErr);
            }
        }

        if (finalAttemptId) {
            try {
                await db.insert(codingReviews).values({
                    attemptId: finalAttemptId,
                    sessionId: authorizedSessionId,
                    candidateId: authorizedCandidateId,
                    aiReview: evaluation,
                    overallScore: evaluation.overall_score
                });
            } catch (dbErr) {
                console.error("Failed to insert coding review:", dbErr);
            }
        }

        return NextResponse.json({
            success: true,
            evaluation
        });

    } catch (e) {
        console.error("Code Evaluation Error:", e);
        return NextResponse.json({ success: false, error: "Failed to evaluate code" }, { status: 500 });
    }
}
