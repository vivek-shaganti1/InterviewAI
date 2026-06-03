import { z } from "zod";

export const RecruiterReportSchema = z.object({
  executive_summary: z.string().default(""),
  technical_capability: z.string().default(""),
  communication_quality: z.string().default(""),
  leadership_indicators: z.string().default(""),
  risk_assessment: z.string().default(""),
  candidate_strengths: z.array(z.string()).default([]),
  weakness_areas: z.array(z.string()).default([]),
  hiring_confidence: z.number().min(0).max(100).default(50),
  role_fit: z.string().default("Unknown"),
  recommendation: z.enum(["Strong Hire", "Hire", "Borderline", "Weak Hire", "Reject"]).default("Borderline"),
});

export type RecruiterReport = z.infer<typeof RecruiterReportSchema>;
