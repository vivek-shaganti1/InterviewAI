import { z } from "zod";

// `null` always means "not measured / not recorded". Producers must not replace
// it with a default; the renderer prints it as "Not measured".
const score = z.number().nullable();
const text = z.string().nullable();

const ChartSeriesSchema = z.object({
  axis: z.enum(["minutes", "question"]),
  points: z.array(z.object({ x: z.number(), y: z.number(), gapBefore: z.boolean().optional() })),
});

export const ReportDataSchema = z.object({
  reportId: z.string(),
  generatedOn: z.string(),
  /** Out of 100. Null when no answer or submission could be scored. */
  overallScore: score,
  overallLabel: z.string(),
  executiveSummary: text,
  candidate: z.object({
    name: z.string(),
    role: text,
    email: text,
    resumeExcerpt: text,
  }),
  interview: z.object({
    date: text,
    durationMins: score,
    questionsAnswered: z.number(),
    unscoredAnswers: z.number(),
    codingSubmissions: z.number(),
    /** Scored answers with a technical score of 70 or more out of 100. */
    strongAnswers: score,
  }),
  evaluation: z.object({
    coding: score,
    technical: score,
    systemDesign: score,
    communication: score,
    authenticity: score,
  }),
  proctoring: z.object({
    averageFocus: score,
    goodEyeContact: score,
    integrityScore: score,
    risk: z.enum(["LOW RISK", "MEDIUM RISK", "HIGH RISK"]).nullable(),
    explanation: z.string(),
    tabSwitches: score,
    fullscreenExits: score,
    copyPasteAttempts: score,
    attentionEvents: z.array(z.object({ label: z.string(), time: z.string() })),
  }),
  recommendation: z.object({
    decision: z.enum(["Strongly Recommended", "Recommended", "Neutral", "Reject", "Needs Review", "Not decided"]),
    whyPassed: text,
    whyFailed: text,
    strengths: z.array(z.string()),
    improvements: z.array(z.string()),
  }),
  agents: z.object({
    technical: text,
    behavioral: text,
    authenticity: text,
    recruiter: text,
  }),
  scoreOverTime: ChartSeriesSchema,
  focusOverTime: ChartSeriesSchema,
});

export type ReportData = z.infer<typeof ReportDataSchema>;
