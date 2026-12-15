import { NextResponse, after } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { eq, and, gt, desc } from "drizzle-orm";
import { z } from "zod";
import { 
    interviewSessions, 
    candidates, 
    evaluationReports, 
    codingReviews,
    behavioralTelemetry,
    hiringDecisions,
    candidateResumes,
    organizations,
    assessmentIntegritySummary,
    interviewRooms,
    roomCandidates,
    agentConsensusLogs,
    candidateMemoryStates,
    replayEvents
} from "@/lib/db/schema";

function tallyVotes(votes: (string | null)[]): Record<string, number> {
    const tally: Record<string, number> = {};
    for (const v of votes) {
        if (!v) continue;
        tally[v] = (tally[v] ?? 0) + 1;
    }
    return tally;
}

function memoryProfile(raw: string | undefined) {
    if (!raw) return null;
    try {
        const m = JSON.parse(raw);
        return {
            verified_expertise: m.verified_expertise,
            strong_domains: m.strong_domains,
            weak_domains: m.weak_domains,
            suspicious_domains: m.suspicious_domains,
            contradiction_history: m.contradiction_history,
        };
    } catch {
        return null;
    }
}
import { sendCandidateCompletionEmail, sendEvaluationReportEmail } from "@/lib/email/resend";
import { resolveReportRecipient } from "@/lib/email/reportRecipient";
import { getGroqClient } from "@/lib/groqClient";
import { requireSessionAccess } from "@/lib/auth/api-guard";

export const runtime = "nodejs";

const SelfEvaluationSchema = z.object({
    question_quality: z.coerce.number().min(0).max(100).catch(0),
    difficulty_progression: z.coerce.number().min(0).max(100).catch(0),
    coverage: z.coerce.number().min(0).max(100).catch(0),
    bias_risk: z.coerce.number().min(0).max(100).catch(0),
});

const DecisionSchema = z.object({
    decision: z.enum(["Strong Hire", "Hire", "Borderline", "No Hire", "Strong No Hire"]),
    why_passed: z.string().default(""),
    why_failed: z.string().default(""),
    major_strengths: z.array(z.string()).default([]),
    major_weaknesses: z.array(z.string()).default([]),
    risk_factors: z.array(z.string()).default([]),
    growth_potential: z.string().default(""),
    executive_summary: z.string().default(""),
    self_evaluation: SelfEvaluationSchema.optional(),
});

type DecisionPayload = z.infer<typeof DecisionSchema>;

/**
 * Deterministic decision used whenever the LLM cannot be trusted (malformed or
 * schema-invalid response) or when there is simply no interview evidence.
 * Writing this instead of throwing keeps the session from being stranded in a
 * non-completed state while the UI reports "completed successfully".
 */
function fallbackDecision(reason: string): DecisionPayload {
    return {
        decision: "Borderline",
        why_passed: "",
        why_failed: "",
        major_strengths: [],
        major_weaknesses: [],
        risk_factors: [reason],
        growth_potential: "",
        executive_summary: reason,
        self_evaluation: {
            question_quality: 0,
            difficulty_progression: 0,
            coverage: 0,
            bias_risk: 0,
        },
    };
}

export async function POST(req: Request) {
    const groq = getGroqClient();
    try {
        const { sessionId } = await req.json();

        if (!sessionId) {
            return NextResponse.json({ success: false, error: "Missing required fields" }, { status: 400 });
        }

        // AuthZ: this endpoint used to be unauthenticated and stamped the hiring
        // decision row with an attacker-supplied organizationId. Both the org and
        // the candidate are now derived from the authorized session, never the body.
        const auth = await requireSessionAccess(sessionId);
        if (auth.response) return auth.response;
        const organizationId = auth.access.organizationId;
        const candidateId = auth.access.candidateId;

        const dbClient = db!;

        // 1 & 2. Every input to the decision, in one round of parallel queries
        // (these were nine sequential round trips).
        const [sessionRes, candidateRes, resumeRes, allEvaluations, allCoding, telemetry, integritySummaryRes, roomRes, orgRes, consensusLogs, memoryRows, monitorRows] = await Promise.all([
            dbClient.select().from(interviewSessions).where(eq(interviewSessions.id, sessionId)).limit(1),
            dbClient.select().from(candidates).where(eq(candidates.id, candidateId)).limit(1),
            dbClient.select().from(candidateResumes).where(eq(candidateResumes.candidateId, candidateId)).limit(1),
            dbClient.select().from(evaluationReports).where(eq(evaluationReports.sessionId, sessionId)),
            dbClient.select().from(codingReviews).where(eq(codingReviews.sessionId, sessionId)),
            dbClient.select().from(behavioralTelemetry).where(eq(behavioralTelemetry.sessionId, sessionId)),
            dbClient.select().from(assessmentIntegritySummary).where(eq(assessmentIntegritySummary.sessionId, sessionId)).limit(1),
            dbClient.select({ roomConfig: interviewRooms.roomConfig })
                .from(roomCandidates)
                .innerJoin(interviewRooms, eq(roomCandidates.roomId, interviewRooms.id))
                .where(eq(roomCandidates.sessionId, sessionId))
                .limit(1),
            dbClient.select().from(organizations).where(eq(organizations.id, organizationId)).limit(1),
            dbClient.select({
                recruiterAgentDecision: agentConsensusLogs.recruiterAgentDecision,
                behavioralAgentNotes: agentConsensusLogs.behavioralAgentNotes,
            }).from(agentConsensusLogs).where(eq(agentConsensusLogs.sessionId, sessionId)),
            dbClient.select({ compressedState: candidateMemoryStates.compressedState })
                .from(candidateMemoryStates)
                .where(and(eq(candidateMemoryStates.sessionId, sessionId), gt(candidateMemoryStates.iteration, 0)))
                .orderBy(desc(candidateMemoryStates.iteration))
                .limit(1),
            // Sent by the interview page as soon as monitoring starts.
            dbClient.select({ id: replayEvents.id }).from(replayEvents)
                .where(and(eq(replayEvents.sessionId, sessionId), eq(replayEvents.eventType, "entered_fullscreen")))
                .limit(1),
        ]);
        if (sessionRes.length === 0) return NextResponse.json({ error: "Session not found" }, { status: 404 });

        // Finalizing is one-shot. Re-running it (a reload of a finished
        // interview, a double submit) inserted a second hiring decision,
        // overwrote the score and re-sent both emails.
        if (sessionRes[0].status === "completed") {
            return NextResponse.json({ success: true, alreadyCompleted: true });
        }
        // Answers an agent failed to score are stored with zero fallback scores
        // and a degraded flag. They are not evidence about the candidate, so
        // they are left out of every average below.
        const evaluations = allEvaluations.filter(e => !(e.evidence as any)?.degraded);
        const coding = allCoding.filter(c => !(c.aiReview as any)?.degraded);
        const unscoredAnswers = (allEvaluations.length - evaluations.length) + (allCoding.length - coding.length);
        const candidate: any = candidateRes[0] || {};
        const resume: any = resumeRes[0] || {};
        const roomConfig: any = roomRes.length > 0 ? roomRes[0].roomConfig : null;

        // An interview with no answers and no coding submissions carries NO signal.
        // The old component defaults (70/70/70/85/70) put an empty session squarely
        // in the "Hire" band, so an abandoned interview looked like a pass.
        const hasEvidence = evaluations.length > 0 || coding.length > 0;

        // 3. Compute mathematical metrics
        // "Monitored with no violations" is a clean 100. "Never monitored" is not
        // a score at all: it stays null, is left out of the total, and is shown
        // to the hiring team as not checked.
        const wasMonitored = integritySummaryRes.length > 0 || telemetry.length > 0 || monitorRows.length > 0;
        const integrityScore: number | null = integritySummaryRes.length > 0
            ? integritySummaryRes[0].integrityScore
            : wasMonitored ? 100 : null;

        const techScores = evaluations.map(e => e.technicalScore);
        const avgTechScore = techScores.length > 0 ? (techScores.reduce((a, b) => a + b, 0) / techScores.length) * 10 : 0;

        const codingScores = coding.map(c => c.overallScore || 0);
        const avgCodingScore = codingScores.length > 0 ? (codingScores.reduce((a, b) => a + b, 0) / codingScores.length) : 0;

        const commScores = evaluations.map(e => e.communicationScore);
        const avgCommScore = commScores.length > 0 ? (commScores.reduce((a, b) => a + b, 0) / commScores.length) * 10 : 0;

        const focusScores = telemetry.map(t => t.focusScore);
        const avgFocusScore = focusScores.length > 0 ? (focusScores.reduce((a, b) => a + b, 0) / focusScores.length) : 0;

        // authenticityScore is already persisted on a 0-100 scale — multiplying by
        // 10 again meant anything >= 10 clamped to a perfect 100 on this component.
        const authenticityScores = evaluations.map(e => e.authenticityScore);
        const avgAuthenticityScore = authenticityScores.length > 0 ? (authenticityScores.reduce((a, b) => a + b, 0) / authenticityScores.length) : 0;

        // Ensure each score component is normalized out of 100 before weighting.
        // Technical/Communication are persisted 0-10, so * 10 normalizes them.
        // Integrity, Focus and Authenticity are already stored 0-100.
        const clamp100 = (n: number) => Math.min(100, Math.max(0, n));

        // Only components that actually have evidence may contribute. A missing
        // component previously substituted a fabricated middle value (coding 70 at
        // 30% weight, focus 85 at 5%), which handed ~21 free points to any
        // interview that had no coding round at all. Instead, drop absent
        // components and redistribute their weight across the ones that are real,
        // so the score always means "out of what we actually measured".
        const components = [
            { value: clamp100(avgTechScore),         weight: 0.40, present: evaluations.length > 0 },
            { value: clamp100(avgCodingScore),       weight: 0.30, present: coding.length > 0 },
            { value: clamp100(avgCommScore),         weight: 0.10, present: evaluations.length > 0 },
            { value: clamp100(integrityScore ?? 0),  weight: 0.10, present: integrityScore !== null },
            { value: clamp100(avgFocusScore),        weight: 0.05, present: telemetry.length > 0 },
            { value: clamp100(avgAuthenticityScore), weight: 0.05, present: evaluations.length > 0 },
        ];

        const presentComponents = components.filter(c => c.present);
        const totalWeight = presentComponents.reduce((sum, c) => sum + c.weight, 0);

        const computedOverallScore = totalWeight > 0
            ? clamp100(Math.round(
                presentComponents.reduce((sum, c) => sum + c.value * c.weight, 0) / totalWeight
              ))
            : 0;

        // No evidence => no score. Never let integrity/focus defaults alone carry
        // an empty interview into a passing band.
        const finalOverallScore = hasEvidence ? computedOverallScore : 0;

        // Load calibration profile
        let calibrationProfile = "FAANG";
        if (orgRes.length > 0 && orgRes[0].aiConfiguration) {
            const config = orgRes[0].aiConfiguration as any;
            if (config.calibrationProfile) calibrationProfile = config.calibrationProfile;
        }

        // 4. Generate AI explainable report and self-evaluation audit scores
        const actualQAs = evaluations.map(e => ({
            question: e.question,
            answer: e.answer,
            score: e.technicalScore
        }));

        const contextData = {
            candidate: {
                name: candidate.fullName,
                resumeSkills: resume.skills,
            },
            interview_evidence: {
                total_configured_questions: roomConfig?.questionCount || 10,
                total_answered_questions: evaluations.length,
                submitted_answers: actualQAs
            },
            scores: {
                overall: finalOverallScore,
                technical: avgTechScore,
                coding: avgCodingScore,
                communication: avgCommScore,
                integrity: integrityScore ?? "not checked (monitoring did not run)",
                focus: telemetry.length > 0 ? avgFocusScore : "not checked (no camera data)",
                professionalism: avgAuthenticityScore
            },
            calibrationProfile,
            // The panel's per-answer verdicts. The Recruiter agent's votes and
            // the Memory agent's profile were computed during the interview but
            // never reached the final decision; the consensus engine now sees
            // all five agents.
            agent_panel: {
                recruiter_agent_votes: tallyVotes(consensusLogs.map(l => l.recruiterAgentDecision)),
                behavioral_agent_notes: consensusLogs.map(l => l.behavioralAgentNotes).filter(Boolean).slice(-5),
                memory_agent_profile: memoryProfile(memoryRows[0]?.compressedState),
                integrity_agent: {
                    integrity_score: integrityScore ?? "not checked",
                    high_risk_telemetry_frames: telemetry.filter(t => t.cheatingRisk === "High" || t.readingSuspicion).length,
                    telemetry_frames: telemetry.length,
                },
            },
        };

        const prompt = `
You are the Unified Hiring Decision Engine for InterviewAI.
Analyze the following aggregated candidate results and dynamic QAs:
${JSON.stringify(contextData, null, 2)}

CRITICAL REQUIREMENT:
The candidate may have abandoned or completed only part of the interview. Do NOT evaluate, estimate, or hallucinate strengths, weaknesses, or recommendations for parts of the interview that the candidate did not perform. Base your summary, strengths, weaknesses, and decisions STRICTLY on the submitted_answers evidence list. If only one answer was submitted, evaluate only that single answer.
Weigh agent_panel as corroborating evidence: the recruiter agent's per-answer votes, the memory agent's verified and weak domains and contradictions, and the integrity agent's signals. Mention in the executive summary where the agents agree or disagree with the weighted scores.

Anything marked "not checked" was not measured. Do not treat it as good or bad; say it was not checked.

Return strictly valid JSON matching this structure:
{
  "decision": "Strong Hire" | "Hire" | "Borderline" | "No Hire" | "Strong No Hire",
  "why_passed": "string explaining how they met requirements based only on evidence",
  "why_failed": "string explaining their shortcomings based only on evidence",
  "major_strengths": ["string"],
  "major_weaknesses": ["string"],
  "risk_factors": ["string"],
  "growth_potential": "string",
  "executive_summary": "detailed recruiter summary outlining evidence from the session",
  "self_evaluation": {
    "question_quality": number (0-100),
    "difficulty_progression": number (0-100),
    "coverage": number (0-100),
    "bias_risk": number (0-100)
  }
}
`;

        let structuredResult: DecisionPayload;
        // `decisionLabel` is what actually gets persisted. It diverges from
        // structuredResult.decision only on the degraded paths below.
        let decisionLabel: string;

        if (!hasEvidence) {
            // Answers that exist but could not be scored (the AI was unavailable)
            // are not the same as no answers, and the reviewer must be told so.
            const reason = unscoredAnswers > 0
                ? `The candidate answered ${unscoredAnswers} question${unscoredAnswers === 1 ? "" : "s"}, but none could be scored because the AI evaluation was unavailable. Read the answers below and decide manually.`
                : "Insufficient evidence: the candidate submitted no answers and no coding attempts. Manual review required.";
            structuredResult = fallbackDecision(reason);
            decisionLabel = "Needs Review";
        } else {
            let parsed: DecisionPayload | null = null;
            try {
                const aiResponse = await groq.chat.completions.create({
                    model: "gpt-oss-120b",
                    messages: [{ role: "system", content: prompt }],
                    response_format: { type: "json_object" },
                    temperature: 0.1,
                });
                const rawJson = aiResponse.choices[0]?.message?.content || "{}";
                parsed = DecisionSchema.parse(JSON.parse(rawJson));
            } catch (aiErr) {
                // A malformed model response at the end of an interview must never
                // block the decision row or leave the session un-completed.
                console.error("Decision Engine: unusable model response, falling back to deterministic score:", aiErr);
                parsed = null;
            }

            if (parsed) {
                structuredResult = parsed;
                decisionLabel = parsed.decision;
                // The model writes the narrative, but its label must agree with
                // the measured score. Bands: <35 Strong No Hire, <50 No Hire,
                // <65 Borderline, <80 Hire, otherwise Strong Hire. More than
                // one band apart means the explanation and the numbers disagree,
                // so a human decides.
                const bands = ["Strong No Hire", "No Hire", "Borderline", "Hire", "Strong Hire"];
                const scoreBand = finalOverallScore < 35 ? 0 : finalOverallScore < 50 ? 1 : finalOverallScore < 65 ? 2 : finalOverallScore < 80 ? 3 : 4;
                const labelBand = bands.indexOf(parsed.decision);
                if (labelBand >= 0 && Math.abs(labelBand - scoreBand) > 1) {
                    console.warn(`Decision Engine: label "${parsed.decision}" contradicts score ${finalOverallScore}; marking Needs Review.`);
                    decisionLabel = "Needs Review";
                }
                // Too many unscored answers: the score rests on too little.
                if (unscoredAnswers > 0 && unscoredAnswers >= (evaluations.length + coding.length)) {
                    decisionLabel = "Needs Review";
                }
            } else {
                structuredResult = fallbackDecision(
                    "Automated decision unavailable: the evaluation model returned an unusable response. The deterministic weighted score was preserved for manual review."
                );
                decisionLabel = "Needs Review";
            }
        }

        const selfEval = structuredResult.self_evaluation || {
            question_quality: 0,
            difficulty_progression: 0,
            coverage: 0,
            bias_risk: 0
        };

        // 5. Save Decision & mark the session completed atomically. These were two
        // independent statements, so a failure between them left a session that the
        // UI reported as completed with no decision row (or vice versa).
        const finalized = await dbClient.transaction(async (tx) => {
            // Two tabs finishing together: only the first one writes.
            const [current] = await tx.select({ status: interviewSessions.status }).from(interviewSessions)
                .where(eq(interviewSessions.id, sessionId)).for("update");
            if (current?.status === "completed") return false;

            await tx.insert(hiringDecisions).values({
                sessionId,
                candidateId,
                organizationId,
                decision: decisionLabel,
                confidenceScore: finalOverallScore, // Map overall calculated score as confidence
                whyPassed: structuredResult.why_passed,
                whyFailed: structuredResult.why_failed,
                majorStrengths: structuredResult.major_strengths,
                majorWeaknesses: structuredResult.major_weaknesses,
                riskFactors: structuredResult.risk_factors,
                growthPotential: structuredResult.growth_potential,
                skillsBreakdown: {
                    technical: avgTechScore,
                    coding: avgCodingScore,
                    communication: avgCommScore,
                    integrity: integrityScore,
                    focus: telemetry.length > 0 ? avgFocusScore : null,
                    professionalism: avgAuthenticityScore,
                    overall: finalOverallScore
                },
                executiveSummary: structuredResult.executive_summary,
                calibrationProfile,
                interviewQualityScore: selfEval,
                evidenceChain: contextData
            });

            await tx.update(interviewSessions)
                .set({ 
                    status: 'completed',
                    completedAt: new Date(),
                    overallScore: finalOverallScore,
                    hiringDecision: decisionLabel
                })
                .where(eq(interviewSessions.id, sessionId));

            // The room's candidate row drives the room page (status, score,
            // completion rate, compare panel) and the live monitor. It was
            // never updated, so finished candidates stayed "Interview started".
            await tx.update(roomCandidates)
                .set({
                    status: 'completed',
                    pipelineStatus: 'technical_review',
                    overallScore: finalOverallScore,
                    completedAt: new Date(),
                })
                .where(eq(roomCandidates.sessionId, sessionId));
            return true;
        });
        if (!finalized) return NextResponse.json({ success: true, alreadyCompleted: true });

        // 6. Send emails after the response: the candidate's browser waits on
        // this route before showing the finished screen, and email delivery
        // does not need to hold it up. Runs only once the decision is committed.
        after(async () => {
            try {
                const org = orgRes[0] || { name: "AI Interview Prep" };

                // The room's creator (or the org owner / an admin as fallback);
                // no placeholder address, which would only bounce.
                const recipient = await resolveReportRecipient(organizationId, sessionId);

                if (candidate.email) {
                    await sendCandidateCompletionEmail(
                        candidate.email,
                        candidate.fullName || "Candidate",
                        org.name,
                        organizationId,
                        candidateId
                    );
                }

                const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://interviewai.qzz.io";
                if (!recipient) {
                    console.warn("[Email] No recruiter to notify for session", sessionId, "- report email skipped");
                    return;
                }
                await sendEvaluationReportEmail(
                    recipient.email,
                    candidate.fullName || "Candidate",
                    org.name,
                    `${baseUrl}/enterprise/candidates/${candidateId}`,
                    organizationId,
                    candidateId
                );
            } catch (emailErr) {
                console.error("[Email Error] Failed to send completion emails:", emailErr);
            }
        });

        // Candidates finalize their own interview through this route, but must
        // not receive the hiring decision, scores or recruiter notes.
        if (auth.access.via === "candidate") {
            return NextResponse.json({ success: true });
        }
        return NextResponse.json({
            success: true,
            decision: { ...structuredResult, decision: decisionLabel }
        });

    } catch (error) {
        console.error("Unified Decision Engine Error:", error);
        return NextResponse.json({ error: "Failed to process decision" }, { status: 500 });
    }
}
