import type { ReportData } from "./schemas/report.schema";
import {
  answerAverages, attentionEvents, average, codingAverage, focusSeries, goodEyeContactShare,
  integrityScoreOf, isUnscoredAnswer, isUnscoredReview, scoreSeries,
  type CodingReviewRow, type EvaluationRow, type ProctoringEventRow, type TelemetryRow,
} from "./metrics";

export interface ReportInputs {
  session: {
    id: string;
    roleAppliedFor?: string | null;
    startedAt?: Date | null;
    completedAt?: Date | null;
    overallScore?: number | null;
  };
  candidate: { fullName: string; email?: string | null };
  resumeText?: string | null;
  evaluations: Array<EvaluationRow & { id?: string }>;
  codingReviews: CodingReviewRow[];
  telemetry: TelemetryRow[];
  events: ProctoringEventRow[];
  integrity?: {
    integrityScore: number;
    riskLevel: string;
    tabSwitches: number;
    fullscreenExits: number;
    copyAttempts: number;
    pasteAttempts: number;
  } | null;
  decision?: {
    decision: string;
    confidenceScore?: number | null;
    executiveSummary?: string | null;
    whyPassed?: string | null;
    whyFailed?: string | null;
    majorStrengths?: unknown;
    majorWeaknesses?: unknown;
  } | null;
  consensus: Array<{
    evaluationReportId?: string | null;
    techAgentNotes?: string | null;
    behavioralAgentNotes?: string | null;
    authAgentNotes?: string | null;
    recruiterAgentDecision?: string | null;
    createdAt?: Date | null;
  }>;
}

type Decision = ReportData["recommendation"]["decision"];

/** Negative labels are checked first: "No Hire" also contains "Hire". */
export function mapDecision(label: string | null | undefined): Decision {
  const d = (label ?? "").toLowerCase();
  if (!d) return "Not decided";
  if (d.includes("no hire") || d.includes("reject")) return "Reject";
  if (d.includes("strong hire")) return "Strongly Recommended";
  if (d.includes("borderline") || d.includes("neutral") || d.includes("weak")) return "Neutral";
  if (d.includes("hire")) return "Recommended";
  return "Needs Review";
}

const DECISION_LABEL: Record<Decision, string> = {
  "Strongly Recommended": "EXCELLENT",
  Recommended: "GOOD",
  Neutral: "BORDERLINE",
  Reject: "BELOW THE BAR",
  "Needs Review": "NEEDS REVIEW",
  "Not decided": "NOT DECIDED",
};

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && v.trim() !== "") : [];

const clean = (value: string | null | undefined): string | null => value?.trim() || null;

function tally(votes: Array<string | null | undefined>): string | null {
  const counts = new Map<string, number>();
  for (const v of votes) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  if (counts.size === 0) return null;
  return `Votes per answer: ${[...counts].map(([v, n]) => `${v} (${n})`).join(", ")}`;
}

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

function proctoringSection(input: ReportInputs): ReportData["proctoring"] {
  const { telemetry, events, integrity, session } = input;
  const integrityScore = integrityScoreOf(integrity, telemetry, events);
  const proctored = integrityScore !== null;
  const flagged = telemetry.filter((t) => t.readingSuspicion || t.cheatingRisk === "High").length;

  let risk: ReportData["proctoring"]["risk"] = null;
  if (proctored) {
    risk = integrity?.riskLevel === "High" ? "HIGH RISK" : integrity?.riskLevel === "Medium" ? "MEDIUM RISK" : "LOW RISK";
    if (risk === "LOW RISK" && flagged > 0) risk = "MEDIUM RISK";
  }

  const findings: string[] = [];
  if (integrity?.tabSwitches) findings.push(plural(integrity.tabSwitches, "tab switch", "tab switches"));
  if (integrity?.fullscreenExits) findings.push(plural(integrity.fullscreenExits, "fullscreen exit"));
  if (integrity?.copyAttempts) findings.push(plural(integrity.copyAttempts, "copy attempt"));
  if (integrity?.pasteAttempts) findings.push(plural(integrity.pasteAttempts, "paste attempt"));
  if (flagged > 0) findings.push(`${flagged} of ${plural(telemetry.length, "camera check")} flagged`);

  return {
    averageFocus: average(telemetry.map((t) => t.focusScore)),
    goodEyeContact: goodEyeContactShare(telemetry),
    integrityScore,
    risk,
    explanation: !proctored
      ? "No proctoring data was recorded for this session."
      : findings.length > 0 ? `Recorded: ${findings.join(", ")}.` : "No violations were recorded.",
    tabSwitches: proctored ? integrity?.tabSwitches ?? 0 : null,
    fullscreenExits: proctored ? integrity?.fullscreenExits ?? 0 : null,
    copyPasteAttempts: proctored ? (integrity?.copyAttempts ?? 0) + (integrity?.pasteAttempts ?? 0) : null,
    attentionEvents: attentionEvents(events, session.startedAt).map(({ label, time }) => ({ label, time })),
  };
}

function agentsSection(input: ReportInputs): ReportData["agents"] {
  const unscored = new Set(input.evaluations.filter(isUnscoredAnswer).map((e) => e.id));
  const logs = input.consensus
    .filter((c) => !c.evaluationReportId || !unscored.has(c.evaluationReportId))
    .sort((a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0));
  const last = (pick: (c: ReportInputs["consensus"][number]) => string | null | undefined) =>
    clean(logs.map(pick).filter((n) => n?.trim()).pop());

  // Stored as a JSON array of claims per answer; older rows hold plain text.
  let claims: string[] = [];
  let checked = false;
  for (const { authAgentNotes } of logs) {
    if (!authAgentNotes?.trim()) continue;
    checked = true;
    try {
      claims = claims.concat(strings(JSON.parse(authAgentNotes)));
    } catch {
      claims.push(authAgentNotes);
    }
  }
  return {
    technical: last((c) => c.techAgentNotes),
    behavioral: last((c) => c.behavioralAgentNotes),
    authenticity: !checked ? null : claims.length === 0 ? "No suspicious claims were flagged." : `Flagged: ${claims.slice(0, 4).join("; ")}${claims.length > 4 ? ` (and ${claims.length - 4} more)` : ""}`,
    recruiter: tally(logs.map((c) => c.recruiterAgentDecision)),
  };
}

/** Build the report from stored rows. Missing measurements stay null. */
export function buildReportData(input: ReportInputs, now = new Date()): ReportData {
  const { session, candidate, evaluations, codingReviews, decision } = input;
  const averages = answerAverages(evaluations);
  const coding = codingAverage(codingReviews);
  const hasEvidence = averages.scoredCount > 0 || codingReviews.some((c) => !isUnscoredReview(c));
  const recommendation = mapDecision(decision?.decision);
  const durationMs = session.startedAt && session.completedAt ? session.completedAt.getTime() - session.startedAt.getTime() : null;
  const resume = clean(input.resumeText?.replace(/\s+/g, " "));

  return {
    reportId: session.id,
    generatedOn: now.toLocaleString("en-GB", { timeZone: "UTC", timeZoneName: "short" }),
    // The decision row stores the same overall score in confidence_score.
    overallScore: hasEvidence ? session.overallScore ?? decision?.confidenceScore ?? null : null,
    overallLabel: hasEvidence ? DECISION_LABEL[recommendation] : "NOT SCORED",
    executiveSummary: clean(decision?.executiveSummary),
    candidate: {
      name: candidate.fullName,
      role: clean(session.roleAppliedFor),
      email: clean(candidate.email),
      resumeExcerpt: resume && resume.length > 250 ? `${Array.from(resume).slice(0, 250).join("").trim()}...` : resume,
    },
    interview: {
      date: session.startedAt ? session.startedAt.toLocaleDateString("en-GB", { timeZone: "UTC", dateStyle: "medium" }) : null,
      durationMins: durationMs !== null && durationMs >= 0 ? Math.round(durationMs / 60_000) : null,
      questionsAnswered: evaluations.length,
      unscoredAnswers: averages.unscoredCount,
      codingSubmissions: codingReviews.length,
      strongAnswers: averages.scoredCount > 0
        ? evaluations.filter((e) => !isUnscoredAnswer(e) && (e.technicalScore ?? 0) >= 7).length
        : null,
    },
    evaluation: {
      coding,
      technical: averages.technical,
      systemDesign: averages.architecture,
      communication: averages.communication,
      authenticity: averages.authenticity,
    },
    proctoring: proctoringSection(input),
    recommendation: {
      decision: recommendation,
      whyPassed: clean(decision?.whyPassed),
      whyFailed: clean(decision?.whyFailed),
      strengths: strings(decision?.majorStrengths),
      improvements: strings(decision?.majorWeaknesses),
    },
    agents: agentsSection(input),
    scoreOverTime: scoreSeries(evaluations, session.startedAt),
    focusOverTime: focusSeries(input.telemetry, session.startedAt),
  };
}

/**
 * Report for evaluations sent in the request body, with no stored session.
 * Accepts both the API's snake_case results and stored camelCase rows.
 */
export function buildReportDataFromEvaluations(
  evaluations: unknown,
  candidateName: string,
  reportId: string,
  now = new Date(),
): ReportData {
  const items = (Array.isArray(evaluations) ? evaluations : []).filter(
    (e): e is Record<string, unknown> => !!e && typeof e === "object",
  );
  const num = (v: unknown) => (typeof v === "number" ? v : null);
  // Coding results in the same list carry an overall_score out of 100 instead.
  const isCoding = (e: Record<string, unknown>) => num(e.overall_score) !== null && num(e.technical_score) === null;

  return buildReportData({
    session: { id: reportId },
    candidate: { fullName: candidateName },
    evaluations: items.filter((e) => !isCoding(e)).map((e) => ({
      technicalScore: num(e.technical_score ?? e.technicalScore),
      communicationScore: num(e.communication_score ?? e.communicationScore),
      architectureScore: num(e.architecture_score ?? e.architectureScore),
      authenticityScore: num(e.authenticity_score ?? e.authenticityScore),
      evidence: e.degraded === true ? { degraded: true } : e.evidence,
    })),
    codingReviews: items.filter(isCoding).map((e) => ({ overallScore: num(e.overall_score), aiReview: e })),
    telemetry: [],
    events: [],
    consensus: [],
    decision: null,
  }, now);
}
