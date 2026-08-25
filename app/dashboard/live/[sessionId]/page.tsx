"use client";

import { useState, useEffect, use } from "react";
import { motion } from "framer-motion";
import { Activity, ShieldAlert, CheckCircle2, MessageSquare, Terminal, Eye, BrainCircuit, HeartPulse, Clock, Lock, FileSearch, ArrowRight } from "lucide-react";
import { getLatestSessionStateAction } from "@/app/interview/actions/sync";
import { BackButton } from "@/components/ui/BackButton";

export default function LiveCommandCenter({ params }: { params: Promise<{ sessionId: string }> }) {
    const { sessionId } = use(params);
    const [elapsed, setElapsed] = useState(0);
    const [startedAt, setStartedAt] = useState<string | null>(null);
    const [sessionStatus, setSessionStatus] = useState<string | null>(null);
    const [events, setEvents] = useState<Array<{ time: string; type: string; msg: string; alert: boolean }>>([]);
    const [isAuditMode, setIsAuditMode] = useState(false);
    
    // Live Stats
    const [confidence, setConfidence] = useState(100);
    const [focus, setFocus] = useState(100);
    const [cheating, setCheating] = useState(0);
    const [phase, setPhase] = useState("INTRODUCTION");
    const [question, setQuestion] = useState("Waiting for candidate connection...");
    const [liveTranscriptText, setLiveTranscriptText] = useState<Array<{role: string, text: string}>>([]);
    
    // Audit Data
    const [auditReports, setAuditReports] = useState<any[]>([]);

    // The clock reflects the real interview elapsed time, not the time since the
    // recruiter opened this page.
    useEffect(() => {
        if (!startedAt) return;
        const startMs = new Date(startedAt).getTime();
        const tick = () => setElapsed(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
        tick();
        if (sessionStatus && sessionStatus !== "in_progress") return;
        const interval = setInterval(tick, 1000);
        return () => clearInterval(interval);
    }, [startedAt, sessionStatus]);

    // Poll live state and audit logs
    useEffect(() => {
        let poll: ReturnType<typeof setInterval> | null = null;
        let stopped = false;

        const stopPolling = () => {
            stopped = true;
            if (poll) {
                clearInterval(poll);
                poll = null;
            }
        };

        const fetchState = async () => {
            try {
                const res = await getLatestSessionStateAction(sessionId) as any;
                if (res.success) {
                    if (res.session) {
                        setStartedAt(res.session.startedAt ?? null);
                        setSessionStatus(res.session.status ?? null);
                        // Stop hammering the server once the interview is over.
                        if (res.session.status && res.session.status !== "in_progress") {
                            stopPolling();
                        }
                    }
                    if (res.data) {
                        const state = res.data;
                        setConfidence(state.overallConfidence ?? 100);
                        setFocus(state.visualFocus ?? 100);
                        setCheating(state.suspicionIndex ?? 0);
                        setPhase(state.phase ?? "TECHNICAL");
                        setQuestion(state.question ?? "");
                        if (state.transcript && Array.isArray(state.transcript)) {
                            setLiveTranscriptText(state.transcript);
                        }
                    }
                    if (res.events) {
                        setEvents(res.events);
                    }
                }

                // Poll completed evaluations for the Recruiter Audit Panel
                const evalRes = await fetch(`/api/evaluation?sessionId=${sessionId}`);
                const evalData = await evalRes.json();
                if (evalData.success && evalData.evaluations) {
                    setAuditReports(evalData.evaluations);
                }
            } catch (err) {
                console.error("Failed to fetch live monitoring telemetry:", err);
            }
        };

        fetchState();
        if (!stopped) {
            poll = setInterval(fetchState, 3000);
        }
        return () => stopPolling();
    }, [sessionId]);

    const formatTime = (seconds: number) => {
        const m = Math.floor(seconds / 60).toString().padStart(2, '0');
        const s = (seconds % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    };

    return (
        <div className="min-h-screen bg-brand-bg text-brand-fg p-6 font-sans">
            <div className="max-w-[1400px] mx-auto space-y-6">
                <BackButton fallbackRoute="/enterprise/dashboard" className="mb-4" />
                {/* Header */}
                <div className="flex justify-between items-center bg-black/40 p-4 rounded-3xl border border-white/5">
                    <div className="flex items-center gap-4">
                        <div className="relative flex h-4 w-4">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-4 w-4 bg-red-500"></span>
                        </div>
                        <div>
                            <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                                Live RecruiterOS Monitor
                                <span className="bg-red-500/10 text-red-400 border border-red-500/20 text-[10px] px-2 py-0.5 rounded font-mono uppercase tracking-wider">Production Live</span>
                            </h1>
                            <p className="text-xs text-brand-fg/50 font-mono">Session: {sessionId}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-6">
                        <button 
                            onClick={() => setIsAuditMode(!isAuditMode)}
                            className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider px-4 py-2 rounded-xl transition-colors border ${
                                isAuditMode 
                                ? 'bg-accent-green text-black border-accent-green' 
                                : 'bg-white/5 text-brand-fg hover:bg-white/10 border-white/10'
                            }`}
                        >
                            <FileSearch size={14} /> {isAuditMode ? "Hide Audit Panel" : "Recruiter Audit Mode"}
                        </button>
                        <div className="h-8 w-[1px] bg-white/10" />
                        <div className="flex flex-col items-end">
                            <span className="text-xs text-brand-fg/50 uppercase tracking-widest">Phase</span>
                            <span className="font-bold text-accent-green">{phase}</span>
                        </div>
                        <div className="h-8 w-[1px] bg-white/10" />
                        <div className="flex flex-col items-end w-24">
                            <span className="text-xs text-brand-fg/50 uppercase tracking-widest">Timer</span>
                            <span className="font-mono text-xl text-white">{formatTime(elapsed)}</span>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[600px]">
                    
                    {/* Left Column: Webcam & Telemetry */}
                    <div className="lg:col-span-3 space-y-6 flex flex-col">
                        
                        {/* Webcam Feed Placeholder */}
                        <div className="relative w-full aspect-video bg-black/60 rounded-3xl border border-white/10 overflow-hidden flex flex-col items-center justify-center">
                            <Lock size={32} className="text-white/20 mb-2" />
                            <span className="text-xs text-white/40 uppercase tracking-widest">Secure Stream</span>
                            <div className="absolute bottom-3 right-3 bg-black/60 px-2 py-1 rounded text-[10px] font-mono text-accent-green border border-white/5 flex items-center gap-1">
                                <Activity size={10} /> 30 FPS
                            </div>
                        </div>

                        {/* Live Telemetry Meters */}
                        <div className="flex-1 glass-panel rounded-3xl p-6 border border-white/5 space-y-6">
                            <h3 className="text-sm font-semibold uppercase tracking-widest text-brand-fg/50 flex items-center gap-2 mb-4">
                                <HeartPulse size={16} /> Candidate Telemetry
                            </h3>

                            <div className="space-y-2">
                                <div className="flex justify-between text-xs">
                                    <span className="text-brand-fg/80">Overall Confidence</span>
                                    <span className="font-mono">{confidence}%</span>
                                </div>
                                <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                                    <motion.div 
                                        className="h-full bg-accent-green"
                                        animate={{ width: `${confidence}%` }}
                                        transition={{ ease: "linear", duration: 1 }}
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <div className="flex justify-between text-xs">
                                    <span className="text-brand-fg/80">Visual Focus</span>
                                    <span className="font-mono">{focus}%</span>
                                </div>
                                <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                                    <motion.div 
                                        className="h-full bg-blue-500"
                                        animate={{ width: `${focus}%` }}
                                        transition={{ ease: "linear", duration: 1 }}
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <div className="flex justify-between text-xs">
                                    <span className={`font-semibold ${cheating > 50 ? 'text-red-400' : 'text-brand-fg/80'}`}>Suspicion Index</span>
                                    <span className="font-mono">{cheating}%</span>
                                </div>
                                <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                                    <motion.div 
                                        className={`h-full ${cheating > 50 ? 'bg-red-500' : 'bg-amber-500'}`}
                                        animate={{ width: `${cheating}%` }}
                                        transition={{ ease: "linear", duration: 1 }}
                                    />
                                </div>
                            </div>
                            
                            {cheating > 50 && (
                                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-2">
                                    <ShieldAlert size={16} className="text-red-500 shrink-0 mt-0.5" />
                                    <p className="text-xs text-red-200">High cheating risk detected. Candidate is looking away frequently while answering.</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Middle Column: Current Context / Audit Panel */}
                    <div className="lg:col-span-6 space-y-6 flex flex-col">
                        {isAuditMode ? (
                            /* Audit Mode panel */
                            <div className="glass-panel rounded-3xl p-6 border border-accent-green/30 bg-accent-green/5 flex-1 flex flex-col overflow-hidden">
                                <h3 className="text-sm font-semibold uppercase tracking-widest text-accent-green flex items-center gap-2 mb-4">
                                    <FileSearch size={16} /> Grounded Score Evidence Chain
                                </h3>
                                <div className="flex-1 overflow-y-auto space-y-6 pr-2 custom-scrollbar text-sm">
                                    {auditReports.map((r, i) => (
                                        <div key={i} className="bg-black/30 border border-white/5 p-4 rounded-2xl space-y-3">
                                            <div className="font-semibold text-white border-b border-white/5 pb-2">Q: {r.question}</div>
                                            <div className="text-brand-fg/70">A: {r.answer}</div>
                                            {r.expectedRubric && (
                                                <div className="bg-white/5 p-3 rounded-lg text-xs">
                                                    <strong className="text-accent-green">Expected Answer Rubric:</strong>
                                                    <p className="mt-1 leading-relaxed">{r.expectedRubric}</p>
                                                </div>
                                            )}
                                            {r.evidence && r.evidence.reasoning && (
                                                <div className="bg-white/5 p-3 rounded-lg text-xs">
                                                    <strong className="text-blue-400">Scoring Evidence:</strong>
                                                    <p className="mt-1 leading-relaxed">{r.evidence.reasoning}</p>
                                                </div>
                                            )}
                                            <div className="flex gap-4 text-xs font-mono text-brand-fg/50 pt-1">
                                                <span>Tech Score: {r.technicalScore}/10</span>
                                                <span>Comm Score: {r.communicationScore}/10</span>
                                                <span>Auth Score: {r.authenticityScore}/100</span>
                                            </div>
                                        </div>
                                    ))}
                                    {auditReports.length === 0 && (
                                        <p className="text-brand-fg/40 italic text-center pt-10">No completed evaluations available for audit yet.</p>
                                    )}
                                </div>
                            </div>
                        ) : (
                            /* Standard live context */
                            <>
                                {/* Current Question */}
                                <div className="glass-panel rounded-3xl p-6 border border-white/5 relative overflow-hidden">
                                    <div className="absolute top-0 right-0 p-4 opacity-10">
                                        <MessageSquare size={64} />
                                    </div>
                                    <h3 className="text-xs font-semibold uppercase tracking-widest text-brand-fg/50 mb-3">Live Question</h3>
                                    <p className="text-xl text-white font-medium leading-relaxed relative z-10">{question || "Waiting for question selection..."}</p>
                                </div>

                                {/* Live Transcript Stream */}
                                <div className="flex-1 glass-panel rounded-3xl border border-white/5 overflow-hidden flex flex-col relative">
                                    <div className="p-4 border-b border-white/5 bg-white/5 flex items-center justify-between">
                                        <h3 className="text-xs font-semibold uppercase tracking-widest text-brand-fg/50">Live Transcript</h3>
                                        <div className="flex gap-2 text-[10px] font-mono text-brand-fg/40">
                                            <span className="flex items-center gap-1"><CheckCircle2 size={10} className="text-accent-green"/> Finalized</span>
                                        </div>
                                    </div>
                                    
                                    <div className="flex-1 p-6 overflow-y-auto font-sans text-brand-fg/80 leading-relaxed text-sm space-y-4">
                                        {liveTranscriptText.map((t, idx) => (
                                            <p key={idx} className={t.role === "candidate" || t.role === "user" ? "text-white" : ""}>
                                                <strong>{t.role === "candidate" || t.role === "user" ? "Candidate" : "AI"}:</strong> {t.text}
                                            </p>
                                        ))}
                                        {liveTranscriptText.length === 0 && (
                                            <p className="text-brand-fg/40 italic text-center pt-10">Waiting for candidate to start speaking...</p>
                                        )}
                                    </div>
                                    <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-brand-bg/80 to-transparent pointer-events-none" />
                                </div>
                            </>
                        )}
                    </div>

                    {/* Right Column: Event Timeline */}
                    <div className="lg:col-span-3 glass-panel rounded-3xl border border-white/5 flex flex-col overflow-hidden">
                        <div className="p-5 border-b border-white/5 flex items-center gap-2">
                            <Terminal size={18} className="text-accent-green" />
                            <h3 className="text-sm font-semibold uppercase tracking-widest text-brand-fg/80">Event Stream</h3>
                        </div>
                        
                        <div className="flex-1 p-5 overflow-y-auto space-y-4">
                            {events.map((evt, i) => (
                                <div key={i} className="flex gap-3 relative">
                                    {i !== events.length - 1 && (
                                        <div className="absolute left-[15px] top-8 bottom-[-16px] w-[2px] bg-white/5" />
                                    )}
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 z-10 border ${
                                        evt.alert ? 'bg-red-500/20 border-red-500/30 text-red-400' :
                                        evt.type === 'ai' ? 'bg-blue-500/20 border-blue-500/30 text-blue-400' :
                                        'bg-white/10 border-white/20 text-brand-fg/60'
                                    }`}>
                                        {evt.alert ? <ShieldAlert size={14} /> : <Activity size={14} />}
                                    </div>
                                    <div className="pt-1 flex-1">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="font-mono text-[10px] text-brand-fg/40">{evt.time}</span>
                                            <span className="text-[10px] uppercase tracking-wider text-brand-fg/60">{evt.type}</span>
                                        </div>
                                        <p className={`text-xs ${evt.alert ? 'text-red-300' : 'text-brand-fg/80'}`}>
                                            {evt.msg}
                                        </p>
                                    </div>
                                </div>
                            ))}
                            {events.length === 0 && (
                                <p className="text-brand-fg/40 text-xs italic text-center pt-10">No live events recorded yet.</p>
                            )}
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
}
