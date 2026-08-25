import { z } from "zod";

export const EvaluationResultSchema = z.object({
  technical_score: z.number().min(0).max(10).default(5),
  communication_score: z.number().min(0).max(10).default(5),
  architecture_score: z.number().min(0).max(10).default(5),
  confidence_score: z.number().min(0).max(10).default(5),
  authenticity_score: z.number().min(0).max(100).default(100),
  leadership_score: z.number().min(0).max(10).default(5),
  reasoning_score: z.number().min(0).max(10).default(5),
  // "Unavailable" is NOT a rating: it means the assessment could not be produced.
  // It must never be treated as a hiring signal in either direction.
  final_rating: z.enum(["Strong", "Average", "Weak", "Unavailable"]).default("Average"),

  semantic_analysis: z.object({
    reasoning_quality: z.string().default(""),
    conceptual_understanding: z.string().default(""),
    structured_thinking: z.string().default(""),
    hallucination_detected: z.boolean().default(false),
    contradiction_detected: z.boolean().default(false),
    buzzword_abuse: z.boolean().default(false),
    fake_seniority_detected: z.boolean().default(false),
  }),

  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  suspicious_claims: z.array(z.string()).default([]),
  improvement_suggestions: z.array(z.string()).default([]),
  confidence_analysis: z.string().default(""),
  
  verification_question: z.string().nullable().optional(), // Generated if authenticity is low or claims are suspicious

  // --- Degradation markers -------------------------------------------------
  // `degraded` / `status` distinguish a REAL assessment from one the pipeline
  // could not produce (LLM timeout, rate limit, malformed JSON, refusal).
  // A degraded result carries NO scores, NO rating and NO evidence: every
  // numeric field is zeroed and every narrative field explicitly says so.
  // Callers, the DB and the UI must not surface a degraded record as an
  // assessment of the candidate.
  degraded: z.boolean().default(false),
  status: z.enum(["complete", "unavailable"]).default("complete"),
  degraded_reason: z.string().nullable().default(null),
});

export type EvaluationResult = z.infer<typeof EvaluationResultSchema>;
