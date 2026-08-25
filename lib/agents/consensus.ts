import type { TechnicalAgentResponse, BehavioralAgentResponse, AuthenticityAgentResponse, RecruiterAgentResponse, TelemetryAgentResponse } from "./types";
import { EvaluationResultSchema, EvaluationResult } from "@/lib/evaluation/validation";

/**
 * Weighted integrity penalty, in points off a 0-10 composite.
 *
 * A single boolean used to collapse an otherwise 10/10 candidate straight to
 * "Weak" — `buzzword_abuse: true` alone was enough. The signals differ wildly
 * in severity, so they are now weighted and applied proportionately, with an
 * explicit hard gate reserved for genuinely disqualifying evidence.
 */
const INTEGRITY_WEIGHTS = {
    hallucination_detected: 3.0,   // inventing APIs/technologies
    fake_seniority_detected: 2.5,  // material misrepresentation of experience
    contradiction_detected: 1.5,   // may be nerves or imprecision
    buzzword_abuse: 1.0            // weakest signal; shallow, not dishonest
} as const;

function clamp(value: number, min: number, max: number): number {
    if (!Number.isFinite(value)) return min;
    return Math.min(max, Math.max(min, value));
}

export function resolveAgentConsensus(
    tech: TechnicalAgentResponse,
    behav: BehavioralAgentResponse,
    auth: AuthenticityAgentResponse,
    recruiter: RecruiterAgentResponse,
    telemetry: TelemetryAgentResponse
): EvaluationResult {
    // Any panel member failing means we have no complete assessment. The result
    // is flagged rather than silently averaged over missing evidence.
    const degraded = Boolean(tech?.degraded || behav?.degraded || auth?.degraded || recruiter?.degraded);

    const technicalScore = clamp(Number(tech?.technical_score ?? 0), 0, 10);
    const communicationScore = clamp(Number(behav?.communication_score ?? 0), 0, 10);
    const reasoningScore = clamp(Number(tech?.reasoning_score ?? 0), 0, 10);
    const authenticityScore = clamp(Number(auth?.authenticity_score ?? 0), 0, 100);

    // The recruiter agent costs a full extra LLM call, so its output is now
    // actually consumed: role fit contributes to the composite and its
    // recommendation is recorded in the narrative.
    const roleFitScore = clamp(Number(recruiter?.role_fit_score ?? 0), 0, 10);
    const recruiterRecommendation = recruiter?.recruiter_recommendation ?? "Unavailable";

    const integrityPenalty =
        (auth?.hallucination_detected ? INTEGRITY_WEIGHTS.hallucination_detected : 0) +
        (auth?.fake_seniority_detected ? INTEGRITY_WEIGHTS.fake_seniority_detected : 0) +
        (auth?.contradiction_detected ? INTEGRITY_WEIGHTS.contradiction_detected : 0) +
        (auth?.buzzword_abuse ? INTEGRITY_WEIGHTS.buzzword_abuse : 0);

    const composite =
        (technicalScore * 0.45) +
        (communicationScore * 0.25) +
        (reasoningScore * 0.15) +
        (roleFitScore * 0.15);

    const adjusted = clamp(composite - integrityPenalty, 0, 10);

    // Hard gate: only strong, corroborated dishonesty forces "Weak" outright.
    const disqualifyingIntegrity =
        (auth?.hallucination_detected && auth?.fake_seniority_detected) ||
        (integrityPenalty >= 4) ||
        (!auth?.degraded && authenticityScore < 40);

    let final_rating: EvaluationResult["final_rating"];
    if (degraded) {
        final_rating = "Unavailable";
    } else if (disqualifyingIntegrity) {
        final_rating = "Weak";
    } else if (adjusted >= 7.5 && authenticityScore >= 70) {
        final_rating = "Strong";
    } else if (adjusted >= 5) {
        final_rating = "Average";
    } else {
        final_rating = "Weak";
    }

    const telemetryNote = telemetry?.cheating_risk && telemetry.cheating_risk !== "Low"
        ? ` Telemetry cheating risk: ${telemetry.cheating_risk}.`
        : "";

    // We format the multi-agent consensus back into the unified EvaluationResult schema
    // expected by the UI and the Memory Engine.
    return EvaluationResultSchema.parse({
        technical_score: technicalScore,
        communication_score: communicationScore,
        architecture_score: clamp(Number(tech?.architecture_score ?? 0), 0, 10),
        confidence_score: clamp(Number(auth?.confidence_score ?? 0), 0, 10),
        authenticity_score: authenticityScore,
        leadership_score: clamp(Number(behav?.leadership_score ?? 0), 0, 10),
        reasoning_score: reasoningScore,
        final_rating,
        semantic_analysis: {
            reasoning_quality: `${tech?.feedback ?? ""} ${behav?.feedback ?? ""}`.trim(),
            conceptual_understanding: degraded ? "Not assessed" : technicalScore >= 7 ? "Deep" : "Surface Level",
            structured_thinking: degraded ? "Not assessed" : reasoningScore >= 7 ? "High" : "Low",
            hallucination_detected: Boolean(auth?.hallucination_detected),
            contradiction_detected: Boolean(auth?.contradiction_detected),
            buzzword_abuse: Boolean(auth?.buzzword_abuse),
            fake_seniority_detected: Boolean(auth?.fake_seniority_detected)
        },
        strengths: [...(tech?.technical_strengths ?? []), ...(behav?.behavioral_strengths ?? [])],
        weaknesses: [...(tech?.technical_weaknesses ?? []), ...(behav?.behavioral_weaknesses ?? [])],
        suspicious_claims: auth?.suspicious_claims ?? [],
        improvement_suggestions: [],
        confidence_analysis: degraded
            ? "One or more panel agents failed; this record is not a complete assessment."
            : `Authenticity ${authenticityScore}/100, integrity penalty ${integrityPenalty.toFixed(1)} pts, composite ${adjusted.toFixed(1)}/10. Recruiter agent: ${recruiterRecommendation}.${telemetryNote}`,
        verification_question: auth?.verification_question,
        degraded,
        status: degraded ? "unavailable" : "complete",
        degraded_reason: degraded
            ? "At least one evaluation agent (technical, behavioral, authenticity or recruiter) did not complete."
            : null
    });
}
