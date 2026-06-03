import type { TechnicalAgentResponse, BehavioralAgentResponse, AuthenticityAgentResponse, RecruiterAgentResponse, TelemetryAgentResponse } from "./types";
import { EvaluationResultSchema, EvaluationResult } from "@/lib/evaluation/validation";

export function resolveAgentConsensus(
    tech: TechnicalAgentResponse,
    behav: BehavioralAgentResponse,
    auth: AuthenticityAgentResponse,
    recruiter: RecruiterAgentResponse,
    telemetry: TelemetryAgentResponse
): EvaluationResult {
    // If authenticity agent detects severe lies, it overrides the technical score's rating.
    const isLying = auth.hallucination_detected || auth.fake_seniority_detected || auth.buzzword_abuse;
    const final_rating = isLying 
        ? "Weak" 
        : tech.technical_score >= 8 && behav.communication_score >= 7 
            ? "Strong" 
            : tech.technical_score >= 5 ? "Average" : "Weak";

    // We format the multi-agent consensus back into the unified EvaluationResult schema 
    // expected by the UI and the Memory Engine.
    return EvaluationResultSchema.parse({
        technical_score: tech.technical_score,
        communication_score: behav.communication_score,
        architecture_score: tech.architecture_score,
        confidence_score: auth.confidence_score,
        authenticity_score: auth.authenticity_score,
        leadership_score: behav.leadership_score,
        reasoning_score: tech.reasoning_score,
        final_rating,
        semantic_analysis: {
            reasoning_quality: tech.feedback + " " + behav.feedback,
            conceptual_understanding: tech.technical_score >= 7 ? "Deep" : "Surface Level",
            structured_thinking: tech.reasoning_score >= 7 ? "High" : "Low",
            hallucination_detected: auth.hallucination_detected,
            contradiction_detected: auth.contradiction_detected,
            buzzword_abuse: auth.buzzword_abuse,
            fake_seniority_detected: auth.fake_seniority_detected
        },
        strengths: [...tech.technical_strengths, ...behav.behavioral_strengths],
        weaknesses: [...tech.technical_weaknesses, ...behav.behavioral_weaknesses],
        suspicious_claims: auth.suspicious_claims,
        improvement_suggestions: [],
        confidence_analysis: `Authenticity agent scored ${auth.authenticity_score}/100.`,
        verification_question: auth.verification_question
    });
}
