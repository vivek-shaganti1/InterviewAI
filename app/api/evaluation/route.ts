import { NextResponse } from "next/server";
import { runTechnicalAgent, runBehavioralAgent, runAuthenticityAgent, runRecruiterAgent, runTelemetryAgent, runGroundingEvaluator } from "@/lib/agents/evaluators";
import { resolveAgentConsensus } from "@/lib/agents/consensus";
import { interviewRepository } from "@/lib/db/repositories";
import { getSessionDetails } from "@/app/enterprise/actions/telemetry";
import { db } from "@/lib/db/adapters/postgres";
import { evaluationReports } from "@/lib/db/schema";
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

        // Securely fetch room configuration from DB
        let roomConfig = null;
        if (sessionId) {
            try {
                const sessionDetails = await getSessionDetails(sessionId);
                if (sessionDetails.data) {
                    if (sessionDetails.data.roomStatus === 'paused') {
                        return NextResponse.json({ error: "ROOM_PAUSED" }, { status: 403 });
                    }
                    if (sessionDetails.data.roomConfig) {
                        roomConfig = sessionDetails.data.roomConfig;
                    }
                }
            } catch (dbErr) {
                console.error("Error fetching room config in evaluation route:", dbErr);
            }
        }

        const config = roomConfig as any;
        const gradingStrictness = config?.gradingStrictness ?? 7;
        const cheatingSensitivity = config?.cheatingSensitivity ?? 8;

        // AI Cost Optimization: Token Summarization / Truncation
        let optimizedHistory = history;
        if (history.length > 50) {
            optimizedHistory = [...history.slice(0, 5), { question: "...", answer: "[History Summarized for Token Optimization]" }, ...history.slice(-45)];
        }

        // Parallel Agent Execution Phase 1
        const [techResult, behavResult, authResult, telemetryResult, groundingResult] = await Promise.all([
            runTechnicalAgent(question, answer, blueprint, gradingStrictness),
            runBehavioralAgent(question, answer, blueprint, gradingStrictness),
            runAuthenticityAgent(question, answer, optimizedHistory, gradingStrictness),
            runTelemetryAgent(telemetry, cheatingSensitivity),
            runGroundingEvaluator(question, answer, blueprint)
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

        // Sequential Agent Execution Phase 2 (Recruiter needs previous scores)
        const recruiterResult = await runRecruiterAgent(
            question, 
            answer, 
            blueprint, 
            techResult.technical_score, 
            behavResult.communication_score
        );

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
                    technicalScore: finalEvaluation.technical_score,
                    communicationScore: finalEvaluation.communication_score,
                    architectureScore: finalEvaluation.architecture_score,
                    authenticityScore: finalEvaluation.authenticity_score ?? 100,
                    suspiciousClaims: finalEvaluation.suspicious_claims ?? [],
                    strengths: finalEvaluation.strengths ?? [],
                    weaknesses: finalEvaluation.weaknesses ?? [],
                    expectedRubric: groundingResult.rubric,
                    evidence: {
                        reasoning: groundingResult.reasoning,
                        rawScore: groundingResult.score
                    }
                });

                // 2. Insert Telemetry if provided
                if (telemetry && Object.keys(telemetry).length > 0) {
                    await interviewRepository.createTelemetry({
                        sessionId: body.sessionId,
                        focusScore: telemetry.focus_score ?? 100,
                        stressLevel: typeof telemetry.stress_level === 'string' ? telemetry.stress_level : 'Normal',
                        cheatingRisk: telemetry.cheating_risk === "High" ? "High" : "Low",
                        readingSuspicion: telemetry.cheating_risk === "High",
                    });
                }

                // 3. Insert Agent Consensus Logs
                await interviewRepository.createConsensus({
                    sessionId: body.sessionId,
                    evaluationReportId: evalReport.id,
                    techAgentNotes: techResult.feedback,
                    behavioralAgentNotes: behavResult.feedback,
                    authAgentNotes: JSON.stringify(authResult.suspicious_claims),
                    recruiterAgentDecision: recruiterResult.recruiter_recommendation,
                });

            } catch (dbError) {
                console.error("Enterprise Persistence Error:", dbError);
                // We don't fail the interview if DB logging fails, just log it.
            }
        }

        return NextResponse.json({
            success: true,
            evaluation: finalEvaluation,
            agents: {
                technical_agent: techResult,
                behavioral_agent: behavResult,
                authenticity_agent: authResult,
                recruiter_agent: recruiterResult,
                telemetry_agent: telemetryResult
            }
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
