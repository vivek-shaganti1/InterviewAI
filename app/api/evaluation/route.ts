import { NextResponse } from "next/server";
import { runTechnicalAgent, runBehavioralAgent, runAuthenticityAgent, runRecruiterAgent, runTelemetryAgent, runGroundingEvaluator } from "@/lib/agents/evaluators";
import { resolveAgentConsensus } from "@/lib/agents/consensus";
import { interviewRepository } from "@/lib/db/repositories";
import { db } from "@/lib/db/adapters/postgres";
import { evaluationReports, interviewRooms, roomCandidates } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { requireSessionAccess } from "@/lib/auth/api-guard";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { question, answer, blueprint, history = [], telemetry = {}, sessionId } = body;

        if (!question || !answer) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        // AuthZ: evaluations are written against a session; only the candidate
        // that owns it or a member of the owning org may submit one.
        const auth = await requireSessionAccess(sessionId);
        if (auth.response) return auth.response;

        // Room configuration, read directly. This used to go through the
        // recruiter-only getSessionDetails action, which always refused the
        // candidate, so room strictness/sensitivity and the pause switch were
        // silently ignored during real interviews. requireSessionAccess above
        // has already authorized this session.
        let roomConfig = null;
        try {
            const roomRows = await db
                .select({ roomConfig: interviewRooms.roomConfig, status: interviewRooms.status })
                .from(roomCandidates)
                .innerJoin(interviewRooms, eq(roomCandidates.roomId, interviewRooms.id))
                .where(eq(roomCandidates.sessionId, sessionId))
                .limit(1);
            if (roomRows[0]?.status === 'paused') {
                return NextResponse.json({ error: "ROOM_PAUSED" }, { status: 403 });
            }
            roomConfig = roomRows[0]?.roomConfig ?? null;
        } catch (dbErr) {
            console.error("Error fetching room config in evaluation route:", dbErr);
        }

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

        // Persistent Enterprise Logging (Non-blocking if sessionId is not provided)
        if (body.sessionId) {
            try {
                // 1. Insert Evaluation Report
                const evalReport = await interviewRepository.createEvaluation({
                    sessionId: body.sessionId,
                    question,
                    answer,
                    // The score columns are integers. A fractional score
                    // (e.g. 7.5) made Postgres reject the row, the error was
                    // swallowed below, and the answer vanished from the final
                    // decision.
                    technicalScore: Math.round(finalEvaluation.technical_score),
                    communicationScore: Math.round(finalEvaluation.communication_score),
                    architectureScore: Math.round(finalEvaluation.architecture_score),
                    authenticityScore: Math.round(finalEvaluation.authenticity_score ?? 100),
                    suspiciousClaims: finalEvaluation.suspicious_claims ?? [],
                    strengths: finalEvaluation.strengths ?? [],
                    weaknesses: finalEvaluation.weaknesses ?? [],
                    expectedRubric: groundingResult.rubric,
                    evidence: {
                        reasoning: groundingResult.reasoning,
                        rawScore: groundingResult.score,
                        // When an agent failed (rate limit, bad output) its
                        // fallback scores are zeros. The row is still kept so
                        // the transcript and question order survive a refresh,
                        // but the decision engine skips degraded rows instead
                        // of averaging the zeros in as real scores.
                        degraded: Boolean(finalEvaluation.degraded),
                    }
                });

                // 2 & 3. Telemetry and the agent consensus log are independent
                // writes: do them in one round trip. Telemetry is only stored
                // when the camera actually produced a focus score; a missing
                // camera is no longer recorded as perfect focus.
                const writes: Promise<unknown>[] = [
                    interviewRepository.createConsensus({
                        sessionId: body.sessionId,
                        evaluationReportId: evalReport.id,
                        techAgentNotes: techResult.feedback,
                        behavioralAgentNotes: behavResult.feedback,
                        authAgentNotes: JSON.stringify(authResult.suspicious_claims),
                        recruiterAgentDecision: recruiterResult.recruiter_recommendation,
                    }),
                ];
                // null/undefined means "no camera reading"; Number(null) is 0,
                // which used to be stored as 0% focus.
                if (telemetry && telemetry.focus_score != null && telemetry.focus_score !== "" && Number.isFinite(Number(telemetry.focus_score))) {
                    writes.push(interviewRepository.createTelemetry({
                        sessionId: body.sessionId,
                        focusScore: Math.round(Number(telemetry.focus_score)),
                        stressLevel: typeof telemetry.stress_level === 'string' ? telemetry.stress_level : 'Normal',
                        cheatingRisk: telemetry.cheating_risk === "High" ? "High" : "Low",
                        readingSuspicion: telemetry.cheating_risk === "High",
                    }));
                }
                await Promise.all(writes);

            } catch (dbError) {
                console.error("Enterprise Persistence Error:", dbError);
                // We don't fail the interview if DB logging fails, just log it.
            }
        }

        // Only the consensus goes back to the browser. The raw agent outputs
        // (including the recruiter agent's hire/reject recommendation) were
        // returned to the candidate and unused by the page.
        return NextResponse.json({
            success: true,
            evaluation: finalEvaluation,
        });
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
        const auth = await requireSessionAccess(sessionId);
        if (auth.response) return auth.response;

        const records = await db.select().from(evaluationReports).where(eq(evaluationReports.sessionId, sessionId));
        return NextResponse.json({ success: true, evaluations: records });
    } catch (err) {
        console.error("Evaluation report fetch error:", err);
        return NextResponse.json({ success: false, error: "Failed to load evaluations" }, { status: 500 });
    }
}
