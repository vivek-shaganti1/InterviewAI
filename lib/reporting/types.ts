import { z } from "zod";

export const RecruiterReportSchema = z.object({
  executive_summary: z.string().default(""),
  technical_capability: z.string().default(""),
  communication_quality: z.string().default(""),
  leadership_indicators: z.string().default(""),
  risk_assessment: z.string().default(""),
  candidate_strengths: z.array(z.string()).default([]),
  weakness_areas: z.array(z.string()).default([]),
  // Null when the model gave no value; never filled in.
  hiring_confidence: z.number().min(0).max(100).nullable().default(null),
  role_fit: z.string().default("Unknown"),
  // "Unavailable" is NOT a recommendation: it means the report could not be
  // produced. It must never be read as a hiring signal in either direction.
  recommendation: z.enum(["Strong Hire", "Hire", "Borderline", "Weak Hire", "Reject", "Unavailable"]).default("Unavailable"),

  // --- Degradation markers -------------------------------------------------
  // Distinguishes a real recruiter report from a placeholder emitted because
  // the AI call failed. A degraded report has no confidence score, no
  // recommendation and no invented skills.
  degraded: z.boolean().default(false),
  status: z.enum(["complete", "unavailable"]).default("complete"),
  degraded_reason: z.string().nullable().default(null),
});

export type RecruiterReport = z.infer<typeof RecruiterReportSchema>;
