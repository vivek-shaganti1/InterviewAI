import React from "react";
import { db } from "@/lib/db";
import { eq, desc, inArray } from "drizzle-orm";
import { 
    candidates, 
    interviewSessions, 
    candidateResumes,
    evaluationReports,
    codingReviews,
    behavioralTelemetry,
    hiringDecisions,
    savedReports,
    assessmentIntegritySummary,
    auditTrail,
    emailLogs,
    replayEvents
} from "@/lib/db/schema";
import { getOrgContext } from "@/lib/enterprise/org-context";
import { ShieldCheck, FileText, Code, Activity, Brain, FileCheck, CheckCircle2, XCircle, AlertTriangle, Download, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { and } from "drizzle-orm";
import { BackButton } from "@/components/ui/BackButton";
import { isConfirmedDelivered } from "@/lib/email/delivery-status";
import { hasPermission, type EnterpriseRole } from "@/lib/auth/rbac";
import {
    collectIntegrityFlags,
    isIntegrityFlagged,
    needsReviewReasons,
    deriveCandidateStage,
    ACTION_LABELS,
    STAGE_LABELS,
    type HiringDecisionAuditMetadata,
    type PipelineStage,
} from "@/lib/hiring/pipeline";
import { getDecisionHistory, getRoomCandidatesForSessions, type RoomCandidateRow } from "@/lib/hiring/history";
import { DecisionPanel } from "@/components/enterprise/decision/DecisionPanel";
import { DecisionHistory } from "@/components/enterprise/decision/DecisionHistory";
import { StageBadge } from "@/components/enterprise/decision/StageBadge";
import FlaggedClips from "@/components/enterprise/FlaggedClips";

const PROCTORING_EVENT_TYPES = [
    "fullscreen_exit", "returned_fullscreen", "entered_fullscreen", "tab_switch", "returned_tab",
    "focus_loss", "focus_regained", "focus_loss_duration", "copy_attempt", "paste_attempt",
    "cut_attempt", "right_click_attempt",
    // Gaze flags from the in-browser eye tracker (lib/proctoring/gazeTracker.ts).
    "gaze_away_sustained", "gaze_reading_pattern", "face_missing", "multiple_faces",
];

export default async function CandidateCommandCenter({ params }: { params: Promise<{ candidateId: string }> }) {
    const { candidateId } = await params;
    
    // Validate UUID to prevent Postgres runtime errors on invalid IDs like 'invite'
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(candidateId)) {
        notFound();
    }

    const dbClient = db!;
    const ctx = await getOrgContext();
    if (!ctx.ok) {
        notFound();
    }
    const orgId = ctx.org.id;

    // Fetch Candidate and verify organization bounds
    const candidateRecs = await dbClient.select()
        .from(candidates)
        .where(and(
            eq(candidates.id, candidateId),
            eq(candidates.organizationId, orgId)
        ))
        .limit(1);
    if (!candidateRecs.length) notFound();
    const candidate = candidateRecs[0];

    const org = ctx.org;

    // Session and resume in one round, then every session-scoped read in a
    // second round (this page used to make ten sequential queries).
    const timelineTask = Promise.all([
        dbClient.select()
            .from(auditTrail)
            .where(and(
                eq(auditTrail.candidateEmail, candidate.email),
                eq(auditTrail.organizationId, orgId)
            ))
            .orderBy(desc(auditTrail.createdAt)),
        dbClient.select()
            .from(emailLogs)
            .where(and(
                eq(emailLogs.recipient, candidate.email),
                eq(emailLogs.organizationId, orgId)
            ))
            .orderBy(desc(emailLogs.createdAt)),
    ]);

    const [sessions, resumes] = await Promise.all([
        dbClient.select().from(interviewSessions).where(eq(interviewSessions.candidateId, candidateId)).orderBy(desc(interviewSessions.startedAt)).limit(1),
        dbClient.select().from(candidateResumes).where(eq(candidateResumes.candidateId, candidateId)).limit(1),
    ]);
    const session = sessions[0];
    const sessionId = session ? session.id : null;
    const resume = resumes[0];

    let evaluations: any[] = [];
    let codings: any[] = [];
    let telemetry: any[] = [];
    let decision = null;
    let report = null;

    let signedReportUrl = null;

    let integritySummary = null;
    let integrityEvents: any[] = [];

    if (sessionId) {
        const [evalRows, codingRows, telemetryRows, decisions, reports, summaries, proctoringEvents] = await Promise.all([
            dbClient.select().from(evaluationReports).where(eq(evaluationReports.sessionId, sessionId)),
            dbClient.select().from(codingReviews).where(eq(codingReviews.sessionId, sessionId)),
            dbClient.select().from(behavioralTelemetry).where(eq(behavioralTelemetry.sessionId, sessionId)),
            dbClient.select().from(hiringDecisions).where(eq(hiringDecisions.sessionId, sessionId)).limit(1),
            dbClient.select().from(savedReports).where(eq(savedReports.sessionId, sessionId)).orderBy(desc(savedReports.generatedAt)).limit(1),
            dbClient.select().from(assessmentIntegritySummary).where(eq(assessmentIntegritySummary.sessionId, sessionId)).limit(1),
            // Proctoring events are written to replay_events by the integrity
            // bus. This list used to read assessment_integrity_events, which
            // nothing writes to, so it was always empty.
            dbClient.select().from(replayEvents)
                .where(and(eq(replayEvents.sessionId, sessionId), inArray(replayEvents.eventType, PROCTORING_EVENT_TYPES)))
                .orderBy(desc(replayEvents.createdAt))
                .limit(200),
        ]);
        evaluations = evalRows;
        codings = codingRows;
        telemetry = telemetryRows;
        decision = decisions[0];
        report = reports[0];
        integritySummary = summaries[0] || null;
        integrityEvents = proctoringEvents.map((e) => ({ ...e, eventData: e.metadata as any }));

        if (report && report.reportPath) {
            // Generate Signed URL for secure access
            const supabase = await createClient();
            // Assuming reportPath might be a full URL from previous runs, we need to extract path if so.
            // If it's a full URL, we extract the object path.
            let objectPath = report.reportPath;
            if (objectPath.startsWith('http')) {
                const parts = objectPath.split('/reports/');
                if (parts.length > 1) objectPath = parts[1];
            }
            const { data } = await supabase.storage.from('reports').createSignedUrl(objectPath, 3600); // 1 hour expiry
            if (data?.signedUrl) signedReportUrl = data.signedUrl;
        }
    }

    // Human decision layer: the room pipeline row, the decision history and
    // whether this user may decide. The AI's hiring_decisions row is read-only.
    const [roomCandidateMap, decisionHistory] = await Promise.all([
        sessionId ? getRoomCandidatesForSessions(orgId, [sessionId]) : Promise.resolve(new Map<string, RoomCandidateRow>()),
        getDecisionHistory(orgId, candidateId),
    ]);
    const roomCandidate = sessionId ? roomCandidateMap.get(sessionId) ?? null : null;
    const integritySignals = {
        sessionIntegrityStatus: session?.integrityStatus,
        riskLevel: integritySummary?.riskLevel,
        integrityScore: integritySummary?.integrityScore,
        tabSwitches: integritySummary?.tabSwitches,
        fullscreenExits: integritySummary?.fullscreenExits,
        pasteAttempts: integritySummary?.pasteAttempts,
        contradictionCount: Array.isArray(decision?.contradictionList) ? (decision!.contradictionList as unknown[]).length : 0,
    };
    const reviewSignals = { aiDecision: decision?.decision ?? null, integrityFlagged: isIntegrityFlagged(integritySignals) };
    const pipelineStage: PipelineStage = deriveCandidateStage({
        pipelineStatus: roomCandidate?.pipelineStatus,
        roomStatus: roomCandidate?.status,
        sessionStatus: session?.status,
        hasRoomRow: !!roomCandidate,
    }, reviewSignals);
    let viewerRole = String(ctx.role || "").toLowerCase();
    if (viewerRole === "manager") viewerRole = "recruiter";
    if (org.ownerId === ctx.authUser.id) viewerRole = "admin";
    const canDecide = hasPermission(viewerRole as EnterpriseRole, "override_score");

    // Record the view after the response; it does not affect this page.
    after(async () => {
        try {
            await dbClient.insert(auditTrail).values({
                candidateId,
                candidateEmail: candidate.email,
                organizationId: orgId,
                action: 'recruiter_viewed',
                metadata: { message: "Recruiter viewed candidate dossier", recruiterEmail: ctx.user?.email ?? ctx.authUser.email }
            });
        } catch (auditErr) {
            console.error("Failed to write view audit log:", auditErr);
        }
    });

    // Timeline events — scoped to this organization. An email address can
    // exist as a candidate in several tenants, so matching on the address alone
    // leaked another org's invite and delivery history onto this page.
    const [candidateAudit, candidateEmails] = await timelineTask;

    // Synthesize Timeline Events Chronologically
    const timelineEvents: Array<{
        time: Date;
        title: string;
        description: string;
        id: string;
        type: 'invite' | 'email' | 'interview' | 'evaluation' | 'system';
    }> = [];

    for (const log of candidateAudit) {
        let title = log.action;
        let desc = (log.metadata as any)?.message || "";
        if (log.action === 'invite_created') {
            title = "Invite Created";
            desc = "Recruiter generated single-use invite token";
        } else if (log.action === 'recruiter_viewed') {
            title = "Recruiter Viewed";
            desc = `Recruiter (${(log.metadata as any)?.recruiterEmail || "User"}) viewed candidate dossier`;
        } else if (log.action === 'hiring_decision') {
            const m = (log.metadata ?? {}) as Partial<HiringDecisionAuditMetadata>;
            const label = (m.action && ACTION_LABELS[m.action]) || "Decision";
            title = `Recruiter Decision: ${label}`;
            desc = `${m.decidedByEmail || "Recruiter"} moved candidate to ${(m.to && STAGE_LABELS[m.to]) || "a new stage"}${m.overridesAi ? ` (overrode AI: ${m.aiDecision})` : ""}`;
        }
        timelineEvents.push({
            time: log.createdAt,
            title,
            description: desc,
            id: log.id,
            type: 'invite'
        });
    }

    for (const email of candidateEmails) {
        timelineEvents.push({
            time: email.createdAt,
            title: `Email Sent`,
            description: `Sent ${email.emailType} to ${email.recipient}`,
            id: email.id,
            type: 'email'
        });
        if (isConfirmedDelivered(email.deliveryStatus)) {
            timelineEvents.push({
                time: email.updatedAt,
                title: "Delivered",
                description: `Email delivered to inbox`,
                id: email.id,
                type: 'email'
            });
        }
        if (email.openedAt) {
            timelineEvents.push({
                time: email.openedAt,
                title: "Opened",
                description: `Email opened by recipient`,
                id: email.id,
                type: 'email'
            });
        }
        if (email.clickedAt) {
            timelineEvents.push({
                time: email.clickedAt,
                title: "Clicked",
                description: `Invitation link clicked`,
                id: email.id,
                type: 'email'
            });
        }
        if (email.bouncedAt) {
            const reason = (email.metadata as any)?.bounceReason || (email.metadata as any)?.error || "Delivery bounced";
            timelineEvents.push({
                time: email.bouncedAt,
                title: "DELIVERY FAILED",
                description: `Bounced: ${reason}`,
                id: email.id,
                type: 'email'
            });
        }
    }

    if (session) {
        if (session.startedAt) {
            timelineEvents.push({
                time: session.startedAt,
                title: "Interview Started",
                description: `Candidate joined & started session`,
                id: session.id,
                type: 'interview'
            });
        }
        if (session.completedAt) {
            timelineEvents.push({
                time: session.completedAt,
                title: "Interview Completed",
                description: `Candidate submitted assessment answers`,
                id: session.id,
                type: 'interview'
            });
        }
    }

    for (const coding of codings) {
        if (coding.createdAt) {
            timelineEvents.push({
                time: coding.createdAt,
                title: "Coding Completed",
                description: `Submitted solutions for coding. Score: ${coding.overallScore}/100`,
                id: coding.id,
                type: 'interview'
            });
        }
    }

    for (const ev of evaluations) {
        if (ev.createdAt) {
            timelineEvents.push({
                time: ev.createdAt,
                title: "AI Evaluation",
                description: `AI evaluated answer for: "${ev.question.slice(0, 30)}..."`,
                id: ev.id,
                type: 'evaluation'
            });
        }
    }

    if (decision) {
        if (decision.createdAt) {
            timelineEvents.push({
                time: decision.createdAt,
                title: "Final Decision",
                description: `Decision reached: ${decision.decision} (Confidence: ${decision.confidenceScore}%)`,
                id: decision.id,
                type: 'evaluation'
            });
        }
    }

    timelineEvents.sort((a, b) => a.time.getTime() - b.time.getTime());

    // Averages and summaries
    const avgTech = evaluations.length > 0 ? Math.round(evaluations.reduce((a, b) => a + b.technicalScore, 0) / evaluations.length) : 0;
    const avgComm = evaluations.length > 0 ? Math.round(evaluations.reduce((a, b) => a + b.communicationScore, 0) / evaluations.length) : 0;
    const avgAuth = evaluations.length > 0 ? Math.round(evaluations.reduce((a, b) => a + b.authenticityScore, 0) / evaluations.length) : 0;

    const avgFocus = telemetry.length > 0 ? Math.round(telemetry.reduce((a, b) => a + b.focusScore, 0) / telemetry.length) : 0;
    const suspicionCount = telemetry.filter(t => t.readingSuspicion || t.stressLevel === 'High').length;

    return (
        <div className="space-y-8 pb-20">
            <BackButton fallbackRoute="/enterprise/candidates" />
            <header className="flex justify-between items-start">
                <div>
                    <div className="flex items-center gap-3 mb-2">
                        <h1 className="text-3xl font-black">{candidate.fullName}</h1>
                        <span className="bg-white/10 px-3 py-1 rounded-full text-xs font-semibold tracking-wider flex items-center gap-1 border border-white/5">
                            <ShieldCheck size={14} className="text-accent-green" /> IDENTITY VERIFIED
                        </span>
                    </div>
                    <p className="text-brand-fg/50">{candidate.email} • {org?.name} • {session?.roleAppliedFor || "Candidate"}</p>
                </div>
                {decision && (
                    <div className="text-right">
                        <div className="mb-2"><StageBadge stage={pipelineStage} /></div>
                        <div className="text-xs text-brand-fg/40 uppercase tracking-widest font-semibold mb-1">AI Recommendation</div>
                        <div className={`text-2xl font-black uppercase ${/no hire|reject/i.test(decision.decision) ? 'text-red-400' : /hire/i.test(decision.decision) ? 'text-accent-green' : 'text-amber-400'}`}>
                            {decision.decision}
                        </div>
                    </div>
                )}
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* LEFT COL: Resume & Profile */}
                <div className="space-y-6 lg:col-span-1">
                    <section className="glass-panel rounded-2xl p-6 border border-white/5">
                        <h2 className="flex items-center gap-2 text-lg font-bold mb-4 border-b border-white/10 pb-3">
                            <FileText size={18} className="text-brand-fg/50" />
                            Resume Intelligence
                        </h2>
                        {resume ? (
                            <div className="space-y-4">
                                <div>
                                    <div className="text-xs uppercase tracking-widest text-brand-fg/40 mb-2 font-semibold">Skills</div>
                                    <div className="flex flex-wrap gap-2">
                                        {((resume.skills as string[]) || []).map((s, i) => (
                                            <span key={i} className="bg-white/5 text-brand-fg/80 px-2 py-1 rounded text-xs">{s}</span>
                                        ))}
                                    </div>
                                </div>
                                <div>
                                    <div className="text-xs uppercase tracking-widest text-brand-fg/40 mb-2 font-semibold">Experience</div>
                                    <ul className="space-y-2 text-sm text-brand-fg/80">
                                        {((resume.experience as any[]) || []).map((exp, i) => (
                                            <li key={i} className="border-l-2 border-accent-green/30 pl-3">
                                                <strong className="block text-brand-fg">{exp.title}</strong>
                                                <span className="text-brand-fg/50">{exp.company} • {exp.years} yrs</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        ) : (
                            <div className="text-brand-fg/40 text-sm">No resume intelligence found.</div>
                        )}
                    </section>

                    {/* Proctoring */}
                    <section className="glass-panel rounded-2xl p-6 border border-white/5 space-y-6">
                        <div>
                            <h2 className="flex items-center gap-2 text-lg font-bold mb-4 border-b border-white/10 pb-3">
                                <Activity size={18} className="text-brand-fg/50" />
                                Proctoring Panel
                            </h2>
                            <div className="grid grid-cols-2 gap-4 mb-4">
                                <div className="bg-white/5 p-4 rounded-xl text-center">
                                    <div className="text-3xl font-black mb-1">{avgFocus}%</div>
                                    <div className="text-xs text-brand-fg/40 uppercase">Avg Focus</div>
                                </div>
                                <div className="bg-white/5 p-4 rounded-xl text-center">
                                    <div className="text-3xl font-black mb-1">
                                        {integritySummary ? integritySummary.integrityScore : 100}
                                    </div>
                                    <div className="text-xs text-brand-fg/40 uppercase">Integrity Score</div>
                                </div>
                            </div>

                            {/* Eye Tracking Diagnostics */}
                            {telemetry.length > 0 && (
                                <div className="mt-3 mb-4 pt-3 border-t border-white/10 space-y-2 text-xs">
                                    <div className="text-[10px] text-brand-fg/40 uppercase font-semibold">Eye Tracking Diagnostics</div>
                                    <div className="flex justify-between text-brand-fg/70">
                                        <span>Eye Contact Rate</span>
                                        <span className="font-semibold text-brand-fg">
                                            {Math.round(
                                                telemetry.reduce((acc, t) => acc + (t.eyeContact === 'HIGH' ? 95 : t.eyeContact === 'MEDIUM' ? 70 : 35), 0) / telemetry.length
                                            )}%
                                        </span>
                                    </div>
                                    <div className="flex justify-between text-brand-fg/70">
                                        <span>Gaze Focus Stability</span>
                                        <span className="font-semibold text-brand-fg">{avgFocus}%</span>
                                    </div>
                                </div>
                            )}

                            {/* Integrity Risk & Status */}
                            {integritySummary && (
                                <div className="space-y-3 mb-4">
                                    <div className="flex justify-between items-center bg-white/5 p-3 rounded-lg text-sm">
                                        <span className="text-brand-fg/60">Risk Level</span>
                                        <span className={`font-bold px-2 py-0.5 rounded text-xs ${
                                            integritySummary.riskLevel === 'High' ? 'bg-red-500/20 text-red-400' :
                                            integritySummary.riskLevel === 'Medium' ? 'bg-amber-500/20 text-amber-300' :
                                            'bg-green-500/20 text-green-400'
                                        }`}>
                                            {integritySummary.riskLevel} Risk
                                        </span>
                                    </div>
                                    {session?.integrityStatus === 'FLAGGED' && (
                                        <div className="bg-red-500/15 border border-red-500/35 text-red-400 p-3 rounded-lg text-xs flex items-center gap-2 font-semibold">
                                            <AlertTriangle size={14} className="shrink-0 animate-pulse" />
                                            SESSION FLAGGED FOR RECRUITER REVIEW
                                        </div>
                                    )}
                                </div>
                            )}

                            {suspicionCount > 0 && !integritySummary && (
                                <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-lg text-sm flex items-start gap-2">
                                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                                    <div>
                                        <strong>{suspicionCount} Suspicious Events Detected.</strong>
                                        <p className="opacity-80 text-xs mt-1">Review timeline for copy/paste or tab switches.</p>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Violation Timeline */}
                        <div className="border-t border-white/10 pt-4">
                            <h3 className="text-xs uppercase tracking-widest text-brand-fg/40 mb-3 font-semibold">Violation Timeline</h3>
                            {integrityEvents.length > 0 ? (
                                <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                                    {integrityEvents.map((evt, idx) => {
                                        const date = new Date(evt.createdAt);
                                        const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                                        // Humanize Type
                                        const typeLabels: Record<string, string> = {
                                          entered_fullscreen: "Entered Fullscreen",
                                          fullscreen_exit: "Fullscreen Exit",
                                          returned_fullscreen: "Returned to Fullscreen",
                                          tab_switch: "Tab Switch",
                                          returned_tab: "Returned to Tab",
                                          focus_loss: "Focus Loss",
                                          focus_regained: "Focus Regained",
                                          focus_loss_duration: "Focus Loss Duration",
                                          copy_attempt: "Copy Attempt",
                                          paste_attempt: "Paste Attempt",
                                          cut_attempt: "Cut Attempt",
                                          right_click_attempt: "Right Click Attempt",
                                          gaze_away_sustained: "Looked Away From Screen",
                                          gaze_reading_pattern: "Repeated Downward Glances",
                                          face_missing: "Face Not Visible",
                                          multiple_faces: "Multiple Faces",
                                        };
                                        const label = typeLabels[evt.eventType] || evt.eventType;
                                        return (
                                            <div key={evt.id} className="text-xs flex items-start justify-between border-b border-white/5 pb-2 last:border-0">
                                                <div>
                                                    <span className="font-bold text-brand-fg/90">{label}</span>
                                                    {evt.eventData?.durationSeconds && (
                                                      <span className="text-zinc-500 ml-1">({evt.eventData.durationSeconds}s)</span>
                                                    )}
                                                </div>
                                                <span className="font-mono text-zinc-500 text-[10px]">{timeStr}</span>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="text-zinc-500 text-xs italic">No security incidents recorded. Clean session.</div>
                            )}
                        </div>

                        <FlaggedClips sessionId={sessionId} />

                        <div className="pt-2">
                            <Link href={`/dashboard/replay/${sessionId}`} className="text-xs text-accent-green hover:underline flex items-center gap-1 font-semibold">
                                View Interview Replay Timeline <ArrowUpRight size={12} />
                            </Link>
                        </div>
                    </section>
                </div>

                {/* RIGHT COL: Performance & Decision */}
                <div className="space-y-6 lg:col-span-2">

                    {/* Recruiter Decision (human layer on top of the AI verdict) */}
                    {session && (
                        <DecisionPanel
                            candidateId={candidateId}
                            roomCandidateId={roomCandidate?.id ?? null}
                            stage={pipelineStage}
                            ai={{
                                decision: decision?.decision ?? null,
                                score: session.overallScore ?? roomCandidate?.overallScore ?? null,
                                confidence: decision?.confidenceScore ?? null,
                                whyPassed: decision?.whyPassed || null,
                                whyFailed: decision?.whyFailed || null,
                            }}
                            integrityFlags={collectIntegrityFlags(integritySignals)}
                            needsReviewReasons={pipelineStage === "needs_review" ? needsReviewReasons(reviewSignals) : []}
                            canDecide={canDecide}
                            permissionHint={`Your role (${viewerRole || "unknown"}) can view but not record hiring decisions. Ask an admin or recruiter.`}
                        />
                    )}
                    <DecisionHistory entries={roomCandidate
                        ? decisionHistory.filter((e) => !e.roomCandidateId || e.roomCandidateId === roomCandidate.id)
                        : decisionHistory} />

                    {/* Candidate Timeline */}
                    <section className="glass-panel rounded-2xl p-6 border border-white/5 space-y-6">
                        <h2 className="flex items-center gap-2 text-lg font-bold border-b border-white/10 pb-3">
                            <Activity size={18} className="text-brand-fg/50" />
                            Candidate Activity & Delivery Timeline
                        </h2>
                        <div className="relative pl-6 border-l-2 border-brand-fg/10 space-y-6 ml-2">
                            {timelineEvents.map((evt, idx) => {
                                const isDeliveryFailed = evt.title === "DELIVERY FAILED";
                                return (
                                    <div key={idx} className="relative">
                                        {/* Dot */}
                                        <div className={`absolute -left-[31px] top-1.5 h-3.5 w-3.5 rounded-full border-2 bg-brand-bg ${
                                            isDeliveryFailed ? "border-red-500 bg-red-500/10" : "border-accent-green bg-accent-green/15"
                                        }`} />
                                        
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <h4 className={`text-sm font-bold ${isDeliveryFailed ? "text-red-400" : "text-brand-fg"}`}>
                                                    {evt.title}
                                                </h4>
                                                <p className="text-xs text-brand-fg/60 mt-0.5">{evt.description}</p>
                                                <span className="font-mono text-[8px] text-brand-fg/20 select-all">UUID: {evt.id}</span>
                                            </div>
                                            <span className="text-[10px] font-medium text-brand-fg/30 uppercase shrink-0 text-right">
                                                {new Date(evt.time).toLocaleDateString()} {new Date(evt.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                            {timelineEvents.length === 0 && (
                                <div className="text-sm text-brand-fg/30 italic">No timeline activities recorded yet.</div>
                            )}
                        </div>
                    </section>

                    {/* Interview Analysis */}
                    <section className="glass-panel rounded-2xl p-6 border border-white/5">
                        <h2 className="flex items-center gap-2 text-lg font-bold mb-4 border-b border-white/10 pb-3">
                            <Brain size={18} className="text-brand-fg/50" />
                            Interview Analysis
                        </h2>
                        <div className="grid grid-cols-4 gap-4 mb-6">
                            <div className="bg-white/5 p-3 rounded-lg text-center">
                                <div className="text-2xl font-bold">{avgTech}</div>
                                <div className="text-[10px] text-brand-fg/40 uppercase tracking-widest mt-1">Tech</div>
                            </div>
                            <div className="bg-white/5 p-3 rounded-lg text-center">
                                <div className="text-2xl font-bold">{avgComm}</div>
                                <div className="text-[10px] text-brand-fg/40 uppercase tracking-widest mt-1">Comm</div>
                            </div>
                            <div className="bg-white/5 p-3 rounded-lg text-center">
                                <div className="text-2xl font-bold">{avgAuth}</div>
                                <div className="text-[10px] text-brand-fg/40 uppercase tracking-widest mt-1">Auth</div>
                            </div>
                            <div className="bg-white/5 p-3 rounded-lg text-center">
                                <div className="text-2xl font-bold text-accent-green">{evaluations.length}</div>
                                <div className="text-[10px] text-brand-fg/40 uppercase tracking-widest mt-1">Questions</div>
                            </div>
                        </div>

                        <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                            {evaluations.map((ev, i) => (
                                <div key={i} className="bg-white/5 p-4 rounded-xl border border-white/5">
                                    <div className="text-sm font-semibold mb-2">Q: {ev.question}</div>
                                    <div className="text-sm text-brand-fg/70 mb-3 pl-4 border-l-2 border-white/10">A: {ev.answer}</div>
                                    <div className="flex gap-3 text-xs font-mono text-brand-fg/50">
                                        <span>Tech: {ev.technicalScore}</span>
                                        <span>Comm: {ev.communicationScore}</span>
                                        <span>Auth: {ev.authenticityScore}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* Coding Analysis */}
                    <section className="glass-panel rounded-2xl p-6 border border-white/5">
                        <h2 className="flex items-center gap-2 text-lg font-bold mb-4 border-b border-white/10 pb-3">
                            <Code size={18} className="text-brand-fg/50" />
                            Coding Analysis
                        </h2>
                        {codings.length > 0 ? (
                            <div className="space-y-4">
                                {codings.map((c, i) => {
                                    const review = (c.aiReview as any) || {};
                                    const plagReport = review.plagiarismReport;
                                    return (
                                        <div key={i} className="bg-white/5 p-4 rounded-xl border border-white/5">
                                            <div className="flex justify-between items-center mb-4">
                                                <span className="font-bold">Attempt #{i+1}</span>
                                                <span className="font-mono text-accent-green font-bold text-lg">{c.overallScore}/100</span>
                                            </div>
                                            <div className="grid grid-cols-4 gap-2 mb-3">
                                                <div className="text-center bg-black/20 p-2 rounded"><div className="font-bold">{review.code_quality_score ?? review.codeQuality ?? 0}</div><div className="text-[10px] text-brand-fg/40 uppercase">Quality</div></div>
                                                <div className="text-center bg-black/20 p-2 rounded"><div className="font-bold">{review.correctness_score ?? review.problemSolving ?? 0}</div><div className="text-[10px] text-brand-fg/40 uppercase">Solving</div></div>
                                                <div className="text-center bg-black/20 p-2 rounded"><div className="font-bold">{review.time_complexity_score ?? review.complexity ?? 0}</div><div className="text-[10px] text-brand-fg/40 uppercase">Complexity</div></div>
                                                <div className="text-center bg-black/20 p-2 rounded"><div className="font-bold">{review.explanation_score ?? review.reasoning ?? 0}</div><div className="text-[10px] text-brand-fg/40 uppercase">Reasoning</div></div>
                                            </div>
                                            <p className="text-sm text-brand-fg/70"><strong className="text-brand-fg/90">AI Notes:</strong> {review.correctness_details ?? review.reviewerNotes ?? "N/A"}</p>
                                            
                                            {plagReport && (
                                                <div className="mt-4 pt-4 border-t border-white/10 space-y-3">
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-xs uppercase tracking-widest text-brand-fg/40 font-semibold flex items-center gap-1.5">
                                                            <ShieldCheck size={14} className="text-brand-fg/40" /> Plagiarism & AI Audit
                                                        </span>
                                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                                            plagReport.overallRisk === 'High' ? 'bg-red-500/20 text-red-400 border border-red-500/30' :
                                                            plagReport.overallRisk === 'Medium' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                                                            'bg-green-500/20 text-green-400 border border-green-500/30'
                                                        }`}>
                                                            {plagReport.overallRisk} Risk
                                                        </span>
                                                    </div>

                                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                                        {plagReport.codeSimilarity && (
                                                            <div className="bg-black/20 p-2.5 rounded-lg border border-white/5">
                                                                <div className="text-[10px] text-brand-fg/40 uppercase font-semibold">Code Similarity</div>
                                                                <div className="flex items-baseline gap-1 mt-0.5">
                                                                    <span className="text-lg font-bold">{plagReport.codeSimilarity.similarityScore}%</span>
                                                                    <span className="text-[10px] text-zinc-500">overlap</span>
                                                                </div>
                                                            </div>
                                                        )}
                                                        {plagReport.aiDetector && (
                                                            <div className="bg-black/20 p-2.5 rounded-lg border border-white/5">
                                                                <div className="text-[10px] text-brand-fg/40 uppercase font-semibold">AI Likelihood</div>
                                                                <div className="flex items-baseline gap-1 mt-0.5">
                                                                    <span className="text-lg font-bold">{plagReport.aiDetector.aiLikelihoodScore}%</span>
                                                                    <span className="text-[10px] text-zinc-500">probability</span>
                                                                </div>
                                                            </div>
                                                        )}
                                                        {plagReport.behavioralSimilarity && (
                                                            <div className="bg-black/20 p-2.5 rounded-lg border border-white/5">
                                                                <div className="text-[10px] text-brand-fg/40 uppercase font-semibold">Behavioral Similarity</div>
                                                                <div className="flex items-baseline gap-1 mt-0.5">
                                                                    <span className="text-lg font-bold">{plagReport.behavioralSimilarity.similarityScore}%</span>
                                                                    <span className="text-[10px] text-zinc-500">cheat-match</span>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>

                                                    <p className="text-xs text-brand-fg/70 bg-white/5 p-3 rounded-lg border border-white/5 leading-relaxed">
                                                        {plagReport.explanation}
                                                    </p>

                                                    {plagReport.aiDetector?.flags && plagReport.aiDetector.flags.length > 0 && (
                                                        <div>
                                                            <div className="text-[10px] text-brand-fg/40 uppercase font-semibold mb-1">Triggered Flags</div>
                                                            <div className="flex flex-wrap gap-1.5">
                                                                {plagReport.aiDetector.flags.map((flag: string, idx: number) => (
                                                                    <span key={idx} className="bg-red-500/10 text-red-400 border border-red-500/20 px-2 py-0.5 rounded text-[10px] font-mono">
                                                                        {flag}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        ) : (
                            <div className="text-brand-fg/40 text-sm">No coding attempts found.</div>
                        )}
                    </section>

                    {/* Authenticity Engine Report */}
                    {decision && decision.authenticityScore !== undefined && decision.authenticityScore !== null && (
                        <section className="glass-panel rounded-2xl p-6 border border-white/5 space-y-4">
                            <h2 className="flex items-center gap-2 text-lg font-bold border-b border-white/10 pb-3">
                                <ShieldCheck size={18} className="text-brand-fg/50" />
                                Candidate Authenticity Audit
                            </h2>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-white/5 p-4 rounded-xl text-center">
                                    <div className="text-3xl font-black mb-1">{decision.authenticityScore}/100</div>
                                    <div className="text-xs text-brand-fg/40 uppercase">Authenticity Score</div>
                                </div>
                                <div className="bg-white/5 p-4 rounded-xl text-center">
                                    <div className="text-3xl font-black mb-1">{decision.truthConfidenceScore}/100</div>
                                    <div className="text-xs text-brand-fg/40 uppercase">Confidence Score</div>
                                </div>
                            </div>
                            
                            {decision.contradictionList && (decision.contradictionList as string[]).length > 0 ? (
                                <div className="space-y-2">
                                    <div className="text-xs uppercase tracking-widest text-brand-fg/40 font-semibold font-mono">Contradictions Detected</div>
                                    <ul className="text-xs space-y-1.5 text-red-400 bg-red-500/5 p-3 rounded-lg border border-red-500/20 list-disc pl-5">
                                        {(decision.contradictionList as string[]).map((c: string, idx: number) => (
                                            <li key={idx} className="leading-relaxed">{c}</li>
                                        ))}
                                    </ul>
                                </div>
                            ) : (
                                <div className="text-xs text-green-400 bg-green-500/5 p-3 rounded-lg border border-green-500/20 flex items-center gap-1.5 font-semibold">
                                    <CheckCircle2 size={14} className="text-green-400" /> No contradictions or knowledge drift detected. High integrity response consistency.
                                </div>
                            )}
                        </section>
                    )}

                    {/* Hiring Decision & Reports */}
                    {decision && (
                        <section className="glass-panel rounded-2xl p-6 border border-accent-green/30 bg-accent-green/5">
                            <h2 className="flex items-center gap-2 text-lg font-bold mb-4 border-b border-accent-green/20 pb-3 text-accent-green">
                                <FileCheck size={18} />
                                AI Hiring Recommendation
                            </h2>
                            <p className="text-sm leading-relaxed mb-6">
                                {decision.executiveSummary}
                            </p>
                            
                            <div className="grid grid-cols-2 gap-4 mb-6">
                                <div className="bg-black/20 p-4 rounded-xl border border-white/5">
                                    <h4 className="font-bold text-sm mb-2 text-accent-green">Major Strengths</h4>
                                    <ul className="text-xs space-y-1 text-brand-fg/80 list-disc pl-4">
                                        {((decision.majorStrengths as string[]) || []).map((s,i) => <li key={i}>{s}</li>)}
                                    </ul>
                                </div>
                                <div className="bg-black/20 p-4 rounded-xl border border-white/5">
                                    <h4 className="font-bold text-sm mb-2 text-red-400">Risk Factors</h4>
                                    <ul className="text-xs space-y-1 text-brand-fg/80 list-disc pl-4">
                                        {((decision.riskFactors as string[]) || []).map((r,i) => <li key={i}>{r}</li>)}
                                    </ul>
                                </div>
                            </div>

                            <div className="pt-4 border-t border-accent-green/20 flex justify-between items-center">
                                <div className="text-xs text-brand-fg/50">
                                    Confidence: <span className="text-white font-bold">{decision.confidenceScore}%</span> | Growth Potential: <span className="text-white font-bold">{decision.growthPotential}</span>
                                </div>
                                {signedReportUrl ? (
                                    <a 
                                        href={signedReportUrl} 
                                        target="_blank"
                                        className="flex items-center gap-2 bg-accent-green text-black px-4 py-2 rounded-lg text-sm font-bold hover:bg-accent-emerald transition-colors shadow-[0_0_15px_rgba(0,255,135,0.2)]"
                                    >
                                        <Download size={14} /> Download Secure Dossier (Signed)
                                    </a>
                                ) : (
                                    <span className="text-xs text-brand-fg/40 italic">PDF not generated yet</span>
                                )}
                            </div>
                        </section>
                    )}

                </div>
            </div>
        </div>
    );
}
