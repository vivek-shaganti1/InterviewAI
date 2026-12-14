import React from "react";
import { STAGE_LABELS, type PipelineStage } from "@/lib/hiring/pipeline";

export const STAGE_COLORS: Record<PipelineStage, string> = {
  invited: "bg-brand-fg/5 text-brand-fg/60 border-brand-fg/10",
  interviewing: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  ai_evaluated: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
  needs_review: "bg-amber-500/10 text-amber-300 border-amber-500/25",
  advanced: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  on_hold: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  offered: "bg-accent-green/10 text-accent-green border-accent-green/25",
  hired: "bg-green-500/15 text-green-400 border-green-500/30",
  rejected: "bg-red-500/10 text-red-400 border-red-500/20",
  withdrawn: "bg-zinc-500/10 text-zinc-400 border-zinc-500/20",
};

export function StageBadge({ stage, className = "" }: { stage: PipelineStage; className?: string }) {
  return (
    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${STAGE_COLORS[stage]} ${className}`}>
      {STAGE_LABELS[stage]}
    </span>
  );
}
