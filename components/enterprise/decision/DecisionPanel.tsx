"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Brain, CheckCircle2, Gavel, Loader2, ShieldAlert, XCircle } from "lucide-react";
import { recordHiringDecision } from "@/app/enterprise/actions/decisions";
import {
  ACTION_LABELS,
  FINAL_ACTIONS,
  MAX_REASON_LENGTH,
  MIN_REASON_LENGTH,
  NOTIFIABLE_ACTIONS,
  RUBRIC_KEYS,
  RUBRIC_LABELS,
  STAGE_LABELS,
  TRANSITIONS,
  allowedActions,
  aiPolarity,
  overridesAi,
  reasonRequired,
  reasonRequirementText,
  validateDecision,
  type DecisionAction,
  type PipelineStage,
  type Rubric,
} from "@/lib/hiring/pipeline";
import { StageBadge } from "./StageBadge";

export interface AiRecommendation {
  decision: string | null;
  score: number | null;
  confidence: number | null;
  whyPassed: string | null;
  whyFailed: string | null;
}

interface Props {
  candidateId: string;
  roomCandidateId: string | null;
  stage: PipelineStage;
  ai: AiRecommendation;
  integrityFlags: string[];
  needsReviewReasons: string[];
  canDecide: boolean;
  permissionHint?: string;
}

const ACTION_STYLES: Record<DecisionAction, string> = {
  advance: "bg-accent-green text-black hover:brightness-110",
  hire: "bg-accent-green/15 text-accent-green border border-accent-green/40 hover:bg-accent-green/25",
  mark_hired: "bg-accent-green/15 text-accent-green border border-accent-green/40 hover:bg-accent-green/25",
  hold: "bg-amber-500/10 text-amber-300 border border-amber-500/30 hover:bg-amber-500/20",
  reject: "bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20",
  withdraw: "bg-white/5 text-brand-fg/70 border border-white/10 hover:bg-white/10",
  reopen: "bg-white/5 text-brand-fg/70 border border-white/10 hover:bg-white/10",
};

function aiTone(decision: string | null) {
  const p = aiPolarity(decision);
  if (p === "positive") return "text-accent-green";
  if (p === "negative") return "text-red-400";
  return "text-amber-400";
}

export function DecisionPanel({ candidateId, roomCandidateId, stage, ai, integrityFlags, needsReviewReasons, canDecide, permissionHint }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [action, setAction] = useState<DecisionAction | null>(null);
  const [requestId, setRequestId] = useState<string>("");
  const [reason, setReason] = useState("");
  const [rubric, setRubric] = useState<Rubric>({});
  const [notify, setNotify] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const actions = roomCandidateId ? allowedActions(stage) : [];

  function open(a: DecisionAction) {
    setAction(a);
    setRequestId(crypto.randomUUID());
    setReason("");
    setRubric({});
    setNotify(false);
    setError(null);
    setSuccess(null);
  }

  function cancel() {
    setAction(null);
    setError(null);
  }

  function confirm() {
    if (!action || !roomCandidateId || pending) return;
    const local = validateDecision({ from: stage, action, aiDecision: ai.decision, reason, notifyCandidate: notify });
    if (!local.ok) {
      setError(local.error);
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await recordHiringDecision({
        roomCandidateId,
        candidateId,
        expectedStage: stage,
        action,
        reason: reason.trim() || null,
        rubric,
        notifyCandidate: notify,
        requestId,
      });
      if (!res.ok) {
        setError(res.error);
        if (res.conflict) router.refresh();
        return;
      }
      let msg = res.duplicate
        ? `Already recorded: candidate is ${STAGE_LABELS[res.stage]}.`
        : `Decision recorded: candidate is now ${STAGE_LABELS[res.stage]}.`;
      if (res.notified === true) msg += " The candidate was notified.";
      if (res.notified === false) msg += ` The candidate email could not be sent${res.notifyError ? ` (${res.notifyError})` : ""}.`;
      setSuccess(msg);
      setAction(null);
      router.refresh();
    });
  }

  const needsReason = action ? reasonRequired(action, ai.decision) : false;
  const reasonHint = action ? reasonRequirementText(action, ai.decision) : null;
  const isOverride = action ? overridesAi(action, ai.decision) : false;
  const isFinal = action ? FINAL_ACTIONS.includes(action) : false;

  return (
    <section id="hiring-decision" className="glass-panel rounded-2xl p-6 border border-accent-green/30 space-y-5">
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Gavel size={18} className="text-accent-green" />
          Recruiter Decision
        </h2>
        <StageBadge stage={stage} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* AI side */}
        <div className="bg-black/20 rounded-xl border border-white/5 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-brand-fg/40 font-semibold">
            <Brain size={14} /> AI Recommendation
          </div>
          {ai.decision ? (
            <>
              <div className={`text-2xl font-black uppercase ${aiTone(ai.decision)}`}>{ai.decision}</div>
              <div className="flex gap-4 text-xs text-brand-fg/60">
                <span>Score: <strong className="text-brand-fg">{ai.score ?? "—"}{ai.score !== null ? "/100" : ""}</strong></span>
                <span>Confidence: <strong className="text-brand-fg">{ai.confidence ?? "—"}{ai.confidence !== null ? "%" : ""}</strong></span>
              </div>
              {ai.whyPassed && (
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-accent-green/80 font-semibold mb-1">Why passed</div>
                  <p className="text-xs text-brand-fg/75 leading-relaxed">{ai.whyPassed}</p>
                </div>
              )}
              {ai.whyFailed && (
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-red-400/80 font-semibold mb-1">Why failed</div>
                  <p className="text-xs text-brand-fg/75 leading-relaxed">{ai.whyFailed}</p>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-brand-fg/40 italic">No AI evaluation yet.</p>
          )}

          {needsReviewReasons.length > 0 && (
            <div className="bg-amber-500/10 border border-amber-500/25 rounded-lg p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300"><AlertTriangle size={13} /> Needs Review</div>
              <ul className="list-disc pl-4 text-xs text-amber-200/80 space-y-0.5">
                {needsReviewReasons.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            </div>
          )}

          {integrityFlags.length > 0 && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-red-400"><ShieldAlert size={13} /> Integrity Flags</div>
              <ul className="list-disc pl-4 text-xs text-red-300/80 space-y-0.5">
                {integrityFlags.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
            </div>
          )}
        </div>

        {/* Human side */}
        <div className="bg-black/20 rounded-xl border border-white/5 p-4 space-y-3">
          <div className="text-xs uppercase tracking-widest text-brand-fg/40 font-semibold">Your Decision</div>

          {!roomCandidateId ? (
            <p className="text-sm text-brand-fg/40 italic">This candidate is not linked to an interview room, so no pipeline decision can be recorded.</p>
          ) : !canDecide ? (
            <p className="text-sm text-brand-fg/40 italic">{permissionHint || "Your role cannot record hiring decisions."}</p>
          ) : actions.length === 0 ? (
            <p className="text-sm text-brand-fg/40 italic">
              {stage === "hired" ? "This candidate has been hired. The decision is final." : "A decision can be recorded once the interview has been evaluated."}
            </p>
          ) : action === null ? (
            <div className="grid grid-cols-2 gap-2">
              {actions.map((a) => (
                <button
                  key={a}
                  type="button"
                  disabled={pending}
                  onClick={() => open(a)}
                  className={`px-3 py-2.5 rounded-lg text-sm font-bold transition disabled:opacity-50 ${ACTION_STYLES[a]}`}
                >
                  {ACTION_LABELS[a]}
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-sm">
                <strong>{ACTION_LABELS[action]}</strong>
                <span className="text-brand-fg/50"> — {STAGE_LABELS[stage]} → {STAGE_LABELS[TRANSITIONS[action].to]}</span>
              </div>

              {isOverride && (
                <div className="text-xs bg-amber-500/10 border border-amber-500/25 text-amber-300 rounded-lg p-2.5 flex gap-1.5">
                  <AlertTriangle size={13} className="shrink-0 mt-0.5" />
                  This overrides the AI recommendation ({ai.decision}). The override is permanently logged.
                </div>
              )}

              <div>
                <label className="text-xs text-brand-fg/60 block mb-1">
                  Reason {needsReason ? <span className="text-red-400">(required)</span> : <span className="text-brand-fg/30">(optional)</span>}
                </label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={MAX_REASON_LENGTH}
                  rows={3}
                  placeholder={reasonHint || "Add context for the team (optional)"}
                  className="w-full bg-brand-fg/5 border border-brand-fg/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-accent-green transition-colors"
                />
                {needsReason && reason.trim().length < MIN_REASON_LENGTH && (
                  <p className="text-[11px] text-brand-fg/40 mt-1">{reasonHint} At least {MIN_REASON_LENGTH} characters.</p>
                )}
              </div>

              <div>
                <div className="text-xs text-brand-fg/60 mb-1">Rubric <span className="text-brand-fg/30">(optional, 1–5)</span></div>
                <div className="space-y-1.5">
                  {RUBRIC_KEYS.map((k) => (
                    <div key={k} className="flex items-center justify-between gap-2">
                      <span className="text-xs text-brand-fg/70">{RUBRIC_LABELS[k]}</span>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            aria-label={`${RUBRIC_LABELS[k]} ${n}`}
                            aria-pressed={rubric[k] === n}
                            onClick={() => setRubric((r) => ({ ...r, [k]: r[k] === n ? undefined : n }))}
                            className={`w-6 h-6 rounded text-[11px] font-bold transition ${
                              rubric[k] === n ? "bg-accent-green text-black" : "bg-white/5 text-brand-fg/50 hover:bg-white/10"
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {NOTIFIABLE_ACTIONS.includes(action) && (
                <label className="flex items-start gap-2 text-xs text-brand-fg/70 cursor-pointer">
                  <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="mt-0.5 accent-[#00FF87]" />
                  <span>
                    Notify the candidate by email
                    <span className="block text-brand-fg/40">A short, neutral message. It never includes scores, the AI recommendation or your reason.</span>
                  </span>
                </label>
              )}

              {isFinal && (
                <p className="text-[11px] text-brand-fg/50">
                  Please confirm. This decision is recorded permanently in the audit trail{action === "reject" ? " and closes the candidate (it can only be reopened with a written reason)" : ""}.
                </p>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={confirm}
                  disabled={pending || (needsReason && reason.trim().length < MIN_REASON_LENGTH)}
                  className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-bold transition disabled:opacity-50 disabled:cursor-not-allowed ${ACTION_STYLES[action]}`}
                >
                  {pending && <Loader2 size={14} className="animate-spin" />}
                  Confirm {ACTION_LABELS[action]}
                </button>
                <button
                  type="button"
                  onClick={cancel}
                  disabled={pending}
                  className="px-3 py-2 rounded-lg text-sm font-bold bg-white/5 border border-white/10 hover:bg-white/10 transition disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="text-xs bg-red-500/10 border border-red-500/25 text-red-400 rounded-lg p-2.5 flex gap-1.5">
              <XCircle size={13} className="shrink-0 mt-0.5" /> {error}
            </div>
          )}
          {success && (
            <div role="status" className="text-xs bg-accent-green/10 border border-accent-green/25 text-accent-green rounded-lg p-2.5 flex gap-1.5">
              <CheckCircle2 size={13} className="shrink-0 mt-0.5" /> {success}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
