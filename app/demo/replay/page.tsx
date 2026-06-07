"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
    Play, Pause, SkipBack, SkipForward, Activity, ShieldAlert, 
    Code, BrainCircuit, Mic, User, Sparkles, Terminal, FileCode, CheckCircle2, AlertTriangle, AlertOctagon
} from "lucide-react";
import { getReplaySessionAction } from "@/app/actions/replay";
import toast from "react-hot-toast";
import { MOCK_SCENARIOS } from "./mock-data";

export default function ReplayEnginePage() {
    const [loading, setLoading] = useState(true);
    const [sessionData, setSessionData] = useState<any>(null);
    const [playing, setPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0); // in seconds
    const [selectedScenario, setSelectedScenario] = useState<keyof typeof MOCK_SCENARIOS>("backend");
    const maxTime = 600; // 10 minutes

    useEffect(() => {
        async function loadData() {
            setLoading(true);
            try {
                const res = await getReplaySessionAction();
                if (res.success && res.session) {
                    setSessionData(res);
                } else {
                    // Fallback to local mock data
                    console.log("Database empty or failed, loading mock data");
                    setSessionData(MOCK_SCENARIOS[selectedScenario]);
                }
            } catch (err) {
                console.error("Failed to fetch replay data, falling back to mock", err);
                setSessionData(MOCK_SCENARIOS[selectedScenario]);
            } finally {
                setLoading(false);
            }
        }
        loadData();
    }, [selectedScenario]);

    // Playback loop
    useEffect(() => {
        let interval: any;
        if (playing) {
            interval = setInterval(() => {
                setCurrentTime(prev => {
                    if (prev >= maxTime) {
                        setPlaying(false);
                        return maxTime;
                    }
                    return prev + 2; // Speed up playback a bit for user convenience
                });
            }, 200);
        }
        return () => clearInterval(interval);
    }, [playing]);

    if (loading) {
        return (
            <div className="min-h-screen bg-brand-bg text-brand-fg flex flex-col items-center justify-center p-6">
                <div className="relative">
                    <div className="absolute inset-0 bg-accent-green/20 blur-[50px] rounded-full pointer-events-none animate-pulse" />
                    <Loader2 className="h-12 w-12 animate-spin text-accent-green mb-4" />
                </div>
                <h2 className="text-xl font-bold tracking-widest uppercase font-mono text-white">Loading Interactive Demo...</h2>
                <p className="text-sm text-brand-fg/50 font-mono mt-2 animate-pulse">Initializing simulation matrix...</p>
            </div>
        );
    }

    if (!sessionData) {
        return (
            <div className="min-h-screen bg-brand-bg text-brand-fg flex flex-col items-center justify-center p-6">
                <div className="relative">
                    <div className="absolute inset-0 bg-accent-green/20 blur-[50px] rounded-full pointer-events-none animate-pulse" />
                    <Loader2 className="h-12 w-12 animate-spin text-accent-green mb-4" />
                </div>
                <h2 className="text-xl font-bold tracking-widest uppercase font-mono text-white">Loading Interactive Demo...</h2>
            </div>
        );
    }

    const { candidate, session, telemetry, evaluations, events, coding, consensus, decision } = sessionData;

    // Filter events visible at current playback scrub time
    // Convert current event timestamp relative mapping
    const visibleEvents = events.filter((e: any) => e.eventTimestamp <= (currentTime / maxTime) * 600);
    
    // Determine which code snippet is shown based on current time
    let currentCode = "// Editor Inactive";
    if (coding && coding.length > 0) {
        const step = Math.min(coding.length - 1, Math.floor((currentTime / maxTime) * coding.length));
        currentCode = coding[step]?.sourceCode || currentCode;
    }

    // Telemetry mathematical jitters
    const baseFocus = telemetry[0]?.focusScore || 95;
    const jitter = (t: number) => (Math.sin(t * 0.5) * 2) + (Math.cos(t * 1.2) * 1) + (Math.sin(t * 0.1) * 3);
    
    // Simulate telemetry curves dynamically
    const currentFocus = Math.max(10, Math.min(100, baseFocus - (currentTime > 240 && currentTime < 360 ? 15 : 0) + jitter(currentTime)));
    const currentStress = currentTime > 400 && currentTime < 540 ? "MODERATE" : "LOW";
    const currentGaze = currentTime > 300 && currentTime < 340 ? "OFF-SCREEN" : "LOCKED";

    return (
        <div className="min-h-screen bg-brand-bg text-brand-fg p-6 font-sans flex flex-col">
            <div className="max-w-[1400px] mx-auto w-full flex-1 flex flex-col space-y-6">
                
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-black/40 p-6 rounded-3xl border border-white/5 gap-4">
                    <div>
                        <div className="flex items-center gap-3">
                            <span className="px-3 py-1 rounded-full bg-accent-green/20 text-accent-green text-[10px] font-mono tracking-widest uppercase border border-accent-green/30">
                                Simulated Replay
                            </span>
                            <span className="text-xs text-brand-fg/40 font-mono">ID: {session.id}</span>
                            
                            {/* Scenario Selector */}
                            <select 
                                value={selectedScenario} 
                                onChange={(e) => setSelectedScenario(e.target.value as any)}
                                className="bg-black/60 border border-white/10 text-white text-xs font-mono px-3 py-1 rounded-full outline-none focus:border-accent-green transition-colors"
                            >
                                <option value="backend">Backend Engineer</option>
                                <option value="frontend">Frontend Engineer</option>
                            </select>
                        </div>
                        <h1 className="text-3xl font-black tracking-tight text-white mt-2 flex items-center gap-2">
                            {candidate.fullName} <span className="text-brand-fg/50 font-normal text-lg">/ {session.roleAppliedFor}</span>
                        </h1>
                        <p className="text-xs text-brand-fg/60 mt-1">Email: {candidate.email} • Github: {candidate.github || "N/A"}</p>
                    </div>

                    <div className="flex items-center gap-4 bg-white/[0.02] border border-white/5 px-6 py-3 rounded-2xl">
                        <div className="text-right">
                            <div className="text-[10px] uppercase text-brand-fg/40 tracking-widest mb-0.5">Consensus Score</div>
                            <div className="font-mono text-2xl font-extrabold text-accent-green">{session.overallScore}%</div>
                        </div>
                        <div className="h-8 w-[1px] bg-white/10" />
                        <div className="text-right">
                            <div className="text-[10px] uppercase text-brand-fg/40 tracking-widest mb-0.5">Decision</div>
                            <div className="font-mono text-sm font-extrabold px-3 py-1 bg-accent-green/20 text-accent-green rounded-full mt-1 border border-accent-green/30">
                                {decision?.decision || "STRONG HIRE"}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1">
                    
                    {/* Left: Video, Code & Playback Controls (8 Cols) */}
                    <div className="lg:col-span-8 flex flex-col gap-6">
                        
                        {/* Interactive Replay Sandbox */}
                        <div className="h-[460px] bg-black/60 rounded-3xl border border-white/10 relative overflow-hidden flex">
                            
                            {/* Simulated Video Feed */}
                            <div className="w-1/2 border-r border-white/10 flex flex-col bg-black/40 relative">
                                <div className="absolute top-4 left-4 z-20 flex items-center gap-2">
                                    <span className="h-2.5 w-2.5 bg-red-500 rounded-full animate-pulse" />
                                    <span className="text-[10px] font-mono uppercase tracking-widest text-red-500 bg-red-500/10 px-2 py-0.5 rounded border border-red-500/20">Webcam Feed</span>
                                </div>

                                {/* Dynamic Avatar visualization */}
                                <div className="flex-1 flex flex-col items-center justify-center relative">
                                    <div className="relative">
                                        <div className="absolute inset-0 bg-blue-500/20 blur-[40px] rounded-full" />
                                        <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 border border-white/10 flex items-center justify-center shadow-xl relative z-10">
                                            <User size={40} className="text-white/80" />
                                        </div>
                                    </div>

                                    {/* Waveform graphic */}
                                    <div className="flex items-center gap-1.5 mt-8 h-8">
                                        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                                            <motion.div 
                                                key={i}
                                                animate={playing ? {
                                                    height: [8, i * 4, 8]
                                                } : { height: 8 }}
                                                transition={{
                                                    repeat: Infinity,
                                                    duration: 0.8,
                                                    delay: i * 0.1
                                                }}
                                                className="w-1 bg-blue-500 rounded-full"
                                            />
                                        ))}
                                    </div>
                                    <span className="text-[10px] font-mono text-brand-fg/40 mt-3 uppercase tracking-wider">[Audio Feed Syncing]</span>
                                </div>

                                {/* Active Telemetry HUD overlay */}
                                <div className="absolute bottom-4 left-4 right-4 bg-black/80 backdrop-blur-md border border-white/5 p-4 rounded-2xl grid grid-cols-3 gap-2">
                                    <div>
                                        <div className="text-[8px] uppercase tracking-wider text-brand-fg/40 mb-1">Gaze direction</div>
                                        <div className={`text-xs font-mono font-bold ${currentGaze === "OFF-SCREEN" ? "text-amber-400" : "text-white"}`}>
                                            {currentGaze}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-[8px] uppercase tracking-wider text-brand-fg/40 mb-1">Stress Levels</div>
                                        <div className={`text-xs font-mono font-bold ${currentStress === "MODERATE" ? "text-amber-400" : "text-accent-green"}`}>
                                            {currentStress}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-[8px] uppercase tracking-wider text-brand-fg/40 mb-1">Cheating Risk</div>
                                        <div className="text-xs font-mono font-bold text-accent-green">LOW</div>
                                    </div>
                                </div>
                            </div>
                            
                            {/* Live Code Playback Feed */}
                            <div className="w-1/2 bg-[#10131e] flex flex-col relative">
                                <div className="absolute top-4 left-4 z-20 flex items-center gap-2">
                                    <FileCode size={14} className="text-purple-400" />
                                    <span className="text-[10px] font-mono uppercase tracking-widest text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20">Code sandbox replay</span>
                                </div>

                                <div className="flex-1 p-6 pt-16 font-mono text-xs text-gray-300 overflow-y-auto overflow-x-hidden leading-relaxed">
                                    <pre className="whitespace-pre-wrap select-none text-[11px] text-gray-400">
                                        <code>{currentCode}</code>
                                    </pre>
                                </div>
                            </div>
                        </div>

                        {/* Scrub Bar & Media Controls */}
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
                                {events.map((evt: any, i: number) => {
                                    const relativeTime = (evt.eventTimestamp / 600) * maxTime;
                                    return (
                                        <div 
                                            key={i} 
                                            className={`absolute top-3.5 w-3.5 h-3.5 rounded-full -ml-1.5 border-2 border-black z-10 pointer-events-none ${
                                                evt.eventType === 'telemetry' ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]' :
                                                evt.eventType === 'code' ? 'bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.5)]' :
                                                evt.eventType === 'ai' ? 'bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]' : 'bg-brand-fg/50'
                                            }`}
                                            style={{ left: `${(relativeTime/maxTime)*100}%` }}
                                            title={evt.metadata?.message || "Event"}
                                        />
                                    );
                                })}
                            </div>

                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <button onClick={() => setCurrentTime(Math.max(0, currentTime - 30))} className="p-3 bg-white/5 hover:bg-white/10 rounded-full transition text-brand-fg/70">
                                        <SkipBack size={18} />
                                    </button>
                                    <button 
                                        onClick={() => {
                                            setPlaying(!playing);
                                            if (!playing && currentTime >= maxTime) setCurrentTime(0);
                                        }} 
                                        className="p-3 bg-accent-green text-black hover:bg-accent-green/90 rounded-full transition shadow-[0_0_15px_rgba(34,197,94,0.3)] hover:scale-105 active:scale-95"
                                    >
                                        {playing ? <Pause size={20} /> : <Play size={20} className="ml-0.5" />}
                                    </button>
                                    <button onClick={() => setCurrentTime(Math.min(maxTime, currentTime + 30))} className="p-3 bg-white/5 hover:bg-white/10 rounded-full transition text-brand-fg/70">
                                        <SkipForward size={18} />
                                    </button>

                                    <div className="text-xs font-mono text-brand-fg/40 ml-2">
                                        {Math.floor(currentTime/60).toString().padStart(2, '0')}:{(currentTime%60).toString().padStart(2, '0')} / 10:00
                                    </div>
                                </div>

                                <div className="flex gap-6">
                                    <div className="text-right">
                                        <div className="text-[10px] uppercase text-brand-fg/40 tracking-widest mb-0.5">Biometrics Focus</div>
                                        <div className="font-mono text-lg font-bold text-white">{currentFocus.toFixed(0)}%</div>
                                    </div>
                                    <div className="h-10 w-[1px] bg-white/10" />
                                    <div className="text-right">
                                        <div className="text-[10px] uppercase text-brand-fg/40 tracking-widest mb-0.5">Confidence Metrics</div>
                                        <div className="font-mono text-lg font-bold text-accent-green">HIGH</div>
                                    </div>
                                </div>
                            </div>
                        </div>

                    </div>

                    {/* Right: Replay Timeline & AI Transcripts (4 Cols) */}
                    <div className="lg:col-span-4 flex flex-col gap-6">
                        
                        {/* Event Feed */}
                        <div className="glass-panel rounded-3xl border border-white/5 flex flex-col h-[280px] overflow-hidden">
                            <div className="p-5 border-b border-white/5 bg-black/40 flex items-center justify-between">
                                <h3 className="text-xs font-semibold uppercase tracking-widest text-brand-fg/80">Simulated Feed</h3>
                                <Activity size={14} className="text-blue-500 animate-pulse" />
                            </div>
                            
                            <div className="flex-1 p-5 overflow-y-auto space-y-4 font-mono text-[11px]">
                                <AnimatePresence initial={false}>
                                    {visibleEvents.map((evt: any, i: number) => (
                                        <motion.div 
                                            key={i}
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            className="flex gap-3 leading-relaxed"
                                        >
                                            <span className="text-brand-fg/30">
                                                [{Math.floor(evt.eventTimestamp/60).toString().padStart(2, '0')}:{(evt.eventTimestamp%60).toString().padStart(2, '0')}]
                                            </span>
                                            <span className={`uppercase font-bold ${
                                                evt.eventType === 'telemetry' ? 'text-amber-400' :
                                                evt.eventType === 'code' ? 'text-purple-400' :
                                                evt.eventType === 'ai' ? 'text-blue-400' : 'text-brand-fg/50'
                                            }`}>
                                                {evt.eventType}:
                                            </span>
                                            <span className="text-brand-fg/80 flex-1">{evt.metadata?.message}</span>
                                        </motion.div>
                                    ))}
                                </AnimatePresence>
                            </div>
                        </div>

                        {/* Interview Transcripts & Consensus Evaluators */}
                        <div className="glass-panel rounded-3xl border border-white/5 flex flex-col flex-1 overflow-hidden">
                            <div className="p-5 border-b border-white/5 bg-black/40">
                                <h3 className="text-xs font-semibold uppercase tracking-widest text-brand-fg/80">Transcript & Agent Notes</h3>
                            </div>
                            
                            <div className="flex-1 p-5 overflow-y-auto space-y-6">
                                {evaluations.map((item: any, i: number) => (
                                    <div key={i} className="space-y-2 border-b border-white/5 pb-4 last:border-b-0 last:pb-0">
                                        <div className="flex gap-2 items-start">
                                            <span className="p-1 rounded bg-blue-500/10 text-blue-400 text-xs shrink-0 font-bold uppercase font-mono">Q{i+1}</span>
                                            <p className="text-xs font-bold text-white leading-relaxed">{item.question}</p>
                                        </div>
                                        <div className="pl-6 text-[11px] text-brand-fg/60 leading-relaxed italic bg-white/[0.01] p-3 rounded-xl border border-white/[0.03]">
                                            "{item.answer}"
                                        </div>
                                        <div className="flex gap-3 pl-6 text-[10px] text-brand-fg/40 font-mono">
                                            <span>Tech Score: <b className="text-white">{item.technicalScore}</b></span>
                                            <span>•</span>
                                            <span>Authenticity: <b className="text-white">{item.authenticityScore}</b></span>
                                        </div>
                                    </div>
                                ))}

                                {consensus && consensus.length > 0 && (
                                    <div className="bg-white/[0.02] border border-white/5 p-4 rounded-2xl space-y-3 mt-2">
                                        <div className="flex items-center gap-2 text-xs font-bold text-white">
                                            <BrainCircuit size={14} className="text-accent-green animate-pulse" />
                                            <span>Evaluator Panel consensus</span>
                                        </div>
                                        <div className="text-[10px] leading-relaxed text-brand-fg/60 space-y-2 font-serif">
                                            <p><b>Tech Expert:</b> {consensus[0].techAgentNotes}</p>
                                            <p><b>Behavioral Expert:</b> {consensus[0].behavioralAgentNotes}</p>
                                            <p><b>Authenticity Shield:</b> {consensus[0].authAgentNotes}</p>
                                        </div>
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

// Simple loader helper since lucide doesn't export Loader2 under next compile sometimes or let's use Loader2
function Loader2(props: any) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            {...props}
        >
            <path d="M21 12a9 9 0 1 1-6.219-8.56" />
        </svg>
    );
}
