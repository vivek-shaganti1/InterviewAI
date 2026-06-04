"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Play, Pause, SkipBack, SkipForward, FastForward, Activity, ShieldAlert, Code, BrainCircuit, Mic, BookmarkPlus } from "lucide-react";
import { use } from "react";
import { getSessionNotes, addCandidateNote } from "@/app/enterprise/actions/notes";
import { getSessionTelemetry } from "@/app/enterprise/actions/telemetry";
import { RecruiterNoteData, TelemetryData } from "@/lib/db/interfaces/database.interface";

export default function ReplayEnginePage({ params }: { params: Promise<{ sessionId: string }> }) {
    const { sessionId } = use(params);
    const [playing, setPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0); // in seconds
    const maxTime = 600; // 10 minutes
    const [notes, setNotes] = useState<RecruiterNoteData[]>([]);
    const [isAddingNote, setIsAddingNote] = useState(false);
    const [noteContent, setNoteContent] = useState("");
    const [isDemo, setIsDemo] = useState(true);

    useEffect(() => {
        setIsDemo(true);
    }, []);

    const replayEvents = isDemo ? [
        { time: 0, timestamp: "12:01", type: "system", msg: "Interview Initialized" },
        { time: 120, timestamp: "12:03", type: "ai", msg: "Strong React Reasoning. Deep understanding demonstrated.", highlight: true },
        { time: 240, timestamp: "12:05", type: "telemetry", msg: "Confidence Drop Detected. Voice tone analysis flagged hesitation.", alert: true },
        { time: 300, timestamp: "12:06", type: "telemetry", msg: "Suspicious Eye Drift. Candidate repeatedly looking off-screen.", alert: true },
        { time: 420, timestamp: "12:08", type: "ai", msg: "AI Verification Triggered. Transitioning to Behavioral state." },
        { time: 540, timestamp: "12:10", type: "code", msg: "Excellent System Design Analysis. Handled edge cases perfectly.", highlight: true }
    ] : [];

    const [telemetry, setTelemetry] = useState<TelemetryData[]>([]);

    useEffect(() => {
        getSessionNotes(sessionId).then((res) => {
            if (res.data) setNotes(res.data);
        });
        getSessionTelemetry(sessionId).then((res) => {
            if (res.data) setTelemetry(res.data);
        });
    }, [sessionId]);

    const handleAddNote = async (e: React.FormEvent) => {
        e.preventDefault();
        const fd = new FormData();
        fd.append('candidateId', sessionId); // using sessionId as candidateId for now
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

    // Calculate which events should be visible based on scrub time
    const visibleEvents = replayEvents.filter(e => e.time <= currentTime);
    const currentEvent = visibleEvents.length > 0 ? visibleEvents[visibleEvents.length - 1] : null;
    
    // Deterministic pseudo-random jitter based on time
    const jitter = (t: number) => (Math.sin(t * 0.5) * 3) + (Math.cos(t * 1.2) * 2) + (Math.sin(t * 0.1) * 5);
    
    // Calculate live telemetry based on scrub time (realistic math or real DB data)
    let currentFocus = 0;
    let currentConfidence = 0;

    if (telemetry.length > 0) {
        // Find closest telemetry point
        const closest = [...telemetry].reverse().find(t => {
            const tTime = Math.floor((new Date(t.timestamp).getTime() - new Date(telemetry[0].timestamp).getTime()) / 1000);
            return tTime <= currentTime;
        });
        
        if (closest) {
            currentFocus = closest.focusScore;
            // map stressLevel to confidence (High stress = low confidence)
            currentConfidence = closest.stressLevel === 'High' ? 40 : closest.stressLevel === 'Medium' ? 70 : 90;
        } else {
            currentFocus = telemetry[0].focusScore;
            currentConfidence = telemetry[0].stressLevel === 'High' ? 40 : telemetry[0].stressLevel === 'Medium' ? 70 : 90;
        }
    } else {
        const baseConfidence = 85 - (currentTime > 240 && currentTime < 360 ? 35 : 0) + (currentTime > 480 ? 10 : 0);
        currentConfidence = Math.max(20, Math.min(100, baseConfidence + jitter(currentTime)));
        
        const baseFocus = 92 - (currentTime > 300 && currentTime < 480 ? 55 : 0);
        currentFocus = Math.max(10, Math.min(100, baseFocus + jitter(currentTime + 100)));
    }

    const confidence = currentConfidence;
    const focus = currentFocus;

    return (
        <div className="min-h-screen bg-brand-bg text-brand-fg p-6 font-sans flex flex-col">
            <div className="max-w-[1400px] mx-auto w-full flex-1 flex flex-col space-y-6">
                
                {/* Header */}
                <div className="flex justify-between items-center bg-black/40 p-5 rounded-3xl border border-white/5">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-3">
                            Interview Replay Engine
                            <span className="px-3 py-1 rounded-full bg-accent-green/20 text-accent-green text-xs font-mono tracking-widest uppercase">Archive</span>
                        </h1>
                        <p className="text-xs text-brand-fg/50 font-mono mt-1">Session: {sessionId}</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 min-h-[500px]">
                    
                    {/* Left: Video & Playback Controls */}
                    <div className="lg:col-span-8 flex flex-col gap-6">
                        
                        {/* Video Frame */}
                        <div className="flex-1 bg-black/60 rounded-3xl border border-white/10 relative overflow-hidden flex flex-col">
                            <div className="absolute top-4 right-4 bg-black/80 px-3 py-1.5 rounded text-xs font-mono text-white border border-white/10 z-10">
                                {Math.floor(currentTime/60).toString().padStart(2, '0')}:{(currentTime%60).toString().padStart(2, '0')} / 10:00
                            </div>
                            
                            {/* Main Display Area (Split into Webcam and Code) */}
                            <div className="flex-1 flex w-full">
                                <div className="w-1/2 border-r border-white/10 flex items-center justify-center bg-black/40 relative">
                                    <Mic size={48} className="text-white/10" />
                                    <div className="absolute bottom-4 left-4 right-4 text-xs font-mono text-brand-fg/50 bg-black/60 p-2 rounded">
                                        [Audio Transcript Syncing...]
                                    </div>
                                </div>
                                <div className="w-1/2 bg-[#1e1e1e] p-4 text-xs font-mono text-gray-300 relative">
                                    {currentTime > 300 ? (
                                        <div className="space-y-1">
                                            <div className="text-purple-400">func <span className="text-blue-400">processOrder</span>() {'{'}</div>
                                            <div className="pl-4 text-brand-fg/40">// Optimizing as requested by AI</div>
                                            <div className="pl-4">return true;</div>
                                            <div>{'}'}</div>
                                        </div>
                                    ) : (
                                        <div className="flex items-center justify-center h-full text-brand-fg/20">Editor Inactive</div>
                                    )}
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
                                        <div className="text-[10px] uppercase text-brand-fg/50 tracking-widest mb-1">Confidence</div>
                                        <div className="font-mono text-lg text-white">{confidence.toFixed(0)}%</div>
                                    </div>
                                    <div className="h-10 w-[1px] bg-white/10" />
                                    <div className="text-right">
                                        <div className="text-[10px] uppercase text-brand-fg/50 tracking-widest mb-1">Focus</div>
                                        <div className={`font-mono text-lg ${focus < 50 ? 'text-amber-500' : 'text-white'}`}>{focus.toFixed(0)}%</div>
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

                            {visibleEvents.map((evt, i) => (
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
                            ))}
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
}
