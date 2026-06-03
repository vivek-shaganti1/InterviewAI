"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Activity, BrainCircuit, AlertTriangle, CheckCircle2, UserCircle2, Video } from "lucide-react";

export default function DemoLiveMonitoringPage() {
    const [events, setEvents] = useState<{ time: string, msg: string, type: 'info' | 'alert' | 'success' }[]>([]);
    
    useEffect(() => {
        const stream = [
            { t: 1000, e: { time: "14:02:11", msg: "Candidate connected WebRTC stream.", type: "info" as const } },
            { t: 3000, e: { time: "14:02:14", msg: "Technical Agent deployed: React Hooks Architecture.", type: "info" as const } },
            { t: 6000, e: { time: "14:02:17", msg: "Candidate eye tracking lost. Suspicion flag +1.", type: "alert" as const } },
            { t: 8000, e: { time: "14:02:19", msg: "Candidate recovered visual focus.", type: "success" as const } },
            { t: 12000, e: { time: "14:02:23", msg: "Perfect system design response detected.", type: "success" as const } },
        ];

        stream.forEach(({t, e}) => {
            setTimeout(() => {
                setEvents(prev => [...prev, e]);
            }, t);
        });
    }, []);

    return (
        <div className="min-h-screen bg-brand-bg text-brand-fg p-6 font-sans">
            <div className="max-w-6xl mx-auto space-y-6">
                
                <header className="flex items-center justify-between border-b border-white/10 pb-4">
                    <div className="flex items-center gap-3">
                        <Activity className="text-red-500 animate-pulse" size={24} />
                        <h1 className="text-2xl font-bold tracking-tight">Live Command Center</h1>
                        <span className="px-3 py-1 bg-red-500/20 text-red-500 rounded-full text-xs font-bold uppercase tracking-widest border border-red-500/30">Live Demo</span>
                    </div>
                    <div className="text-xs font-mono text-brand-fg/40 uppercase">
                        SESSION ID: DEMO-9912-LIVE
                    </div>
                </header>

                <div className="grid grid-cols-3 gap-6">
                    {/* Video Feed Placeholder */}
                    <div className="col-span-2 glass-panel p-1 rounded-[24px] border border-white/10 bg-black overflow-hidden relative h-[500px]">
                        <div className="absolute inset-0 bg-brand-bg/80 flex flex-col items-center justify-center">
                            <Video size={48} className="text-brand-fg/20 mb-4" />
                            <p className="font-mono text-brand-fg/40 tracking-widest text-sm uppercase">Simulated WebRTC Video Stream</p>
                            
                            {/* Bounding Box Simulation */}
                            <motion.div 
                                animate={{ x: [0, 10, -10, 0], y: [0, -5, 5, 0] }}
                                transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
                                className="absolute w-48 h-64 border-2 border-accent-green/50 rounded-lg top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                            >
                                <div className="absolute -top-6 left-0 text-[10px] font-mono text-accent-green bg-accent-green/10 px-2 py-0.5 rounded">Face Tracking: ACTIVE</div>
                            </motion.div>
                        </div>
                    </div>

                    {/* AI Event Stream */}
                    <div className="glass-panel p-6 rounded-[24px] border border-white/10 flex flex-col h-[500px]">
                        <div className="flex items-center justify-between mb-4 pb-4 border-b border-white/10">
                            <h2 className="text-sm font-bold uppercase tracking-widest text-brand-fg/70">Orchestration Stream</h2>
                            <BrainCircuit size={16} className="text-accent-green" />
                        </div>
                        
                        <div className="flex-1 overflow-y-auto space-y-4">
                            {events.map((ev, i) => (
                                <motion.div 
                                    key={i}
                                    initial={{ opacity: 0, x: 20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    className={`p-3 rounded-xl border text-xs leading-relaxed flex gap-3
                                        ${ev.type === 'alert' ? 'bg-red-500/10 border-red-500/20 text-red-200' : 
                                          ev.type === 'success' ? 'bg-accent-green/10 border-accent-green/20 text-accent-green' : 
                                          'bg-white/5 border-white/10 text-brand-fg/80'}`
                                    }
                                >
                                    <div className="font-mono opacity-50 shrink-0 mt-0.5">{ev.time}</div>
                                    <div>{ev.msg}</div>
                                </motion.div>
                            ))}
                            {events.length === 0 && (
                                <div className="text-center text-brand-fg/30 text-xs py-10 font-mono">Waiting for orchestration events...</div>
                            )}
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
}
