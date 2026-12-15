import { db } from "@/lib/db/adapters/postgres";
import { codingReviews, codingQuestions, codingAttempts } from "@/lib/db/schema";
import { checkAnswer, isTimeUp } from "@/lib/orchestration/sessionState";
import { loadProgress, loadSessionContext, withSessionLock } from "@/lib/orchestration/sessionStore";
import { NextResponse } from "next/server";
import { runCodeReviewAgent } from "@/lib/agents/codeReviewAgent";
import { and, eq } from "drizzle-orm";
import { requireSessionAccess } from "@/lib/auth/api-guard";
import { resolveIssuedProblem } from "@/lib/coding/resolveProblem";
import { runHarness, isHarnessLanguage } from "@/lib/coding/harness";
import type { CandidateTestSummary, HarnessRunResult } from "@/lib/coding/types";

export const runtime = "nodejs";
// One Judge0 run with every test + the complexity benchmark, then the AI review.
export const maxDuration = 60;
const MAX_CODE_BYTES = 64 * 1024;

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
        const { source_code, language, sessionId, explanation, questionIndex } = body ?? {};

        if (typeof source_code !== "string" || !source_code.trim() || !language) {
            return NextResponse.json({ success: false, error: "Missing source_code or language" }, { status: 400 });
        }
        if (new TextEncoder().encode(source_code).length > MAX_CODE_BYTES) {
            return NextResponse.json({ success: false, error: "Code is too large (64KB limit)" }, { status: 413 });
        }

        // AuthZ: coding reviews are written against a session; derive the session
        // and candidate from the authorized access, never from the request body.
        const auth = await requireSessionAccess(sessionId);
        if (auth.response) return auth.response;
        const authorizedSessionId = auth.access.sessionId;
        const authorizedCandidateId = auth.access.candidateId;
        if (auth.access.via !== "candidate") {
            return NextResponse.json({ success: false, error: "Only the candidate can submit code." }, { status: 403 });
        }

        const [context, progress] = await Promise.all([loadSessionContext(authorizedSessionId), loadProgress(authorizedSessionId)]);
        if (!context || context.status === "completed") return NextResponse.json({ success: false, error: "INTERVIEW_COMPLETED" }, { status: 409 });
        if (context.roomStatus === "paused") return NextResponse.json({ success: false, error: "ROOM_PAUSED" }, { status: 403 });
        if (isTimeUp(context.startedAt, context.roomConfig?.interviewDuration)) return NextResponse.json({ success: false, error: "TIME_UP" }, { status: 409 });
        const check = checkAnswer(progress, questionIndex, "coding");
        if (!check.ok) {
            if (check.code === "ALREADY_ANSWERED") return NextResponse.json({ success: true, alreadyAnswered: true, testSummary: candidateSummary(null) });
            return NextResponse.json({ success: false, error: check.code }, { status: check.status });
        }

        const normalizedLanguage = String(language).toLowerCase();

        // ---- Real tests, run on the server against the problem the session was
        // issued. Test results sent by the browser are ignored entirely.
        const resolved = resolveIssuedProblem(check.question);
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
            : check.question.questionText;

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
                : null,
            explanation: typeof explanation === "string" ? explanation.slice(0, 5000) : "",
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
            questionIndex,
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

        // One submission per question: the first one saved counts.
        await withSessionLock(authorizedSessionId, async (tx) => {
            const now = await loadProgress(authorizedSessionId, tx);
            if (!checkAnswer(now, questionIndex, "coding").ok) return;
            const questionText = resolved.problem ? `${resolved.problem.title}: ${resolved.problem.description}` : check.question.questionText;
            const [existingQ] = await tx.select({ id: codingQuestions.id }).from(codingQuestions)
                .where(and(eq(codingQuestions.sessionId, authorizedSessionId), eq(codingQuestions.questionText, questionText))).limit(1);
            const qId = existingQ?.id ?? (await tx.insert(codingQuestions).values({
                sessionId: authorizedSessionId,
                questionText,
                category: resolved.problem?.category || "Coding",
                difficulty: resolved.problem?.difficulty || "Medium",
            }).returning({ id: codingQuestions.id }))[0].id;
            const [attempt] = await tx.insert(codingAttempts).values({
                questionId: qId,
                sessionId: authorizedSessionId,
                candidateId: authorizedCandidateId,
                sourceCode: source_code,
                language,
                executionResult: testsRan
                    ? { source: "server_harness", judge0Status: harness!.judge0Status, passed: harness!.passed, total: harness!.total, compileError: harness!.compileError }
                    : null,
            }).returning({ id: codingAttempts.id });
            await tx.insert(codingReviews).values({
                attemptId: attempt.id,
                sessionId: authorizedSessionId,
                candidateId: authorizedCandidateId,
                aiReview: storedReview,
                overallScore: evaluation.overall_score,
            });
        });

        const testSummary = candidateSummary(harness);
        return NextResponse.json({ success: true, testSummary });

    } catch (e) {
        console.error("Code Evaluation Error:", e);
        return NextResponse.json({ success: false, error: "Failed to evaluate code" }, { status: 500 });
    }
}
