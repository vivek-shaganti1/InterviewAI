import { z } from "zod";

export const EvaluationResultSchema = z.object({
  technical_score: z.number().min(0).max(10).default(5),
  communication_score: z.number().min(0).max(10).default(5),
  architecture_score: z.number().min(0).max(10).default(5),
  confidence_score: z.number().min(0).max(10).default(5),
  authenticity_score: z.number().min(0).max(100).default(100),
  leadership_score: z.number().min(0).max(10).default(5),
  reasoning_score: z.number().min(0).max(10).default(5),
  final_rating: z.enum(["Strong", "Average", "Weak"]).default("Average"),
  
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
});

export type EvaluationResult = z.infer<typeof EvaluationResultSchema>;
