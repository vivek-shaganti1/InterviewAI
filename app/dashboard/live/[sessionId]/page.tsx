"use client";

import { useState, useEffect, use } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Activity, ShieldAlert, CheckCircle2, MessageSquare, Terminal, Eye, BrainCircuit, HeartPulse, Clock, PlayCircle, Lock, Code } from "lucide-react";
import { getLatestSessionStateAction } from "@/app/interview/actions/sync";

export default function LiveCommandCenter({ params }: { params: Promise<{ sessionId: string }> }) {
    const { sessionId } = use(params);
    const [elapsed, setElapsed] = useState(0);
    const [isDemo, setIsDemo] = useState(true);

    const mockEvents = [
        { time: "00:01", type: "system", msg: "Connecting to candidate...", alert: false },
        { time: "00:05", type: "system", msg: "Interview started. AI initializing context...", alert: false },
        { time: "00:15", type: "ai", msg: "Candidate explaining previous experience at Google.", alert: false },
        { time: "00:35", type: "ai", msg: "Deep dive into system design of distributed cache.", alert: false },
        { time: "00:45", type: "system", msg: "High latency detected in candidate's video feed.", alert: true },
        { time: "01:00", type: "ai", msg: "Candidate struggling with consistency models. Prompting for clarification.", alert: false },
        { time: "01:20", type: "telemetry", msg: "Candidate looking away from screen frequently.", alert: true }
    ];

    const [events, setEvents] = useState<typeof mockEvents>([]);
    
    // Live Stats
    const [confidence, setConfidence] = useState(85);
    const [focus, setFocus] = useState(90);
    const [cheating, setCheating] = useState(5);
    const [phase, setPhase] = useState("TECHNICAL");
    const [question, setQuestion] = useState("Can you design a scalable microservices architecture for a ride-sharing app?");
    const [liveTranscriptText, setLiveTranscriptText] = useState<Array<{role: string, text: string}>>([]);

    // Poll live state from DB
    useEffect(() => {
        const fetchState = async () => {
            try {
                const res = await getLatestSessionStateAction(sessionId);
                if (res.success && res.data) {
                    setIsDemo(false);
                    const state = res.data as any;
                    setConfidence(state.overallConfidence ?? 85);
                    setFocus(state.visualFocus ?? 90);
                    setCheating(state.suspicionIndex ?? 5);
                    setPhase(state.phase ?? "TECHNICAL");
                    setQuestion(state.question ?? "");
                    if (state.transcript && Array.isArray(state.transcript)) {
                        setLiveTranscriptText(state.transcript);
                    }
                    // Generate event stream from telemetry history if any
                    const timeStr = `${Math.floor(elapsed / 60).toString().padStart(2, '0')}:${(elapsed % 60).toString().padStart(2, '0')}`;
                    
                    setEvents(prev => {
                        const newEvent = {
                            time: timeStr,
                            type: state.cheatingRisk === "High" ? "telemetry" : "system",
                            msg: state.cheatingRisk === "High" ? "Candidate looking away from screen frequently." : `State synced. Phase: ${state.phase}`,
                            alert: state.cheatingRisk === "High"
                        };
                        // Prevent duplicates
                        if (prev.length > 0 && prev[0].msg === newEvent.msg) return prev;
                        return [newEvent, ...prev].slice(0, 10);
                    });
                }
            } catch (err) {
                console.error("Failed to fetch live monitoring state:", err);
            }
        };

        fetchState();
        const poll = setInterval(fetchState, 3000);
        return () => clearInterval(poll);
    }, [sessionId, elapsed]);

    // Simulate Live Timeline Feed (Only used when isDemo is true)
    useEffect(() => {
        const interval = setInterval(() => {
            setElapsed(prev => prev + 1);
        }, 1000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        if (!isDemo) return;
        if (elapsed > 0 && elapsed % 5 === 0 && events.length < mockEvents.length) {
            setEvents(prev => [mockEvents[prev.length], ...prev]);
            
            // Randomize stats to look "live"
            setFocus(prev => Math.min(100, Math.max(0, prev + (Math.random() > 0.5 ? 2 : -2))));
            setConfidence(prev => Math.min(100, Math.max(0, prev + (Math.random() > 0.5 ? 1 : -1))));
            
            // Spike cheating risk on specific events
            if (mockEvents[events.length]?.alert) {
                setCheating(75);
            } else {
                setCheating(prev => Math.max(5, prev - 10));
            }
        }
    }, [elapsed, events.length, isDemo]);

    const formatTime = (seconds: number) => {
        const m = Math.floor(seconds / 60).toString().padStart(2, '0');
        const s = (seconds % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    };

    return (
        <div className="min-h-screen bg-brand-bg text-brand-fg p-6 font-sans">
            <div className="max-w-[1400px] mx-auto space-y-6">
                
                {/* Header */}
                <div className="flex justify-between items-center bg-black/40 p-4 rounded-3xl border border-white/5">
                    <div className="flex items-center gap-4">
                        <div className="relative flex h-4 w-4">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-4 w-4 bg-red-500"></span>
                        </div>
                        <div>
                            <h1 className="text-xl font-bold tracking-tight text-white">Live Monitoring</h1>
                            <p className="text-xs text-brand-fg/50 font-mono">Session: {sessionId}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-6">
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

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-140px)] min-h-[600px]">
                    
                    {/* Left Column: Webcam & Telemetry */}
                    <div className="lg:col-span-3 space-y-6 flex flex-col">
                        
                        {/* Webcam Feed Placeholder */}
                        <div className="relative w-full aspect-video bg-black/60 rounded-3xl border border-white/10 overflow-hidden flex flex-col items-center justify-center">
                            <Lock size={32} className="text-white/20 mb-2" />
                            <span className="text-xs text-white/40 uppercase tracking-widest">Encrypted Stream</span>
                            
                            {/* Overlay Stats */}
                            <div className="absolute top-3 left-3 bg-black/60 px-2 py-1 rounded text-[10px] font-mono text-accent-green border border-white/5 flex items-center gap-1">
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
                                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-2">
                                    <ShieldAlert size={16} className="text-red-500 shrink-0 mt-0.5" />
                                    <p className="text-xs text-red-200">High cheating risk detected. Candidate is looking away frequently while answering.</p>
                                </motion.div>
                            )}
                        </div>
                    </div>

                    {/* Middle Column: Current Context */}
                    <div className="lg:col-span-6 space-y-6 flex flex-col">
                        
                        {/* Current Question */}
                        <div className="glass-panel rounded-3xl p-6 border border-white/5 relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-4 opacity-10">
                                <MessageSquare size={64} />
                            </div>
                            <h3 className="text-xs font-semibold uppercase tracking-widest text-brand-fg/50 mb-3">Live Question</h3>
                            <p className="text-xl text-white font-medium leading-relaxed relative z-10">{question}</p>
                        </div>

                        {/* Live Transcript Stream */}
                        <div className="flex-1 glass-panel rounded-3xl border border-white/5 overflow-hidden flex flex-col relative">
                            <div className="p-4 border-b border-white/5 bg-white/5 flex items-center justify-between">
                                <h3 className="text-xs font-semibold uppercase tracking-widest text-brand-fg/50">Live Transcript</h3>
                                <div className="flex gap-2 text-[10px] font-mono text-brand-fg/40">
                                    <span className="flex items-center gap-1"><CheckCircle2 size={10} className="text-accent-green"/> Finalized</span>
                                    <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"/> Listening</span>
                                </div>
                            </div>
                            
                            <div className="flex-1 p-6 overflow-y-auto font-sans text-brand-fg/80 leading-relaxed text-sm space-y-4">
                                {isDemo ? (
                                    <>
                                        <p><strong>AI:</strong> Welcome! Let's start with a warm-up. Can you walk me through your experience at Amazon?</p>
                                        <p><strong>Candidate:</strong> Sure. At Amazon I worked on the Prime Video backend, focusing on scalable microservices in Go and DynamoDB...</p>
                                        <p><strong>AI:</strong> That's impressive. How did you handle partition key hotspots in DynamoDB?</p>
                                        <p className="text-white"><strong>Candidate:</strong> We implemented a write-sharding strategy... <span className="text-brand-fg/40 animate-pulse">actually, wait, let me rephrase that...</span></p>
                                    </>
                                ) : (
                                    liveTranscriptText.map((t, idx) => (
                                        <p key={idx} className={t.role === "candidate" || t.role === "user" ? "text-white" : ""}>
                                            <strong>{t.role === "candidate" || t.role === "user" ? "Candidate" : "AI"}:</strong> {t.text}
                                        </p>
                                    ))
                                )}
                                {!isDemo && liveTranscriptText.length === 0 && (
                                    <p className="text-brand-fg/40 italic">Waiting for interview conversation to begin...</p>
                                )}
                            </div>
                            
                            {/* Gradient Fade */}
                            <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-brand-bg/80 to-transparent pointer-events-none" />
                        </div>
                    </div>

                    {/* Right Column: Event Timeline */}
                    <div className="lg:col-span-3 glass-panel rounded-3xl border border-white/5 flex flex-col overflow-hidden">
                        <div className="p-5 border-b border-white/5 flex items-center gap-2">
                            <Terminal size={18} className="text-accent-green" />
                            <h3 className="text-sm font-semibold uppercase tracking-widest text-brand-fg/80">Event Stream</h3>
                        </div>
                        
                        <div className="flex-1 p-5 overflow-y-auto">
                            <div className="space-y-4">
                                <AnimatePresence initial={false}>
                                    {events.map((evt, i) => (
                                        <motion.div 
                                            key={i}
                                            initial={{ opacity: 0, x: 20 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            className="flex gap-3 relative"
                                        >
                                            {/* Timeline Line */}
                                            {i !== events.length - 1 && (
                                                <div className="absolute left-[15px] top-8 bottom-[-16px] w-[2px] bg-white/5" />
                                            )}
                                            
                                            {/* Icon */}
                                            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 z-10 border ${
                                                evt.alert ? 'bg-red-500/20 border-red-500/30 text-red-400' :
                                                evt.type === 'ai' ? 'bg-blue-500/20 border-blue-500/30 text-blue-400' :
                                                evt.type === 'code' ? 'bg-purple-500/20 border-purple-500/30 text-purple-400' :
                                                'bg-white/10 border-white/20 text-brand-fg/60'
                                            }`}>
                                                {evt.alert ? <ShieldAlert size={14} /> :
                                                 evt.type === 'ai' ? <BrainCircuit size={14} /> :
                                                 evt.type === 'code' ? <Code size={14} /> :
                                                 <Activity size={14} />}
                                            </div>
                                            
                                            {/* Content */}
                                            <div className="pt-1 flex-1">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className="font-mono text-[10px] text-brand-fg/40">{evt.time}</span>
                                                    <span className="text-[10px] uppercase tracking-wider text-brand-fg/60">{evt.type}</span>
                                                </div>
                                                <p className={`text-xs ${evt.alert ? 'text-red-300' : 'text-brand-fg/80'}`}>
                                                    {evt.msg}
                                                </p>
                                            </div>
                                        </motion.div>
                                    ))}
                                </AnimatePresence>
                                
                                {events.length === 0 && (
                                    <div className="text-center p-8 text-brand-fg/40 text-sm">
                                        Waiting for events...
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
}
