import React from "react";
import { History } from "lucide-react";
import { ACTION_LABELS, RUBRIC_KEYS, RUBRIC_LABELS, STAGE_LABELS } from "@/lib/hiring/pipeline";
import type { DecisionHistoryEntry } from "@/lib/hiring/history";

/** Append-only decision log for one candidate, newest first. */
export function DecisionHistory({ entries }: { entries: DecisionHistoryEntry[] }) {
  return (
    <section className="glass-panel rounded-2xl p-6 border border-white/5">
      <h2 className="flex items-center gap-2 text-lg font-bold mb-4 border-b border-white/10 pb-3">
        <History size={18} className="text-brand-fg/50" />
        Decision History
        <span className="ml-auto text-[10px] font-semibold uppercase tracking-widest text-brand-fg/30">Permanent audit record</span>
      </h2>
      {entries.length === 0 ? (
        <p className="text-sm text-brand-fg/30 italic">No human decisions recorded yet.</p>
      ) : (
        <ol className="space-y-3">
          {entries.map((e) => {
            const rubric = e.rubric ? RUBRIC_KEYS.filter((k) => typeof e.rubric?.[k] === "number") : [];
            return (
              <li key={e.id} className="bg-white/5 rounded-xl border border-white/5 p-3 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-sm text-brand-fg">{ACTION_LABELS[e.action]}</strong>
                  <span className="text-brand-fg/50">{STAGE_LABELS[e.from]} → {STAGE_LABELS[e.to]}</span>
                  {e.overridesAi && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/25 font-bold uppercase text-[9px] tracking-wider">
                      Overrode AI{e.aiDecision ? `: ${e.aiDecision}` : ""}
                    </span>
                  )}
                  {e.notifyCandidate && (
                    <span className="px-1.5 py-0.5 rounded bg-white/5 text-brand-fg/50 border border-white/10 text-[9px] uppercase tracking-wider">Candidate notified</span>
                  )}
                  <span className="ml-auto font-mono text-[10px] text-brand-fg/40">
                    {new Date(e.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
                  </span>
                </div>
                <div className="text-brand-fg/50">
                  by {e.decidedByEmail || "unknown user"}{e.decidedByRole ? ` (${e.decidedByRole})` : ""}
                  {!e.overridesAi && e.aiDecision ? ` · AI said ${e.aiDecision}` : ""}
                </div>
                {e.reason && <p className="text-brand-fg/80 border-l-2 border-white/10 pl-2 whitespace-pre-wrap">{e.reason}</p>}
                {rubric.length > 0 && (
                  <div className="flex flex-wrap gap-2 text-[10px] text-brand-fg/60">
                    {rubric.map((k) => (
                      <span key={k} className="bg-black/20 px-1.5 py-0.5 rounded">{RUBRIC_LABELS[k]}: {e.rubric![k]}/5</span>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
