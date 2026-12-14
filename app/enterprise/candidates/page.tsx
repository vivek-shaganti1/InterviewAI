import React from "react";
import { db } from "@/lib/db";
import { eq, desc, inArray, and, or } from "drizzle-orm";
import { 
  candidates, 
  candidateResumes, 
  interviewSessions, 
  evaluationReports, 
  hiringDecisions, 
  behavioralTelemetry,
} from "@/lib/db/schema";
import { Filter, Code2, Plus, ArrowUpRight, TrendingUp, AlertTriangle, UserPlus, DoorOpen } from "lucide-react";
import Link from "next/link";
import SearchInput from "./SearchInput";

const STAGES = [
  { id: "applied", label: "Applied", color: "bg-brand-fg/5 text-brand-fg/60" },
  { id: "screening", label: "Screening", color: "bg-blue-500/10 text-blue-500" },
  { id: "scheduled", label: "Scheduled", color: "bg-purple-500/10 text-purple-500" },
  { id: "in_progress", label: "In Progress", color: "bg-orange-500/10 text-orange-500" },
  { id: "completed", label: "Completed", color: "bg-cyan-500/10 text-cyan-500" },
  { id: "hired", label: "Hired", color: "bg-green-500/10 text-green-500" },
  { id: "rejected", label: "Rejected", color: "bg-red-500/10 text-red-500" },
];

import { redirect } from "next/navigation";
import { getOrgContext } from "@/lib/enterprise/org-context";

export default async function CandidatesPipelinePage({ 
  searchParams 
}: { 
  searchParams: Promise<{ q?: string }> 
}) {
  const { q = "" } = await searchParams;
  const dbClient = db!;

  const ctx = await getOrgContext();
  if (!ctx.ok) {
    redirect(ctx.reason === "unauthorized" ? "/login" : "/onboarding");
  }
  const orgId = ctx.org.id;

  // 2. Fetch candidates for this organization
  const candidatesList = await dbClient.select()
    .from(candidates)
    .where(eq(candidates.organizationId, orgId));

  // 3. Gather resumes, sessions, evaluations, decisions and telemetry for all
  // candidates in batched queries. This used to run five queries per
  // candidate through a 5-connection pool, so the page slowed linearly with
  // the size of the pipeline.
  const candidateIds = candidatesList.map((c) => c.id);
  const [resumeRows, sessionRows] = candidateIds.length
    ? await Promise.all([
        dbClient.select({ candidateId: candidateResumes.candidateId })
          .from(candidateResumes)
          .where(inArray(candidateResumes.candidateId, candidateIds)),
        dbClient.select()
          .from(interviewSessions)
          .where(inArray(interviewSessions.candidateId, candidateIds))
          .orderBy(desc(interviewSessions.startedAt)),
      ])
    : [[], []];

  const withResume = new Set(resumeRows.map((r) => r.candidateId));
  const latestSessionByCandidate = new Map<string, (typeof sessionRows)[number]>();
  for (const s of sessionRows) {
    if (s.candidateId && !latestSessionByCandidate.has(s.candidateId)) {
      latestSessionByCandidate.set(s.candidateId, s);
    }
  }
  const latestSessionIds = [...latestSessionByCandidate.values()].map((s) => s.id);

  const [evalRows, decisionRows, telemetryRows] = latestSessionIds.length
    ? await Promise.all([
        dbClient.select({
          sessionId: evaluationReports.sessionId,
          technicalScore: evaluationReports.technicalScore,
          communicationScore: evaluationReports.communicationScore,
        })
          .from(evaluationReports)
          .where(inArray(evaluationReports.sessionId, latestSessionIds)),
        dbClient.select({ sessionId: hiringDecisions.sessionId, decision: hiringDecisions.decision })
          .from(hiringDecisions)
          .where(inArray(hiringDecisions.sessionId, latestSessionIds)),
        dbClient.select({ sessionId: behavioralTelemetry.sessionId })
          .from(behavioralTelemetry)
          .where(and(
            inArray(behavioralTelemetry.sessionId, latestSessionIds),
            or(eq(behavioralTelemetry.readingSuspicion, true), eq(behavioralTelemetry.stressLevel, "High")),
          )),
      ])
    : [[], [], []];

  const evalsBySession = new Map<string, { technicalScore: number; communicationScore: number }[]>();
  for (const e of evalRows) {
    const list = evalsBySession.get(e.sessionId) ?? [];
    list.push(e);
    evalsBySession.set(e.sessionId, list);
  }
  const decisionBySession = new Map<string, string>();
  for (const d of decisionRows) {
    if (d.sessionId && !decisionBySession.has(d.sessionId)) decisionBySession.set(d.sessionId, d.decision);
  }
  const suspicionBySession = new Map<string, number>();
  for (const t of telemetryRows) {
    suspicionBySession.set(t.sessionId, (suspicionBySession.get(t.sessionId) ?? 0) + 1);
  }

  const data = candidatesList.map((c) => {
    const hasResume = withResume.has(c.id);
    const latestSession = latestSessionByCandidate.get(c.id);
    const sessionId = latestSession ? latestSession.id : null;

    let avgTech = 0;
    let avgComm = 0;
    let finalDecision: string | null = null;
    let suspicionCount = 0;

    if (sessionId) {
      const evaluations = evalsBySession.get(sessionId) ?? [];
      if (evaluations.length > 0) {
        avgTech = Math.round(evaluations.reduce((sum, item) => sum + item.technicalScore, 0) / evaluations.length);
        avgComm = Math.round(evaluations.reduce((sum, item) => sum + item.communicationScore, 0) / evaluations.length);
      }
      finalDecision = decisionBySession.get(sessionId) || null;
      suspicionCount = suspicionBySession.get(sessionId) ?? 0;
    }

    // Determine pipeline status based on DB state
    let pipelineStatus = "applied";
    if (latestSession) {
      if (latestSession.status === "completed" || latestSession.status === "reviewed") {
        if (finalDecision) {
          // "No Hire" contains "Hire": test the rejection first, or every
          // rejected candidate was shown in the Hired column.
          const d = finalDecision.toLowerCase();
          if (d.includes("no hire") || d.includes("reject")) {
            pipelineStatus = "rejected";
          } else if (d.includes("hire")) {
            pipelineStatus = "hired";
          } else {
            pipelineStatus = "completed";
          }
        } else {
          pipelineStatus = "completed";
        }
      } else if (latestSession.status === "in_progress") {
        pipelineStatus = "in_progress";
      } else if (latestSession.status === "scheduled") {
        pipelineStatus = "scheduled";
      }
    }

    return {
      id: c.id,
      name: c.fullName,
      email: c.email,
      position: latestSession?.roleAppliedFor || "General Role",
      hasResume,
      pipelineStatus,
      avgTech,
      avgComm,
      finalDecision,
      suspicionCount,
      sessionId
    };
  });

  // Filter based on search query
  const filteredCandidates = data.filter((c) =>
    (c.name || c.email).toLowerCase().includes(q.toLowerCase())
  );

  const hasNoCandidates = candidatesList.length === 0;

  return (
    <div className="h-[calc(100vh-theme(spacing.16))] flex flex-col p-6 space-y-6 overflow-hidden">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
            Hiring Pipeline
          </h1>
          <p className="text-sm text-brand-fg/50 mt-1">Manage candidates across all stages.</p>
        </div>
        
        <div className="flex items-center gap-3">
          <SearchInput />
          <button className="flex items-center gap-2 px-4 py-2 bg-brand-fg/5 border border-brand-fg/10 rounded-xl text-sm font-bold hover:bg-brand-fg/10 transition-colors">
            <Filter size={16} /> Filters
          </button>
          <Link
            href="/enterprise/candidates/compare"
            className="flex items-center gap-2 px-4 py-2 bg-accent-green text-brand-bg rounded-xl text-sm font-bold shadow-[0_0_15px_rgba(34,197,94,0.3)] hover:brightness-110 transition"
          >
            <Code2 size={16} /> Compare Candidates
          </Link>
        </div>
      </div>

      {hasNoCandidates ? (
        <div className="flex-1 flex flex-col items-center justify-center border border-dashed border-brand-fg/10 rounded-3xl bg-brand-fg/[0.01] p-12 text-center">
          <div className="w-16 h-16 rounded-2xl bg-brand-fg/5 flex items-center justify-center mb-4 text-brand-fg/40">
            <Plus size={32} />
          </div>
          <h3 className="text-lg font-bold mb-2">No candidates yet</h3>
          <p className="text-sm text-brand-fg/50 max-w-sm mb-8">
            Get started by inviting candidates to an interview room or creating a new room to source them.
          </p>
          <div className="flex gap-4">
            <Link
              href="/enterprise/rooms/create"
              className="flex items-center gap-2 px-5 py-3 border border-brand-fg/10 rounded-xl text-sm font-bold hover:bg-brand-fg/5 transition-all"
            >
              <DoorOpen size={16} /> Create Interview Room
            </Link>
            <Link
              href="/enterprise/invite"
              className="flex items-center gap-2 px-5 py-3 bg-accent-green text-brand-bg rounded-xl text-sm font-bold hover:brightness-110 transition-all"
            >
              <UserPlus size={16} /> Invite Candidate
            </Link>
          </div>
        </div>
      ) : (
        /* Kanban Board */
        <div className="flex-1 overflow-x-auto overflow-y-hidden pb-4">
          <div className="flex gap-4 h-full min-w-max">
            {STAGES.map((stage) => {
              const stageCandidates = filteredCandidates.filter(c => c.pipelineStatus === stage.id);
              return (
                <div key={stage.id} className="w-80 h-full flex flex-col bg-brand-fg/[0.02] border border-brand-fg/5 rounded-2xl p-3 shrink-0">
                  <div className="flex items-center justify-between mb-4 px-2">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${stage.color.split(' ')[0].replace('/10', '')}`} />
                      <span className="text-xs font-black uppercase tracking-widest text-brand-fg/60">
                        {stage.label}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-brand-fg/40 bg-brand-fg/5 px-2 py-0.5 rounded-full">
                      {stageCandidates.length}
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-3 pr-1 custom-scrollbar">
                    {stageCandidates.map((c) => (
                      <Link
                        href={`/enterprise/candidates/${c.id}`}
                        key={c.id}
                        className="block glass-panel p-4 rounded-xl border border-brand-fg/10 hover:border-brand-fg/20 transition-all hover:scale-[1.01] hover:shadow-[0_0_15px_rgba(0,255,135,0.03)] group"
                      >
                        <div className="flex justify-between items-start mb-2">
                          <div className="font-bold text-sm truncate pr-2 group-hover:text-accent-green transition-colors">
                            {c.name}
                          </div>
                          <span className="text-brand-fg/30 hover:text-brand-fg">
                            <ArrowUpRight size={14} />
                          </span>
                        </div>
                        
                        <div className="text-[10px] font-medium text-brand-fg/50 mb-3 truncate">
                          {c.position}
                        </div>
                        
                        <div className="flex flex-wrap gap-2 mb-3">
                          {c.avgTech > 0 && (
                            <div className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-green-500/10 text-green-500 flex items-center gap-1">
                              <TrendingUp size={10} />
                              Tech: {c.avgTech}/10
                            </div>
                          )}
                          {c.avgComm > 0 && (
                            <div className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-500 flex items-center gap-1">
                              Comm: {c.avgComm}/10
                            </div>
                          )}
                          {c.hasResume && (
                            <div className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-brand-fg/5 text-brand-fg/60">
                              Resume Included
                            </div>
                          )}
                          {c.suspicionCount > 0 && (
                            <div className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-red-500/10 text-red-400 flex items-center gap-1 border border-red-500/15">
                              <AlertTriangle size={10} /> Suspicion: {c.suspicionCount}
                            </div>
                          )}
                          {c.finalDecision && (
                            <div className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                              c.finalDecision.includes("No Hire") ? "bg-red-500/10 text-red-400" : "bg-accent-green/10 text-accent-green"
                            }`}>
                              {c.finalDecision}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-brand-fg/5 text-[9px] text-brand-fg/40 font-mono">
                          <div>{c.email}</div>
                        </div>
                      </Link>
                    ))}
                    {stageCandidates.length === 0 && (
                      <div className="text-center py-8 text-xs text-brand-fg/30 italic">
                        Empty Stage
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
