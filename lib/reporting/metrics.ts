// Pure helpers that turn stored rows into report numbers.
//
// Rule for this file: a value is either measured or `null`. Nothing here may
// substitute a default for a missing measurement; the UI and the PDF print
// "Not measured" for null.

export const NOT_MEASURED = "Not measured";
export const NOT_ENOUGH_DATA = "Not enough data";

type TimeValue = Date | string | number | null | undefined;

export interface EvaluationRow {
  technicalScore?: number | null;
  communicationScore?: number | null;
  architectureScore?: number | null;
  authenticityScore?: number | null;
  evidence?: unknown;
  createdAt?: TimeValue;
}

export interface CodingReviewRow {
  overallScore?: number | null;
  aiReview?: unknown;
}

export interface TelemetryRow {
  focusScore?: number | null;
  eyeContact?: string | null;
  readingSuspicion?: boolean | null;
  cheatingRisk?: string | null;
  timestamp?: TimeValue;
}

export interface ProctoringEventRow {
  eventType: string;
  eventTimestamp?: number | null;
  metadata?: unknown;
  createdAt?: TimeValue;
}

export interface SeriesPoint {
  x: number;
  y: number;
  /** True when samples are missing just before this point: do not draw a line to it. */
  gapBefore?: boolean;
}

export interface ChartSeries {
  /** "minutes" = minutes since the session started; "question" = question number. */
  axis: "minutes" | "question";
  points: SeriesPoint[];
}

function toMs(value: TimeValue): number | null {
  if (value === null || value === undefined || value === "") return null;
  const ms = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(ms) ? ms : null;
}

function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

const clamp100 = (n: number) => Math.min(100, Math.max(0, n));

/** An answer the AI could not score. Its stored zeros are placeholders, not scores. */
export function isUnscoredAnswer(row: { evidence?: unknown }): boolean {
  return (row.evidence as { degraded?: unknown } | null | undefined)?.degraded === true;
}

/** A coding submission the AI could not review. */
export function isUnscoredReview(row: { aiReview?: unknown }): boolean {
  return (row.aiReview as { degraded?: unknown } | null | undefined)?.degraded === true;
}

/** Mean of the real numbers, rounded, or null when there are none. */
export function average(values: Array<number | null | undefined>): number | null {
  const real = values.map(finite).filter((v): v is number => v !== null);
  if (real.length === 0) return null;
  return Math.round(real.reduce((a, b) => a + b, 0) / real.length);
}

/**
 * Averages out of 100 over scored answers only. Technical, communication and
 * architecture are stored 0-10; authenticity is stored 0-100.
 */
export function answerAverages(rows: EvaluationRow[]) {
  const scored = rows.filter((r) => !isUnscoredAnswer(r));
  const outOf100 = (pick: (r: EvaluationRow) => number | null | undefined) =>
    average(scored.map((r) => {
      const v = finite(pick(r));
      return v === null ? null : clamp100(v * 10);
    }));
  return {
    scoredCount: scored.length,
    unscoredCount: rows.length - scored.length,
    technical: outOf100((r) => r.technicalScore),
    communication: outOf100((r) => r.communicationScore),
    architecture: outOf100((r) => r.architectureScore),
    authenticity: average(scored.map((r) => r.authenticityScore)),
  };
}

export function codingAverage(rows: CodingReviewRow[]): number | null {
  return average(rows.filter((r) => !isUnscoredReview(r)).map((r) => r.overallScore));
}

/**
 * One point per scored answer: at its real time when every time is known,
 * otherwise at its question number. Unscored answers leave a hole in the
 * numbering and are never plotted.
 */
export function scoreSeries(rows: EvaluationRow[], startedAt?: TimeValue): ChartSeries {
  const timed = rows.map((row) => ({ row, ms: toMs(row.createdAt) }));
  if (timed.every((t) => t.ms !== null)) timed.sort((a, b) => a.ms! - b.ms!);

  const scored = timed
    .map((t, i) => ({ question: i + 1, ms: t.ms, score: isUnscoredAnswer(t.row) ? null : finite(t.row.technicalScore) }))
    .filter((p): p is { question: number; ms: number | null; score: number } => p.score !== null);

  const start = toMs(startedAt);
  const haveTimes = start !== null && scored.every((p) => p.ms !== null && p.ms >= start);
  return {
    axis: haveTimes ? "minutes" : "question",
    points: scored.map((p) => ({
      x: haveTimes ? (p.ms! - start!) / 60_000 : p.question,
      y: clamp100(p.score * 10),
    })),
  };
}

/**
 * Camera focus readings at their real times, averaged per time bucket so a long
 * interview stays readable. Buckets without a reading stay empty.
 */
export function focusSeries(rows: TelemetryRow[], startedAt?: TimeValue, maxBuckets = 40): ChartSeries {
  const start = toMs(startedAt);
  if (start === null) return { axis: "minutes", points: [] };
  const samples = rows
    .map((r) => ({ t: toMs(r.timestamp), y: finite(r.focusScore) }))
    .filter((s): s is { t: number; y: number } => s.t !== null && s.y !== null && s.t >= start)
    .sort((a, b) => a.t - b.t);
  if (samples.length === 0) return { axis: "minutes", points: [] };

  const first = samples[0].t;
  const width = Math.max(10_000, (samples[samples.length - 1].t - first) / maxBuckets);
  const buckets = new Map<number, { t: number; y: number }[]>();
  for (const s of samples) {
    const i = Math.floor((s.t - first) / width);
    buckets.set(i, [...(buckets.get(i) ?? []), s]);
  }
  let previous: number | null = null;
  const points: SeriesPoint[] = [];
  for (const [i, group] of buckets) {
    points.push({
      x: (group.reduce((a, s) => a + s.t, 0) / group.length - start) / 60_000,
      y: clamp100(group.reduce((a, s) => a + s.y, 0) / group.length),
      gapBefore: previous !== null && i - previous > 2,
    });
    previous = i;
  }
  return { axis: "minutes", points };
}

/** Share of camera checks that rated eye contact good or better, or null without checks. */
export function goodEyeContactShare(rows: TelemetryRow[]): number | null {
  const rated = rows.filter((r) => /^(high|medium|low)$/i.test(r.eyeContact ?? ""));
  if (rated.length === 0) return null;
  return Math.round((rated.filter((r) => !/^low$/i.test(r.eyeContact!)).length / rated.length) * 100);
}

/** Seconds since the session started. Stored values are epoch ms, or relative seconds on old rows. */
export function eventSeconds(event: ProctoringEventRow, startedAt?: TimeValue): number | null {
  const start = toMs(startedAt);
  const raw = finite(Number(event.eventTimestamp ?? NaN));
  if (raw !== null && raw >= 0 && raw < 10_000_000) return Math.floor(raw);
  const epoch = raw !== null ? (raw > 100_000_000_000 ? raw : raw * 1000) : toMs(event.createdAt);
  if (epoch === null || start === null || epoch < start) return null;
  return Math.floor((epoch - start) / 1000);
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export const ATTENTION_EVENT_LABELS: Record<string, string> = {
  gaze_away_sustained: "Looked away",
  gaze_reading_pattern: "Repeated glances down",
  face_missing: "Face not visible",
  multiple_faces: "Multiple faces",
};

/** Everything the integrity bus records while an interview is being proctored. */
export const PROCTORING_EVENT_TYPES = [
  "fullscreen_exit", "returned_fullscreen", "entered_fullscreen", "tab_switch", "returned_tab",
  "focus_loss", "focus_regained", "focus_loss_duration", "copy_attempt", "paste_attempt",
  "cut_attempt", "right_click_attempt",
  // Gaze flags from the in-browser eye tracker (lib/proctoring/gazeTracker.ts).
  "gaze_away_sustained", "gaze_reading_pattern", "face_missing", "multiple_faces",
];

/** Camera attention events with their time in the interview, in order. */
export function attentionEvents(events: ProctoringEventRow[], startedAt?: TimeValue) {
  return events
    .filter((e) => e.eventType in ATTENTION_EVENT_LABELS)
    .map((e) => {
      const seconds = eventSeconds(e, startedAt);
      return {
        type: e.eventType,
        label: ATTENTION_EVENT_LABELS[e.eventType],
        seconds,
        time: seconds === null ? "Time not recorded" : formatClock(seconds),
      };
    })
    .sort((a, b) => (a.seconds ?? Infinity) - (b.seconds ?? Infinity));
}

/**
 * The integrity summary row is only created on the first violation, so a
 * missing row means 100 if the session was proctored and nothing otherwise.
 */
export function integrityScoreOf(
  summary: { integrityScore: number } | null | undefined,
  telemetry: TelemetryRow[],
  events: ProctoringEventRow[],
): number | null {
  if (summary) return summary.integrityScore;
  return telemetry.length > 0 || events.some((e) => PROCTORING_EVENT_TYPES.includes(e.eventType)) ? 100 : null;
}

/** Sub-scores of one coding review. Components that were not assessed are null, not 0. */
export function codingSubScores(aiReview: unknown) {
  const r = (aiReview ?? {}) as Record<string, unknown>;
  const unscored = r.degraded === true;
  const basis = (r.scoring_basis ?? {}) as Record<string, unknown>;
  const pick = (component: string, ...keys: string[]) => {
    if (unscored || /excluded/i.test(String(basis[component] ?? ""))) return null;
    for (const k of keys) if (finite(r[k]) !== null) return r[k] as number;
    return null;
  };
  return {
    quality: pick("code_quality", "code_quality_score", "codeQuality"),
    solving: pick("correctness", "correctness_score", "problemSolving"),
    complexity: pick("time_complexity", "time_complexity_score", "complexity"),
    reasoning: pick("explanation", "explanation_score", "reasoning"),
  };
}
