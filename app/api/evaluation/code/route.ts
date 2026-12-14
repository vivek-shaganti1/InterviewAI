import { db } from "@/lib/db/adapters/postgres";
import { codingReviews, codingQuestions, codingAttempts } from "@/lib/db/schema";
import { NextResponse } from "next/server";
import { runCodeReviewAgent } from "@/lib/agents/codeReviewAgent";
import { and, eq } from "drizzle-orm";
import { requireSessionAccess } from "@/lib/auth/api-guard";
import { resolveSessionProblem } from "@/lib/coding/resolveProblem";
import { runHarness, isHarnessLanguage } from "@/lib/coding/harness";
import type { CandidateTestSummary, HarnessRunResult } from "@/lib/coding/types";

export const runtime = "nodejs";
// One Judge0 run with every test + the complexity benchmark, then the AI review.
export const maxDuration = 60;

/**
 * What a candidate may see about their own submission: per-test results on the
 * visible tests and the NUMBER of hidden tests passed. This is the norm on
 * coding platforms (LeetCode/HackerRank report "x / y test cases passed"): it
 * tells the candidate whether edge cases failed without revealing their inputs
 * or expected outputs. There is one submission per question, so the count
 * cannot be used to probe the hidden tests. No scores, complexity verdicts,
 * reviewer notes or hiring signals are included.
 */
function candidateSummary(h: HarnessRunResult | null): CandidateTestSummary {
    if (!h || !h.ok) {
        return { visible: [], visiblePassed: 0, visibleTotal: 0, hiddenPassed: 0, hiddenTotal: 0, compileError: "", harnessAvailable: false };
    }
    return {
        visible: h.tests.filter((t) => !t.hidden),
        visiblePassed: h.visiblePassed,
        visibleTotal: h.visibleTotal,
        hiddenPassed: h.hiddenPassed,
        hiddenTotal: h.hiddenTotal,
        // Compiler output from the submit run can quote harness lines; the
        // candidate gets a flag only (Run shows full compile errors on visible tests).
        compileError: h.compileError ? "Your code did not compile. Use Run to see the compiler output." : "",
        harnessAvailable: true,
    };
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const {
            question,
            source_code,
            language,
            execution,
            attemptId,
            sessionId,
            explanation,
            problemId,
        } = body ?? {};

        if (!source_code || !language) {
            return NextResponse.json({ success: false, error: "Missing source_code or language" }, { status: 400 });
        }

        // AuthZ: coding reviews are written against a session; derive the session
        // and candidate from the authorized access, never from the request body.
        const auth = await requireSessionAccess(sessionId);
        if (auth.response) return auth.response;
        const authorizedSessionId = auth.access.sessionId;
        const authorizedCandidateId = auth.access.candidateId;
        const isCandidate = auth.access.via === "candidate";

        const normalizedLanguage = String(language).toLowerCase();

        // ---- Real tests, run on the server against the problem the session was
        // issued. Test results sent by the browser are ignored entirely.
        const resolved = await resolveSessionProblem(authorizedSessionId, typeof problemId === "string" ? problemId : null);
        let harness: HarnessRunResult | null = null;
        if (resolved.problem && isHarnessLanguage(normalizedLanguage)) {
            harness = await runHarness({ problem: resolved.problem, language: normalizedLanguage, code: String(source_code), mode: "submit" });
            if (!harness.ok) console.error("[evaluation/code] test harness unavailable:", harness.error);
        }
        const testsRan = !!harness?.ok && harness.total > 0;

        const failures = testsRan
            ? harness!.tests.filter((t) => !t.passed).slice(0, 8).map((t) =>
                t.hidden ? `hidden #${t.index + 1}: ${t.status}` : `visible #${t.index + 1}: ${t.status}${t.error ? ` (${t.error.slice(0, 120)})` : ""}`)
            : [];

        const problemText = resolved.problem
            ? `${resolved.problem.title}\n\n${resolved.problem.description}`
            : (question || "Coding Question");

        const evaluation = await runCodeReviewAgent({
            question: problemText,
            sourceCode: source_code,
            language,
            // The server's own run, not the browser's claim.
            executionResult: testsRan
                ? {
                    stdout: "",
                    stderr: harness!.compileError ? "" : (harness!.tests.find((t) => t.error && !t.hidden)?.error || ""),
                    compileError: harness!.compileError,
                    exitCode: harness!.compileError || harness!.passed < harness!.total ? 1 : 0,
                }
                : (execution || null),
            explanation: explanation || "",
            testCasesPassed: testsRan ? harness!.passed : 0,
            testCasesTotal: testsRan ? harness!.total : 0,
            complexity: testsRan ? harness!.complexity : null,
            testBreakdown: testsRan
                ? { visiblePassed: harness!.visiblePassed, visibleTotal: harness!.visibleTotal, hiddenPassed: harness!.hiddenPassed, hiddenTotal: harness!.hiddenTotal, failures }
                : null,
        });

        // Recruiter-facing record of exactly what was graded.
        const storedReview = {
            ...evaluation,
            problem: resolved.problem
                ? { id: resolved.problem.id, title: resolved.problem.title, difficulty: resolved.problem.difficulty, category: resolved.problem.category, resolvedFrom: resolved.source }
                : null,
            test_results: testsRan
                ? {
                    passed: harness!.passed,
                    total: harness!.total,
                    visiblePassed: harness!.visiblePassed,
                    visibleTotal: harness!.visibleTotal,
                    hiddenPassed: harness!.hiddenPassed,
                    hiddenTotal: harness!.hiddenTotal,
                    compileError: harness!.compileError,
                    judge0Status: harness!.judge0Status,
                    tests: harness!.tests,
                }
                : { unavailable: true, reason: !resolved.problem ? "No structured problem found for this session" : (harness?.error || "Unsupported language") },
        };

        let finalAttemptId = attemptId;
        if (!finalAttemptId) {
            try {
                const questionText = resolved.problem ? `${resolved.problem.title}: ${resolved.problem.description}` : (question || "Coding Question");
                let qId;
                const existingQ = await db.select({ id: codingQuestions.id }).from(codingQuestions)
                    .where(and(eq(codingQuestions.sessionId, authorizedSessionId), eq(codingQuestions.questionText, questionText))).limit(1);
                if (existingQ.length > 0) {
                    qId = existingQ[0].id;
                } else {
                    const [newQ] = await db.insert(codingQuestions).values({
                        sessionId: authorizedSessionId,
                        questionText,
                        category: resolved.problem?.category || "Coding",
                        difficulty: resolved.problem?.difficulty || "Medium",
                    }).returning({ id: codingQuestions.id });
                    qId = newQ.id;
                }

                const [newAttempt] = await db.insert(codingAttempts).values({
                    questionId: qId,
                    sessionId: authorizedSessionId,
                    candidateId: authorizedCandidateId,
                    sourceCode: source_code,
                    language,
                    executionResult: testsRan
                        ? { source: "server_harness", judge0Status: harness!.judge0Status, passed: harness!.passed, total: harness!.total, compileError: harness!.compileError }
                        : (execution ? execution : null),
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
                    aiReview: storedReview,
                    overallScore: evaluation.overall_score
                });
            } catch (dbErr) {
                console.error("Failed to insert coding review:", dbErr);
            }
        }

        const testSummary = candidateSummary(harness);
        // Drives the adaptive interview flow (0-10). Derived only from the test
        // pass rate the candidate already sees in testSummary, so it reveals
        // no score beyond that. Neutral 5 when the tests could not run, so an
        // execution-service outage does not push the difficulty down.
        const historyScore = testsRan ? Math.round((harness!.passed / harness!.total) * 10) : 5;

        if (isCandidate) {
            return NextResponse.json({ success: true, testSummary, historyScore });
        }
        return NextResponse.json({ success: true, evaluation: storedReview, testSummary, historyScore });

    } catch (e) {
        console.error("Code Evaluation Error:", e);
        return NextResponse.json({ success: false, error: "Failed to evaluate code" }, { status: 500 });
    }
}
