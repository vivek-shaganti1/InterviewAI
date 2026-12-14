/**
 * Hiring pipeline state machine — the single source of truth for where a
 * candidate is in the hiring process and which recruiter actions may move them.
 *
 * Pure module: no database, no React, no Next.js. Safe to import from server
 * actions, server components, client components and node test scripts.
 *
 * Storage
 * -------
 * The stage is persisted in `room_candidates.pipeline_status` (free text). That
 * column already holds legacy values written by other parts of the app
 * ('applied', 'interview_in_progress', 'technical_review', ...). `stageFromStored`
 * maps every known legacy value onto a logical stage so nothing breaks, and
 * `STORED_VALUE` says what we write for each stage. Two stages are never written
 * by a recruiter action and are derived instead:
 *
 *   - `needs_review` is `ai_evaluated` plus a reason a human must look first (the
 *     AI returned "Needs Review", or the session carries integrity flags). It is
 *     stored as 'technical_review' like ai_evaluated, so the decision route that
 *     writes 'technical_review' does not need to know about it.
 *
 * The AI's own verdict lives in `hiring_decisions` and is never modified here:
 * the human decision is a separate, audited layer on top of it.
 */

// ---------------------------------------------------------------------------
// Stages
// ---------------------------------------------------------------------------

export const PIPELINE_STAGES = [
  "invited",
  "interviewing",
  "ai_evaluated",
  "needs_review",
  "advanced",
  "on_hold",
  "offered",
  "hired",
  "rejected",
  "withdrawn",
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];

export const TERMINAL_STAGES: readonly PipelineStage[] = ["hired", "rejected", "withdrawn"];

/** Stages in which the candidate is waiting for a human decision. */
export const AWAITING_DECISION_STAGES: readonly PipelineStage[] = ["ai_evaluated", "needs_review"];

export const STAGE_LABELS: Record<PipelineStage, string> = {
  invited: "Invited",
  interviewing: "Interviewing",
  ai_evaluated: "Awaiting Decision",
  needs_review: "Needs Review",
  advanced: "Advanced",
  on_hold: "On Hold",
  offered: "Offer Extended",
  hired: "Hired",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

/** The value written to `room_candidates.pipeline_status` for each stage. */
export const STORED_VALUE: Record<PipelineStage, string> = {
  invited: "applied",
  interviewing: "interview_in_progress",
  ai_evaluated: "technical_review",
  needs_review: "technical_review", // derived, see module comment
  advanced: "shortlisted",
  on_hold: "on_hold",
  offered: "offered",
  hired: "hired",
  rejected: "rejected",
  // 'archived' rather than a new value: room capacity checks (room page and
  // invite route) already exclude 'rejected' and 'archived' rows.
  withdrawn: "archived",
};

/** Every value ever written to pipeline_status, mapped onto a logical stage. */
const LEGACY_STORED_MAP: Record<string, PipelineStage> = {
  applied: "invited",
  screening: "invited",
  scheduled: "invited",
  invited: "invited",
  interview_in_progress: "interviewing",
  interviewing: "interviewing",
  technical_review: "ai_evaluated",
  behavioral_review: "ai_evaluated",
  ranked: "ai_evaluated",
  ai_evaluated: "ai_evaluated",
  needs_review: "needs_review",
  team_review: "advanced",
  shortlisted: "advanced",
  advanced: "advanced",
  on_hold: "on_hold",
  offered: "offered",
  hired: "hired",
  rejected: "rejected",
  withdrawn: "withdrawn",
  archived: "withdrawn",
};

/**
 * Logical stage from the stored pipeline_status, falling back to the
 * room_candidates.status (invite/session lifecycle) for rows whose pipeline
 * value was never advanced past the default.
 */
export function stageFromStored(pipelineStatus: string | null | undefined, roomStatus?: string | null): PipelineStage {
  const mapped = pipelineStatus ? LEGACY_STORED_MAP[pipelineStatus] : undefined;
  if (mapped && mapped !== "invited") return mapped;
  // Default ('applied') or unknown value: let the session lifecycle speak.
  if (roomStatus === "completed") return "ai_evaluated";
  if (roomStatus === "in_progress" || roomStatus === "interview_started" || roomStatus === "joined") return "interviewing";
  return mapped ?? "invited";
}

export interface ReviewSignals {
  /** hiring_decisions.decision, e.g. "Hire" or "Needs Review". */
  aiDecision?: string | null;
  /** True when the session is flagged for integrity (FLAGGED status / High risk). */
  integrityFlagged?: boolean;
}

/** Promote ai_evaluated to needs_review when a human must look first. */
export function resolveStage(base: PipelineStage, signals: ReviewSignals = {}): PipelineStage {
  if (base !== "ai_evaluated") return base;
  return needsReviewReasons(signals).length > 0 ? "needs_review" : "ai_evaluated";
}

/**
 * Stage for a candidate as shown in lists and on the dossier. Prefers the room
 * pipeline row; candidates without one (legacy / direct sessions) fall back to
 * the interview session status. Decisions can only be recorded with a room row.
 */
export function deriveCandidateStage(
  args: { pipelineStatus?: string | null; roomStatus?: string | null; sessionStatus?: string | null; hasRoomRow: boolean },
  signals: ReviewSignals = {},
): PipelineStage {
  let base: PipelineStage;
  if (args.hasRoomRow) {
    base = stageFromStored(args.pipelineStatus, args.roomStatus);
  } else if (args.sessionStatus === "completed" || args.sessionStatus === "reviewed") {
    base = "ai_evaluated";
  } else if (args.sessionStatus === "in_progress") {
    base = "interviewing";
  } else {
    base = "invited";
  }
  return resolveStage(base, signals);
}

export function needsReviewReasons(signals: ReviewSignals): string[] {
  const reasons: string[] = [];
  if (signals.aiDecision && /needs review/i.test(signals.aiDecision)) {
    reasons.push("The AI could not reach a reliable verdict (scoring failed, too little evidence, or the label contradicted the score).");
  }
  if (signals.integrityFlagged) {
    reasons.push("The session carries integrity flags that a human should review.");
  }
  return reasons;
}

export interface IntegritySignals {
  sessionIntegrityStatus?: string | null; // interview_sessions.integrity_status
  riskLevel?: string | null;              // assessment_integrity_summary.risk_level
  integrityScore?: number | null;
  tabSwitches?: number | null;
  fullscreenExits?: number | null;
  pasteAttempts?: number | null;
  contradictionCount?: number | null;     // hiring_decisions.contradiction_list length
}

/** Integrity flags serious enough to route the candidate to Needs Review. */
export function isIntegrityFlagged(s: IntegritySignals): boolean {
  return s.sessionIntegrityStatus === "FLAGGED" || s.riskLevel === "High";
}

/** Human-readable integrity flags for the decision panel (all of them, not only blocking ones). */
export function collectIntegrityFlags(s: IntegritySignals): string[] {
  const flags: string[] = [];
  if (s.sessionIntegrityStatus === "FLAGGED") flags.push("Session flagged for recruiter review");
  if (s.riskLevel && s.riskLevel !== "Low") {
    flags.push(`${s.riskLevel} integrity risk${typeof s.integrityScore === "number" ? ` (integrity score ${s.integrityScore}/100)` : ""}`);
  }
  if (s.tabSwitches) flags.push(`${s.tabSwitches} tab switch${s.tabSwitches === 1 ? "" : "es"}`);
  if (s.fullscreenExits) flags.push(`${s.fullscreenExits} fullscreen exit${s.fullscreenExits === 1 ? "" : "s"}`);
  if (s.pasteAttempts) flags.push(`${s.pasteAttempts} paste attempt${s.pasteAttempts === 1 ? "" : "s"}`);
  if (s.contradictionCount) flags.push(`${s.contradictionCount} answer contradiction${s.contradictionCount === 1 ? "" : "s"} detected`);
  return flags;
}

// ---------------------------------------------------------------------------
// Recruiter actions and transitions
// ---------------------------------------------------------------------------

export const DECISION_ACTIONS = ["advance", "hold", "reject", "hire", "mark_hired", "withdraw", "reopen"] as const;
export type DecisionAction = (typeof DECISION_ACTIONS)[number];

export const ACTION_LABELS: Record<DecisionAction, string> = {
  advance: "Advance",
  hold: "Hold",
  reject: "Reject",
  hire: "Hire (Extend Offer)",
  mark_hired: "Mark Hired",
  withdraw: "Mark Withdrawn",
  reopen: "Reopen",
};

const REVIEWABLE: PipelineStage[] = ["ai_evaluated", "needs_review"];

/**
 * Allowed transitions. Recruiter actions only apply once the AI has evaluated
 * the interview: before that the decision route still owns the row and would
 * overwrite a human stage when the interview finishes.
 */
export const TRANSITIONS: Record<DecisionAction, { from: readonly PipelineStage[]; to: PipelineStage }> = {
  advance:    { from: [...REVIEWABLE, "on_hold"],                         to: "advanced" },
  hold:       { from: [...REVIEWABLE, "advanced"],                        to: "on_hold" },
  reject:     { from: [...REVIEWABLE, "advanced", "on_hold", "offered"],  to: "rejected" },
  hire:       { from: [...REVIEWABLE, "advanced", "on_hold"],             to: "offered" },
  mark_hired: { from: ["offered"],                                        to: "hired" },
  withdraw:   { from: [...REVIEWABLE, "advanced", "on_hold", "offered"],  to: "withdrawn" },
  // Terminal stages are closed to everything except an explicit, reasoned
  // reopen. "hired" cannot be reopened.
  reopen:     { from: ["rejected", "withdrawn"],                          to: "ai_evaluated" },
};

/** Actions only an explicit confirmation should trigger (all of them here). */
export const FINAL_ACTIONS: readonly DecisionAction[] = ["reject", "hire", "mark_hired", "withdraw"];

/** Actions that may optionally notify the candidate by email. */
export const NOTIFIABLE_ACTIONS: readonly DecisionAction[] = ["advance", "reject"];

export function isTerminal(stage: PipelineStage): boolean {
  return TERMINAL_STAGES.includes(stage);
}

export function allowedActions(stage: PipelineStage): DecisionAction[] {
  return DECISION_ACTIONS.filter((a) => TRANSITIONS[a].from.includes(stage));
}

export type TransitionResult =
  | { ok: true; to: PipelineStage }
  | { ok: false; error: string };

export function validateTransition(from: PipelineStage, action: DecisionAction): TransitionResult {
  const rule = TRANSITIONS[action];
  if (!rule) return { ok: false, error: `Unknown action "${action}".` };
  if (!rule.from.includes(from)) {
    if (from === "invited" || from === "interviewing") {
      return { ok: false, error: "A decision can only be recorded once the interview has been evaluated." };
    }
    return { ok: false, error: `Cannot ${ACTION_LABELS[action].toLowerCase()} a candidate who is ${STAGE_LABELS[from].toLowerCase()}.` };
  }
  return { ok: true, to: rule.to };
}

// ---------------------------------------------------------------------------
// Agreement with the AI, and when a written reason is required
// ---------------------------------------------------------------------------

export type Polarity = "positive" | "negative" | "neutral";

/** Direction of the AI's recommendation. Borderline / Needs Review are neutral. */
export function aiPolarity(aiDecision: string | null | undefined): Polarity {
  if (!aiDecision) return "neutral";
  const d = aiDecision.toLowerCase();
  // "No Hire" contains "hire": test the negative first.
  if (d.includes("no hire") || d.includes("reject")) return "negative";
  if (d.includes("hire")) return "positive";
  return "neutral";
}

export function actionPolarity(action: DecisionAction): Polarity {
  if (action === "advance" || action === "hire" || action === "mark_hired") return "positive";
  if (action === "reject") return "negative";
  return "neutral";
}

/** True when the human decision points the opposite way to the AI. */
export function overridesAi(action: DecisionAction, aiDecision: string | null | undefined): boolean {
  const ai = aiPolarity(aiDecision);
  const human = actionPolarity(action);
  return (ai === "positive" && human === "negative") || (ai === "negative" && human === "positive");
}

export const MIN_REASON_LENGTH = 10;
export const MAX_REASON_LENGTH = 2000;

export function reasonRequired(action: DecisionAction, aiDecision: string | null | undefined): boolean {
  return action === "reject" || action === "reopen" || overridesAi(action, aiDecision);
}

export function reasonRequirementText(action: DecisionAction, aiDecision: string | null | undefined): string | null {
  if (action === "reject") return "A written reason is required for every rejection.";
  if (action === "reopen") return "A written reason is required to reopen a closed candidate.";
  if (overridesAi(action, aiDecision)) {
    return `This overrides the AI recommendation (${aiDecision}). A written reason is required.`;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Rubric
// ---------------------------------------------------------------------------

export const RUBRIC_KEYS = ["technical", "communication", "problemSolving", "culture"] as const;
export type RubricKey = (typeof RUBRIC_KEYS)[number];
export type Rubric = Partial<Record<RubricKey, number>>;

export const RUBRIC_LABELS: Record<RubricKey, string> = {
  technical: "Technical",
  communication: "Communication",
  problemSolving: "Problem Solving",
  culture: "Culture",
};

/** Keeps only integer 1-5 values for known keys; returns null when empty. */
export function sanitizeRubric(input: unknown): Rubric | null {
  if (!input || typeof input !== "object") return null;
  const out: Rubric = {};
  for (const key of RUBRIC_KEYS) {
    const raw = (input as Record<string, unknown>)[key];
    if (raw === null || raw === undefined || raw === "") continue;
    const n = typeof raw === "number" ? raw : Number(raw);
    if (Number.isInteger(n) && n >= 1 && n <= 5) out[key] = n;
  }
  return Object.keys(out).length > 0 ? out : null;
}

// ---------------------------------------------------------------------------
// Whole-request validation (shared by the client form and the server action)
// ---------------------------------------------------------------------------

export interface DecisionInput {
  from: PipelineStage;
  action: DecisionAction;
  aiDecision: string | null | undefined;
  reason: string | null | undefined;
  notifyCandidate?: boolean;
}

export function validateDecision(input: DecisionInput): TransitionResult {
  const t = validateTransition(input.from, input.action);
  if (!t.ok) return t;
  const reason = (input.reason ?? "").trim();
  if (reason.length > MAX_REASON_LENGTH) {
    return { ok: false, error: `The reason must be at most ${MAX_REASON_LENGTH} characters.` };
  }
  if (reasonRequired(input.action, input.aiDecision) && reason.length < MIN_REASON_LENGTH) {
    return {
      ok: false,
      error: `${reasonRequirementText(input.action, input.aiDecision)} (at least ${MIN_REASON_LENGTH} characters)`,
    };
  }
  if (input.notifyCandidate && !NOTIFIABLE_ACTIONS.includes(input.action)) {
    return { ok: false, error: "Candidate notification is only available for Advance and Reject." };
  }
  return t;
}

export function isPipelineStage(v: unknown): v is PipelineStage {
  return typeof v === "string" && (PIPELINE_STAGES as readonly string[]).includes(v);
}

export function isDecisionAction(v: unknown): v is DecisionAction {
  return typeof v === "string" && (DECISION_ACTIONS as readonly string[]).includes(v);
}

// ---------------------------------------------------------------------------
// Audit record shape (audit_trail.metadata for action = 'hiring_decision')
// ---------------------------------------------------------------------------

export const HIRING_DECISION_AUDIT_ACTION = "hiring_decision";

export interface HiringDecisionAuditMetadata {
  version: 1;
  requestId: string;
  action: DecisionAction;
  from: PipelineStage;
  to: PipelineStage;
  fromStored: string;
  toStored: string;
  aiDecision: string | null;
  aiScore: number | null;
  aiConfidence: number | null;
  overridesAi: boolean;
  reason: string | null;
  rubric: Rubric | null;
  notifyCandidate: boolean;
  decidedBy: string;
  decidedByEmail: string | null;
  decidedByRole: string | null;
  sessionId: string | null;
  roomCandidateId: string;
  message: string;
}
