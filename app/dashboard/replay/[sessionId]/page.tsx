"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Play, Pause, SkipBack, SkipForward, Activity, ShieldAlert, Code, BrainCircuit, Mic, BookmarkPlus, Loader2 } from "lucide-react";
import { use } from "react";
import { getSessionNotes, addCandidateNote } from "@/app/enterprise/actions/notes";
import { RecruiterNoteData, TelemetryData } from "@/lib/db/interfaces/database.interface";
import { getReplaySessionAction } from "@/app/actions/replay";
import { BackButton } from "@/components/ui/BackButton";
import { ATTENTION_EVENT_LABELS, NOT_MEASURED } from "@/lib/reporting/metrics";

/** A camera reading older than this says nothing about the current moment. */
const FOCUS_READING_MAX_AGE_SECONDS = 30;

export default function ReplayEnginePage({ params }: { params: Promise<{ sessionId: string }> }) {
    const { sessionId } = use(params);
    const [playing, setPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0); // in seconds
    const [notes, setNotes] = useState<RecruiterNoteData[]>([]);
    const [isAddingNote, setIsAddingNote] = useState(false);
    const [noteContent, setNoteContent] = useState("");

    // Database state
    const [loading, setLoading] = useState(true);
    const [sessionData, setSessionData] = useState<any>(null);
    const [candidateData, setCandidateData] = useState<any>(null);
    const [telemetry, setTelemetry] = useState<any[]>([]);
    const [evaluations, setEvaluations] = useState<any[]>([]);
    const [dbEvents, setDbEvents] = useState<any[]>([]);
    const [codingAttempts, setCodingAttempts] = useState<any[]>([]);
    const [hiringDecision, setHiringDecision] = useState<any>(null);

    useEffect(() => {
        setLoading(true);
        getReplaySessionAction(sessionId).then((res) => {
            if (res.success && res.session) {
                setSessionData(res.session);
                setCandidateData(res.candidate);
                setTelemetry(res.telemetry || []);
                setEvaluations(res.evaluations || []);
                setDbEvents(res.events || []);
                setCodingAttempts(res.coding || []);
                setHiringDecision(res.decision);
            }
            setLoading(false);
        });

        getSessionNotes(sessionId).then((res) => {
            if (res.data) setNotes(res.data);
        });
    }, [sessionId]);

    // Handle playback timer
    useEffect(() => {
        let interval: NodeJS.Timeout | null = null;
        if (playing) {
            interval = setInterval(() => {
                setCurrentTime((prev) => {
                    if (prev >= maxTime) {
                        setPlaying(false);
                        return maxTime;
                    }
                    return prev + 1;
                });
            }, 1000);
        }
        return () => {
            if (interval) clearInterval(interval);
        };
    }, [playing]);

    const handleAddNote = async (e: React.FormEvent) => {
        e.preventDefault();
        const fd = new FormData();
        // NOTE: getReplaySessionAction does not return the candidate id, so this
        // still sends the session id. See report item for app/actions/replay.ts.
        fd.append('candidateId', candidateData?.id || sessionId);
        fd.append('content', noteContent);
        fd.append('timestamp', currentTime.toString());
        fd.append('type', 'general');

        const res = await addCandidateNote(fd);
        if (res.data) {
            setNotes([res.data, ...notes]);
            setNoteContent("");
            setIsAddingNote(false);
        }
    };

    // Replay events are written as SECONDS ELAPSED SINCE session.startedAt.
    // Historic rows (and any writer that still emits an absolute epoch) are
    // normalised here so the scrubber never renders markers off-screen.
    const sessionStartMs = sessionData?.startedAt ? new Date(sessionData.startedAt).getTime() : null;

    const toRelativeSeconds = (raw: any): number => {
        const value = Number(raw) || 0;
        if (value < 10_000_000) return Math.max(0, Math.floor(value)); // already relative
        const epochMs = value > 100_000_000_000 ? value : value * 1000; // sec vs ms epoch
        if (!sessionStartMs) return 0;
        return Math.max(0, Math.floor((epochMs - sessionStartMs) / 1000));
    };

    const replayEvents = dbEvents.map(e => {
        const timeSec = toRelativeSeconds(e.eventTimestamp);
        
        let type = "system";
        if (e.eventType.includes("switch") || e.eventType.includes("exit") || e.eventType.includes("copy") || e.eventType.includes("paste") || e.eventType in ATTENTION_EVENT_LABELS) {
            type = "telemetry";
        } else if (e.eventType.includes("code") || e.eventType.includes("coding")) {
            type = "code";
        } else if (e.eventType.includes("question") || e.eventType.includes("answer") || e.eventType.includes("evaluation")) {
            type = "ai";
        }
        
        return {
            time: timeSec,
            timestamp: `${Math.floor(timeSec / 60)}:${(timeSec % 60).toString().padStart(2, '0')}`,
            type,
            eventType: e.eventType,
            msg: ATTENTION_EVENT_LABELS[e.eventType] || e.metadata?.message || e.eventType.replace(/_/g, ' '),
            alert: type === "telemetry" || e.eventType.includes("exit") || e.eventType.includes("warning"),
            highlight: e.eventType.includes("completed") || e.eventType.includes("started")
        };
    }).sort((a, b) => a.time - b.time);

    // The timeline runs for the real session duration, not a hardcoded 10 minutes.
    const measuredDuration =
        sessionStartMs && sessionData?.completedAt
            ? Math.floor((new Date(sessionData.completedAt).getTime() - sessionStartMs) / 1000)
            : 0;
    const lastEventTime = replayEvents.length > 0 ? replayEvents[replayEvents.length - 1].time : 0;
    const maxTime = Math.max(60, measuredDuration, lastEventTime + 30);

    // Calculate visible events based on scrub time
    const visibleEvents = replayEvents.filter(e => e.time <= currentTime);
    
    // Seconds into the interview for a stored row, or null when it has no usable time.
    const secondsOf = (raw: unknown): number | null => {
        if (!raw || sessionStartMs === null) return null;
        const seconds = (new Date(raw as string).getTime() - sessionStartMs) / 1000;
        return Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
    };
    const latestAt = <T,>(rows: T[], timeOf: (row: T) => unknown): { row: T; seconds: number } | null => {
        let best: { row: T; seconds: number } | null = null;
        for (const row of rows) {
            const seconds = secondsOf(timeOf(row));
            if (seconds !== null && seconds <= currentTime && (!best || seconds >= best.seconds)) best = { row, seconds };
        }
        return best;
    };

    // Focus at the scrub position, only if the camera took a reading around then.
    const reading = latestAt(telemetry, (t) => t.timestamp);
    const focus: number | null =
        reading && currentTime - reading.seconds <= FOCUS_READING_MAX_AGE_SECONDS && typeof reading.row.focusScore === "number"
            ? reading.row.focusScore
            : null;
    const lookedAway = visibleEvents.filter((e) => e.eventType === "gaze_away_sustained");
    const lastLookedAway = lookedAway[lookedAway.length - 1];

    // The answer submitted most recently at the scrub position. Without stored
    // times the answers are listed instead of being placed at a guessed moment.
    const answersTimed = evaluations.length > 0 && evaluations.every((e) => secondsOf(e.createdAt) !== null);
    const currentAnswer = answersTimed ? latestAt(evaluations, (e) => e.createdAt)?.row : null;
    const shownAnswers = answersTimed ? (currentAnswer ? [currentAnswer] : []) : evaluations;

    const attempt = latestAt(codingAttempts, (c) => c.createdAt)?.row ?? null;

    if (loading) {
        return (
            <div className="min-h-screen bg-brand-bg text-brand-fg flex items-center justify-center">
                <div className="text-center space-y-4">
                    <Loader2 className="w-12 h-12 animate-spin text-accent-green mx-auto" />
                    <p className="text-sm font-mono tracking-widest text-brand-fg/70">DECRYPTING REPLAY TIMELINE...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-brand-bg text-brand-fg p-6 font-sans flex flex-col">
            <div className="max-w-[1400px] mx-auto w-full flex-1 flex flex-col space-y-6">
                <BackButton fallbackRoute="/enterprise/dashboard" className="mb-4" />
                {/* Header */}
                <div className="flex justify-between items-center bg-black/40 p-5 rounded-3xl border border-white/5">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-3">
                            Interview Replay Engine - {candidateData?.fullName || "Unknown candidate"}
                            <span className="px-3 py-1 rounded-full bg-accent-green/20 text-accent-green text-xs font-mono tracking-widest uppercase">Archive</span>
                        </h1>
                        <p className="text-xs text-brand-fg/50 font-mono mt-1">Session: {sessionId} ({sessionData?.roleAppliedFor || "Role not recorded"})</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 min-h-[500px]">
                    
                    {/* Left: Video & Playback Controls */}
                    <div className="lg:col-span-8 flex flex-col gap-6">
                        
                        {/* Video Frame */}
                        <div className="flex-1 bg-black/60 rounded-3xl border border-white/10 relative overflow-hidden flex flex-col min-h-[350px]">
                            <div className="absolute top-4 right-4 bg-black/80 px-3 py-1.5 rounded text-xs font-mono text-white border border-white/10 z-10">
                                {Math.floor(currentTime/60).toString().padStart(2, '0')}:{(currentTime%60).toString().padStart(2, '0')} / {Math.floor(maxTime/60).toString().padStart(2, '0')}:{(maxTime%60).toString().padStart(2, '0')}
                            </div>
                            
                            {/* Main Display Area (Split into Webcam/Audio and Code Editor) */}
                            <div className="flex-1 flex flex-col md:flex-row w-full h-full min-h-[300px]">
                                {/* Webcam Simulator with audio transcript sync */}
                                <div className="w-full md:w-1/2 border-b md:border-b-0 md:border-r border-white/10 flex flex-col bg-black/40 p-6 relative justify-between">
                                    <div className="flex justify-between items-start">
                                        <span className="text-[10px] text-accent-green bg-accent-green/10 border border-accent-green/20 px-2 py-0.5 rounded font-mono uppercase tracking-widest">Candidate</span>
                                        <Mic size={18} className="text-white/40 animate-pulse" />
                                    </div>
                                    <div className="my-8 flex items-center justify-center flex-1">
                                        <div className="w-24 h-24 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/20">
                                            {candidateData?.fullName?.split(" ").map((n: string) => n[0]).join("") || "?"}
                                        </div>
                                    </div>
                                    <div className="text-xs font-mono text-brand-fg/70 bg-black/60 p-4 rounded-xl border border-white/5 space-y-2">
                                        <div className="text-[9px] uppercase tracking-widest text-brand-fg/40 font-bold">
                                            {answersTimed ? "Latest submitted answer" : "Submitted answers"}
                                        </div>
                                        <div className="max-h-[160px] overflow-y-auto space-y-3 font-sans">
                                            {shownAnswers.length === 0 && (
                                                <div className="text-brand-fg/50 italic">
                                                    {evaluations.length === 0 ? "No answers were recorded in this session." : "No answer submitted yet at this point."}
                                                </div>
                                            )}
                                            {shownAnswers.map((e, i) => (
                                                <div key={i}>
                                                    <div className="text-brand-fg/50">{e.question}</div>
                                                    <div className="text-white italic">&ldquo;{e.answer}&rdquo;</div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* Code Editor Simulator */}
                                <div className="w-full md:w-1/2 bg-[#1b1c24] p-6 text-xs font-mono text-gray-300 relative flex flex-col justify-between">
                                    <div className="flex justify-between items-center border-b border-white/5 pb-2 mb-4">
                                        <span className="text-[10px] text-purple-400 font-bold uppercase tracking-widest">Coding Sandbox{attempt ? ` (${attempt.language})` : ""}</span>
                                        <span className="w-2 h-2 rounded-full bg-purple-500 animate-pulse" />
                                    </div>
                                    
                                    <div className="flex-1 overflow-y-auto max-h-[220px] font-mono leading-relaxed text-gray-200">
                                        {attempt ? (
                                            <pre className="whitespace-pre-wrap">{attempt.sourceCode}</pre>
                                        ) : (
                                            <div className="flex items-center justify-center h-full text-brand-fg/20 italic">
                                                {codingAttempts.length > 0 ? "No code submitted yet at this point." : "No code was submitted in this session."}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Scrub Bar & Controls */}
                        <div className="glass-panel p-6 rounded-3xl border border-white/5 space-y-6">
                            
                            {/* Scrubber */}
                            <div className="relative pt-4 pb-2">
                                <input 
                                    type="range" 
                                    min="0" 
                                    max={maxTime} 
                                    value={currentTime} 
                                    onChange={(e) => {
                                        setCurrentTime(Number(e.target.value));
                                        setPlaying(false);
                                    }}
                                    className="w-full absolute top-4 z-20 opacity-0 cursor-pointer h-8 -mt-4"
                                />
                                
                                <div className="h-2 w-full bg-white/5 rounded-full relative overflow-hidden">
                                    <div className="absolute top-0 left-0 bottom-0 bg-accent-green" style={{ width: `${(currentTime/maxTime)*100}%` }} />
                                </div>
                                
                                {/* Event Markers on Scrubber */}
                                {replayEvents.map((evt, i) => (
                                    <div 
                                        key={i} 
                                        className={`absolute top-3.5 w-3 h-3 rounded-full -ml-1.5 border-2 border-black z-10 pointer-events-none ${
                                            evt.type === 'telemetry' ? 'bg-amber-500' :
                                            evt.type === 'code' ? 'bg-purple-500' :
                                            evt.type === 'ai' ? 'bg-blue-500' : 'bg-brand-fg/50'
                                        }`}
                                        style={{ left: `${(evt.time/maxTime)*100}%` }}
                                        title={evt.msg}
                                    />
                                ))}
                            </div>

                            <div className="flex items-center justify-between">
                                <div className="flex gap-2">
                                    <button onClick={() => setCurrentTime(Math.max(0, currentTime - 15))} className="p-3 bg-white/5 hover:bg-white/10 rounded-full transition text-brand-fg/70">
                                        <SkipBack size={20} />
                                    </button>
                                    <button 
                                        onClick={() => {
                                            setPlaying(!playing);
                                            if (!playing && currentTime >= maxTime) setCurrentTime(0);
                                        }} 
                                        className="p-3 bg-accent-green text-black hover:bg-accent-green/90 rounded-full transition shadow-[0_0_15px_rgba(34,197,94,0.3)]"
                                    >
                                        {playing ? <Pause size={24} /> : <Play size={24} className="ml-1" />}
                                    </button>
                                    <button onClick={() => setCurrentTime(Math.min(maxTime, currentTime + 15))} className="p-3 bg-white/5 hover:bg-white/10 rounded-full transition text-brand-fg/70">
                                        <SkipForward size={20} />
                                    </button>
                                </div>

                                <div className="flex gap-4">
                                    <div className="text-right">
                                        <div className="text-[10px] uppercase text-brand-fg/50 tracking-widest mb-1">Looked Away</div>
                                        <div className="font-mono text-lg text-white">
                                            {lastLookedAway ? `${lookedAway.length}x, last ${lastLookedAway.timestamp}` : telemetry.length > 0 ? "None so far" : NOT_MEASURED}
                                        </div>
                                    </div>
                                    <div className="h-10 w-[1px] bg-white/10" />
                                    <div className="text-right">
                                        <div className="text-[10px] uppercase text-brand-fg/50 tracking-widest mb-1">Focus</div>
                                        <div className={`font-mono text-lg ${focus !== null && focus < 50 ? 'text-amber-500' : 'text-white'}`}>{focus === null ? NOT_MEASURED : `${focus.toFixed(0)}%`}</div>
                                    </div>
                                </div>
                            </div>
                        </div>

                    </div>

                    {/* Right: Replay Timeline */}
                    <div className="lg:col-span-4 glass-panel rounded-3xl border border-white/5 flex flex-col overflow-hidden">
                        <div className="p-5 border-b border-white/5 bg-black/40 flex justify-between items-center">
                            <h3 className="text-sm font-semibold uppercase tracking-widest text-brand-fg/80">Event Timeline</h3>
                            <button 
                                onClick={() => setIsAddingNote(!isAddingNote)}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent-green/10 text-accent-green text-[10px] font-bold uppercase tracking-widest hover:bg-accent-green/20 transition-colors"
                            >
                                <BookmarkPlus size={12} /> {isAddingNote ? 'Cancel' : 'Add Note'}
                            </button>
                        </div>
                        
                        <div className="flex-1 p-5 overflow-y-auto space-y-6">
                            
                            {isAddingNote && (
                                <form onSubmit={handleAddNote} className="mb-6 p-4 bg-black/40 border border-white/10 rounded-2xl flex flex-col gap-3">
                                    <textarea 
                                        value={noteContent}
                                        onChange={(e) => setNoteContent(e.target.value)}
                                        placeholder="Add observation..."
                                        className="w-full bg-transparent border border-white/10 rounded-lg p-3 text-sm text-white focus:outline-none focus:border-accent-green/50 resize-none h-20"
                                        required
                                    />
                                    <div className="flex justify-between items-center">
                                        <span className="text-xs text-brand-fg/50 font-mono">Timestamp: {Math.floor(currentTime/60)}:{(currentTime%60).toString().padStart(2, '0')}</span>
                                        <button type="submit" className="px-4 py-2 bg-accent-green text-black text-xs font-bold rounded-lg hover:bg-accent-green/90 transition-colors">
                                            Save Note
                                        </button>
                                    </div>
                                </form>
                            )}

                            {notes.map((note) => (
                                <motion.div key={note.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="p-4 bg-brand-fg/[0.03] border border-brand-fg/10 rounded-2xl">
                                    <div className="flex items-center justify-between mb-2">
                                        <div className="flex items-center gap-2">
                                            <div className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center text-[8px] font-bold">{note.authorInitials || 'R'}</div>
                                            <span className="text-xs font-bold">{note.authorName || 'Recruiter'}</span>
                                        </div>
                                        {note.timestamp !== null && (
                                            <span className="text-[10px] text-brand-fg/40 font-mono">@ {Math.floor(note.timestamp/60)}:{(note.timestamp%60).toString().padStart(2, '0')}</span>
                                        )}
                                    </div>
                                    <p className="text-xs text-brand-fg/70 whitespace-pre-wrap">{note.content}</p>
                                </motion.div>
                            ))}

                            {visibleEvents.length === 0 ? (
                                <div className="text-center text-xs text-brand-fg/30 py-8 font-mono">
                                    No timeline events recorded.
                                </div>
                            ) : (
                                visibleEvents.map((evt, i) => (
                                    <motion.div 
                                        key={i}
                                        initial={{ opacity: 0, x: -10 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        className="flex gap-4 relative"
                                    >
                                        {i !== visibleEvents.length - 1 && (
                                            <div className="absolute left-[19px] top-10 bottom-[-24px] w-[2px] bg-white/5" />
                                        )}
                                        
                                        <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 z-10 border-2 ${
                                            evt.type === 'telemetry' ? 'bg-amber-500/10 border-amber-500/30 text-amber-500' :
                                            evt.type === 'code' ? 'bg-purple-500/10 border-purple-500/30 text-purple-400' :
                                            evt.type === 'ai' ? 'bg-blue-500/10 border-blue-500/30 text-blue-400' :
                                            'bg-white/5 border-white/10 text-brand-fg/50'
                                        }`}>
                                            {evt.type === 'telemetry' ? <ShieldAlert size={16} /> :
                                             evt.type === 'code' ? <Code size={16} /> :
                                             evt.type === 'ai' ? <BrainCircuit size={16} /> :
                                             <Activity size={16} />}
                                        </div>
                                        
                                        <div className="pt-1.5 flex-1">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="font-mono text-xs font-bold text-white">{evt.timestamp}</span>
                                                <span className="text-[10px] uppercase tracking-wider text-brand-fg/50 bg-white/5 px-2 py-0.5 rounded">{evt.type}</span>
                                            </div>
                                            <p className="text-sm text-brand-fg/80 leading-relaxed mt-2">{evt.msg}</p>
                                        </div>
                                    </motion.div>
                                ))
                            )}
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
}
