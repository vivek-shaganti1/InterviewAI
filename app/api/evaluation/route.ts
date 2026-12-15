import { NextResponse } from "next/server";
import { runTechnicalAgent, runBehavioralAgent, runAuthenticityAgent, runRecruiterAgent, runTelemetryAgent, runGroundingEvaluator } from "@/lib/agents/evaluators";
import { resolveAgentConsensus } from "@/lib/agents/consensus";
import { db } from "@/lib/db/adapters/postgres";
import { agentConsensusLogs, behavioralTelemetry, candidateMemoryStates, evaluationReports, replayEvents } from "@/lib/db/schema";
import { and, desc, eq, gte } from "drizzle-orm";
import { requireSessionAccess } from "@/lib/auth/api-guard";
import { checkAnswer, isTimeUp, MAX_ANSWER_CHARS } from "@/lib/orchestration/sessionState";
import { issueQuestion, loadProgress, loadSessionContext, QUESTION_ISSUED, withSessionLock } from "@/lib/orchestration/sessionStore";

/**
 * Camera and paste signals recorded by the server since the current question
 * was asked. A focus score sent along with the answer is not used.
 */
async function telemetrySinceQuestion(sessionId: string) {
    const [asked] = await db.select({ at: replayEvents.createdAt }).from(replayEvents)
        .where(and(eq(replayEvents.sessionId, sessionId), eq(replayEvents.eventType, QUESTION_ISSUED)))
        .orderBy(desc(replayEvents.createdAt)).limit(1);
    if (!asked) return {};
    const [frames, pastes] = await Promise.all([
        db.select({ focus: behavioralTelemetry.focusScore, reading: behavioralTelemetry.readingSuspicion }).from(behavioralTelemetry)
            .where(and(eq(behavioralTelemetry.sessionId, sessionId), gte(behavioralTelemetry.timestamp, asked.at))),
        db.select({ id: replayEvents.id }).from(replayEvents)
            .where(and(eq(replayEvents.sessionId, sessionId), eq(replayEvents.eventType, "paste_attempt"), gte(replayEvents.createdAt, asked.at))).limit(1),
    ]);
    return {
        focus_score: frames.length ? frames.reduce((a, f) => a + f.focus, 0) / frames.length : null,
        cheating_risk: pastes.length > 0 || frames.some((f) => f.reading) ? "High" : "Low",
    };
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { sessionId, questionIndex } = body;
        const answer = typeof body.answer === "string" ? body.answer.trim() : "";

        if (!answer) {
            return NextResponse.json({ success: false, error: "Missing required fields" }, { status: 400 });
        }
        if (answer.length > MAX_ANSWER_CHARS) {
            return NextResponse.json({ success: false, error: "That answer is too long. Please shorten it." }, { status: 413 });
        }

        const auth = await requireSessionAccess(sessionId);
        if (auth.response) return auth.response;
        if (auth.access.via !== "candidate") {
            return NextResponse.json({ success: false, error: "Only the candidate can answer." }, { status: 403 });
        }

        // The question, the plan and the history are the server's own records.
        // The request names only which question it answers.
        const [context, progress, planRows, telemetry] = await Promise.all([
            loadSessionContext(sessionId),
            loadProgress(sessionId),
            db.select({ compressedState: candidateMemoryStates.compressedState }).from(candidateMemoryStates)
                .where(and(eq(candidateMemoryStates.sessionId, sessionId), eq(candidateMemoryStates.iteration, 0))).limit(1),
            telemetrySinceQuestion(sessionId),
        ]);
        if (!context || context.status === "completed") {
            return NextResponse.json({ success: false, error: "INTERVIEW_COMPLETED" }, { status: 409 });
        }
        if (context.roomStatus === "paused") {
            return NextResponse.json({ success: false, error: "ROOM_PAUSED" }, { status: 403 });
        }
        if (isTimeUp(context.startedAt, context.roomConfig?.interviewDuration)) {
            return NextResponse.json({ success: false, error: "TIME_UP" }, { status: 409 });
        }
        const check = checkAnswer(progress, questionIndex, "text");
        if (!check.ok) {
            // A retry after a lost response: the first answer is already saved.
            if (check.code === "ALREADY_ANSWERED") return NextResponse.json({ success: true, alreadyAnswered: true });
            return NextResponse.json({ success: false, error: check.code }, { status: check.status });
        }
        // The closing question ("do you have any questions for us?") is not scored.
        if (check.question.state === "CLOSING") return NextResponse.json({ success: true });
        const question = check.question.questionText;
        let blueprint: any = null;
        try { blueprint = planRows[0] ? JSON.parse(planRows[0].compressedState) : null; } catch { /* unreadable plan: score without it */ }
        const history: { question: string; answer: string }[] = progress.history.map((h) => ({ question: h.question, answer: h.answer }));
        const roomConfig = context.roomConfig;

        const config = roomConfig as any;
        const gradingStrictness = config?.gradingStrictness ?? 7;
        const cheatingSensitivity = config?.cheatingSensitivity ?? 8;

        // AI Cost Optimization: Token Summarization / Truncation
        let optimizedHistory = history;
        if (history.length > 50) {
            optimizedHistory = [...history.slice(0, 5), { question: "...", answer: "[History Summarized for Token Optimization]" }, ...history.slice(-45)];
        }

        // Agent execution. The recruiter agent only needs the technical and
        // behavioral agents' scores, so it starts as soon as those two finish
        // and runs alongside the two-step grounding evaluator. Before, it waited
        // for grounding too: three LLM round trips in a row on every answer.
        const techP = runTechnicalAgent(question, answer, blueprint, gradingStrictness);
        const behavP = runBehavioralAgent(question, answer, blueprint, gradingStrictness);
        const recruiterP = Promise.all([techP, behavP]).then(([t, b]) =>
            runRecruiterAgent(question, answer, blueprint, t.technical_score, b.communication_score)
        );
        const [techResult, behavResult, authResult, telemetryResult, groundingResult, recruiterResult] = await Promise.all([
            techP,
            behavP,
            runAuthenticityAgent(question, answer, optimizedHistory, gradingStrictness),
            runTelemetryAgent(telemetry, cheatingSensitivity),
            runGroundingEvaluator(question, answer, blueprint),
            recruiterP,
        ]);

        // Enforce grounding on the raw technical score.
        // The grounding evaluator may omit `score` entirely; dividing undefined by
        // 10 yields NaN, which then fails zod downstream and 500s the whole route
        // mid-interview. Only trust the grounded value when it is a finite number.
        const rawGroundingScore = Number(groundingResult?.score);
        if (Number.isFinite(rawGroundingScore)) {
            const groundedTechnicalScore = Math.min(10, Math.max(0, Math.round(rawGroundingScore / 10)));
            techResult.technical_score = groundedTechnicalScore;
        }

        // Final Orchestration Consensus
        const finalEvaluation = resolveAgentConsensus(techResult, behavResult, authResult, recruiterResult, telemetryResult);

        // Save first, then answer: the next question is chosen from these rows,
        // so an answer that was not saved must be reported and retried.
        const saved = await withSessionLock(sessionId, async (tx) => {
            const now = await loadProgress(sessionId, tx);
            if (!checkAnswer(now, questionIndex, "text").ok) return false; // answered meanwhile
            const [evalReport] = await tx.insert(evaluationReports).values({
                sessionId,
                question,
                answer,
                // The score columns are integers.
                technicalScore: Math.round(finalEvaluation.technical_score),
                communicationScore: Math.round(finalEvaluation.communication_score),
                architectureScore: Math.round(finalEvaluation.architecture_score),
                authenticityScore: Math.round(finalEvaluation.authenticity_score ?? 100),
                suspiciousClaims: finalEvaluation.suspicious_claims ?? [],
                strengths: finalEvaluation.strengths ?? [],
                weaknesses: finalEvaluation.weaknesses ?? [],
                expectedRubric: groundingResult.rubric,
                evidence: {
                    questionIndex,
                    reasoning: groundingResult.reasoning,
                    rawScore: groundingResult.score,
                    // When an agent failed its fallback scores are zeros. The
                    // row is kept for the transcript; the decision skips it.
                    degraded: Boolean(finalEvaluation.degraded),
                },
            }).returning({ id: evaluationReports.id });
            await tx.insert(agentConsensusLogs).values({
                sessionId,
                evaluationReportId: evalReport.id,
                techAgentNotes: techResult.feedback,
                behavioralAgentNotes: behavResult.feedback,
                authAgentNotes: JSON.stringify(authResult.suspicious_claims),
                recruiterAgentDecision: recruiterResult.recruiter_recommendation,
            });
            return true;
        });

        // A follow-up the authenticity agent asked for becomes the next
        // question, unless the interview has reached its question limit.
        const limit = context.roomConfig?.questionCount ?? 10;
        if (saved && finalEvaluation.verification_question && progress.nextIndex < limit - 1) {
            await issueQuestion(sessionId, {
                index: progress.nextIndex,
                questionText: String(finalEvaluation.verification_question),
                questionType: "text",
                codingMetadata: null,
                state: check.question.state,
            }).catch((e) => console.error("Could not save the follow-up question:", e));
        }

        // Scores and notes are for the hiring team, not the candidate.
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Evaluation API error:", error);
        return NextResponse.json(
            { success: false, error: "Failed to evaluate answer" },
            { status: 500 }
        );
    }
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const sessionId = searchParams.get("sessionId");
        if (!sessionId) {
            return NextResponse.json({ error: "Missing sessionId" }, { status: 400 });
        }

        // AuthZ: without this, any session UUID dumped another tenant's full
        // evaluation reports (questions, answers, scores).
        const auth = await requireSessionAccess(sessionId, { preferOrg: true });
        if (auth.response) return auth.response;
        if (auth.access.via !== "org") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

        const records = await db.select().from(evaluationReports).where(eq(evaluationReports.sessionId, sessionId));
        return NextResponse.json({ success: true, evaluations: records });
    } catch (err) {
        console.error("Evaluation report fetch error:", err);
        return NextResponse.json({ success: false, error: "Failed to load evaluations" }, { status: 500 });
    }
}
