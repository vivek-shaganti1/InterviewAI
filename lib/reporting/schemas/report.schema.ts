import { z } from "zod";

export const ReportCandidateSchema = z.object({
  name: z.string(),
  role: z.string(),
  email: z.string(),
  phone: z.string(),
  location: z.string(),
  globalRank: z.number(),
  percentile: z.number(),
  summary: z.string(),
});

export const ReportInterviewSchema = z.object({
  id: z.string(),
  type: z.string(),
  mode: z.string(),
  date: z.string(),
  durationMins: z.number(),
  totalQuestions: z.number(),
  codingQuestions: z.number(),
  systemDesignQuestions: z.number(),
  behavioralQuestions: z.number(),
  correctSolutions: z.number(),
  completionRate: z.number(),
});

export const ReportEvaluationSchema = z.object({
  codingProficiency: z.number(),
  problemSolving: z.number(),
  systemDesign: z.number(),
  communication: z.number(),
  confidenceStability: z.number(),
  authenticityScore: z.number(),
});

export const ReportTelemetrySchema = z.object({
  attentionStability: z.number(),
  eyeContact: z.number(),
  speechClarity: z.number(),
  typingConsistency: z.number(),
  environmentalStability: z.number(),
  overallIntegrity: z.number(),
  suspiciousVerdict: z.enum(["LOW RISK", "MEDIUM RISK", "HIGH RISK", "REJECT"]),
  suspiciousExplanation: z.string(),
  flags: z.object({
    tabSwitching: z.boolean(),
    copyPaste: z.boolean(),
    voiceManipulation: z.boolean(),
    multipleFaces: z.boolean(),
    aiToolUsage: z.boolean(),
  }),
});

export const ReportRecommendationSchema = z.object({
  decision: z.enum(["Strongly Recommended", "Recommended", "Neutral", "High Risk", "Reject"]),
  explanation: z.string(),
  fitForRole: z.string(),
  hiringPriority: z.number(), // 1 to 5 stars
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
});

export const ReportAgentConsensusSchema = z.object({
  techVerdict: z.string().optional(),
  techConf: z.number().optional(),
  behavioralVerdict: z.string().optional(),
  behavioralConf: z.number().optional(),
  authVerdict: z.string().optional(),
  authConf: z.number().optional(),
  telemetryVerdict: z.string().optional(),
  telemetryConf: z.number().optional(),
  recruiterVerdict: z.string().optional(),
  recruiterConf: z.number().optional(),
});

export const ReportDataSchema = z.object({
  reportId: z.string(),
  generatedOn: z.string(),
  overallScore: z.number(),
  overallLabel: z.string(),
  overallExplanation: z.string(),
  candidate: ReportCandidateSchema,
  interview: ReportInterviewSchema,
  evaluation: ReportEvaluationSchema,
  telemetry: ReportTelemetrySchema,
  recommendation: ReportRecommendationSchema,
  agents: ReportAgentConsensusSchema.optional(),
  // Graphs data
  scoreOverTime: z.array(z.number()),
  confidenceTrend: z.array(z.number()),
  questionTypePerformance: z.object({
    coding: z.number(),
    dsa: z.number(),
    systemDesign: z.number(),
    behavioral: z.number(),
  }),
});

export type ReportData = z.infer<typeof ReportDataSchema>;
