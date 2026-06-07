import { z } from "zod";

export const TechnicalAgentSchema = z.object({
  technical_score: z.number().min(0).max(10).default(5),
  architecture_score: z.number().min(0).max(10).default(5),
  reasoning_score: z.number().min(0).max(10).default(5),
  feedback: z.string().default(""),
  technical_strengths: z.array(z.string()).default([]),
  technical_weaknesses: z.array(z.string()).default([])
});

export const BehavioralAgentSchema = z.object({
  communication_score: z.number().min(0).max(10).default(5),
  leadership_score: z.number().min(0).max(10).default(5),
  ownership_score: z.number().min(0).max(10).default(5),
  feedback: z.string().default(""),
  behavioral_strengths: z.array(z.string()).default([]),
  behavioral_weaknesses: z.array(z.string()).default([])
});

export const AuthenticityAgentSchema = z.object({
  authenticity_score: z.number().min(0).max(100).default(100),
  confidence_score: z.number().min(0).max(10).default(5),
  hallucination_detected: z.boolean().default(false),
  contradiction_detected: z.boolean().default(false),
  buzzword_abuse: z.boolean().default(false),
  fake_seniority_detected: z.boolean().default(false),
  suspicious_claims: z.array(z.string()).default([]),
  verification_question: z.string().nullable().optional()
});

export const RecruiterAgentSchema = z.object({
  hiring_confidence: z.number().min(0).max(100).default(50),
  role_fit_score: z.number().min(0).max(10).default(5),
  growth_potential: z.number().min(0).max(10).default(5),
  recruiter_recommendation: z.enum(["Strong Hire", "Hire", "Borderline", "Weak Hire", "Reject"]).default("Borderline"),
  business_alignment: z.string().default("")
});

export const TelemetryAgentSchema = z.object({
  focus_score: z.number().min(0).max(100).default(100),
  cheating_risk: z.enum(["Low", "Medium", "High"]).default("Low"),
  stress_level: z.enum(["Low", "Medium", "High"]).default("Low"),
  confidence_trend: z.enum(["Rising", "Stable", "Falling"]).default("Stable"),
  behavioral_anomalies: z.array(z.string()).default([])
});

export type TechnicalAgentResponse = z.infer<typeof TechnicalAgentSchema>;
export type BehavioralAgentResponse = z.infer<typeof BehavioralAgentSchema>;
export type AuthenticityAgentResponse = z.infer<typeof AuthenticityAgentSchema>;
export type RecruiterAgentResponse = z.infer<typeof RecruiterAgentSchema>;
export type TelemetryAgentResponse = z.infer<typeof TelemetryAgentSchema>;
