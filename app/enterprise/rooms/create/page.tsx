"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Save, ArrowLeft, Sliders, Shield, Brain, Camera, Settings, UserCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createRoomAction } from "./actions";

export default function CreateRoomPage() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    
    // Config State
    const [name, setName] = useState("");
    const [duration, setDuration] = useState(45);
    const [questions, setQuestions] = useState(5);
    const [webcamRequired, setWebcamRequired] = useState(true);
    const [codingEnabled, setCodingEnabled] = useState(true);
    const [codingDifficulty, setCodingDifficulty] = useState<"Easy" | "Medium" | "Hard" | "Mixed">("Hard");
    const [codingQuestions, setCodingQuestions] = useState(2);
    const [codingTime, setCodingTime] = useState(30);
    const [codingCategories, setCodingCategories] = useState<string[]>(["Arrays", "Backend"]);
    
    const [strictness, setStrictness] = useState(7);
    const [cheatingSensitivity, setCheatingSensitivity] = useState(8);
    const [interviewerPersona, setInterviewerPersona] = useState("startup_cto");
    
    const [weights, setWeights] = useState({
        resume: 40,
        jd: 60,
        dsa: 50,
        behavioral: 30,
        systemDesign: 20
    });

    const handleCreate = async () => {
        if (!name) return alert("Please enter a room name");
        setLoading(true);
        
        try {
            const result = await createRoomAction({
                name,
                duration,
                questions,
                webcamRequired,
                codingEnabled,
                codingDifficulty,
                codingQuestions,
                codingTime,
                codingCategories,
                strictness,
                cheatingSensitivity,
                interviewerPersona,
                weights
            });
            
            if (result.success) {
                router.push("/enterprise/rooms");
            }
        } catch (error) {
            console.error("Failed to create room:", error);
            alert("Failed to create room. Please try again.");
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-brand-bg text-brand-fg p-8 font-sans pb-24">
            <div className="max-w-4xl mx-auto mt-8 space-y-8">
                
                {/* Header */}
                <div className="flex items-center gap-4 border-b border-white/5 pb-6">
                    <Link href="/enterprise/rooms" className="p-2 hover:bg-white/5 rounded-full transition">
                        <ArrowLeft size={24} />
                    </Link>
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Create Interview Room</h1>
                        <p className="text-brand-fg/60">Configure the orchestration environment for candidates.</p>
                    </div>
                </div>

                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
                    
                    {/* Basic Settings */}
                    <section className="glass-panel p-8 rounded-3xl border border-white/5 space-y-6">
                        <h2 className="text-xl font-semibold flex items-center gap-2"><Settings className="text-accent-green" size={20}/> Core Settings</h2>
                        
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-brand-fg/70 mb-2">Room Name</label>
                                <input 
                                    type="text" 
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="e.g. Q3 Senior Backend Engineer"
                                    className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-accent-green/50 text-white"
                                />
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-sm font-medium text-brand-fg/70 mb-2">Duration (minutes): {duration}</label>
                                    <input type="range" min="15" max="120" step="15" value={duration} onChange={e => setDuration(Number(e.target.value))} className="w-full accent-accent-green" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-brand-fg/70 mb-2">Number of Questions: {questions}</label>
                                    <input type="range" min="3" max="15" step="1" value={questions} onChange={e => setQuestions(Number(e.target.value))} className="w-full accent-accent-green" />
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Environment Controls */}
                    <section className="glass-panel p-8 rounded-3xl border border-white/5 space-y-6">
                        <h2 className="text-xl font-semibold flex items-center gap-2"><Shield className="text-accent-green" size={20}/> Environment & Security</h2>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <label className="flex items-center gap-3 p-4 bg-black/40 rounded-xl border border-white/5 cursor-pointer hover:bg-white/5 transition">
                                <input type="checkbox" checked={webcamRequired} onChange={e => setWebcamRequired(e.target.checked)} className="w-5 h-5 accent-accent-green rounded bg-black/50 border-white/10" />
                                <div>
                                    <div className="font-medium flex items-center gap-2">Require Webcam <Camera size={14} className="text-brand-fg/50"/></div>
                                    <div className="text-xs text-brand-fg/50">Mandatory video + telemetry.</div>
                                </div>
                            </label>
                            <label className="flex items-center gap-3 p-4 bg-black/40 rounded-xl border border-white/5 cursor-pointer hover:bg-white/5 transition">
                                <input type="checkbox" checked={codingEnabled} onChange={e => setCodingEnabled(e.target.checked)} className="w-5 h-5 accent-accent-green rounded bg-black/50 border-white/10" />
                                <div>
                                    <div className="font-medium flex items-center gap-2">Enable Coding Round</div>
                                    <div className="text-xs text-brand-fg/50">Triggers adaptive multi-question AI coding.</div>
                                </div>
                            </label>
                        </div>
                        
                        {codingEnabled && (
                            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="pt-4 border-t border-white/5 space-y-6">
                                <h3 className="text-sm font-semibold text-accent-green flex items-center gap-2">Coding Round Configuration</h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-sm font-medium text-brand-fg/70 mb-2">Coding Difficulty</label>
                                        <div className="flex gap-2">
                                            {(["Easy", "Medium", "Hard", "Mixed"] as const).map(diff => (
                                                <button 
                                                    key={diff}
                                                    type="button"
                                                    onClick={() => setCodingDifficulty(diff)}
                                                    className={`flex-1 py-2 text-xs font-semibold rounded-lg border transition ${codingDifficulty === diff ? 'bg-accent-green/20 border-accent-green text-accent-green' : 'bg-black/40 border-white/10 hover:border-white/30 text-brand-fg/60'}`}
                                                >
                                                    {diff}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-brand-fg/70 mb-2">Number of Coding Questions: {codingQuestions}</label>
                                        <input type="range" min="1" max="5" step="1" value={codingQuestions} onChange={e => setCodingQuestions(Number(e.target.value))} className="w-full accent-accent-green" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-brand-fg/70 mb-2">Time Allocation (mins): {codingTime}</label>
                                        <input type="range" min="15" max="60" step="15" value={codingTime} onChange={e => setCodingTime(Number(e.target.value))} className="w-full accent-accent-green" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-brand-fg/70 mb-2">Categories (Comma separated)</label>
                                        <input 
                                            type="text" 
                                            value={codingCategories.join(", ")}
                                            onChange={(e) => setCodingCategories(e.target.value.split(",").map(s => s.trim()).filter(Boolean))}
                                            placeholder="e.g. Arrays, System Design, Trees"
                                            className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 focus:outline-none focus:border-accent-green/50 text-white text-sm"
                                        />
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
                            <div>
                                <label className="block text-sm font-medium text-brand-fg/70 mb-2">Cheating Sensitivity: {cheatingSensitivity}/10</label>
                                <input type="range" min="1" max="10" value={cheatingSensitivity} onChange={e => setCheatingSensitivity(Number(e.target.value))} className="w-full accent-red-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-brand-fg/70 mb-2">AI Grading Strictness: {strictness}/10</label>
                                <input type="range" min="1" max="10" value={strictness} onChange={e => setStrictness(Number(e.target.value))} className="w-full accent-amber-500" />
                            </div>
                        </div>
                    </section>

                    {/* Interviewer Persona */}
                    <section className="glass-panel p-8 rounded-3xl border border-white/5 space-y-6">
                        <h2 className="text-xl font-semibold flex items-center gap-2"><UserCircle className="text-accent-green" size={20}/> Interviewer Persona</h2>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {[
                                { id: "faang", title: "FAANG Architect", desc: "Rigorous, highly technical, focuses on scale and edge cases." },
                                { id: "startup_cto", title: "Startup CTO", desc: "Pragmatic, focuses on MVP, speed, and real-world trade-offs." },
                                { id: "aggressive", title: "Stress Interviewer", desc: "Adaptive pressure, aggressive follow-ups to test resilience." }
                            ].map(persona => (
                                <label 
                                    key={persona.id}
                                    className={`relative p-5 rounded-2xl border cursor-pointer transition-all ${
                                        interviewerPersona === persona.id 
                                        ? 'bg-accent-green/10 border-accent-green/50 ring-1 ring-accent-green' 
                                        : 'bg-black/40 border-white/5 hover:bg-white/5'
                                    }`}
                                >
                                    <input 
                                        type="radio" 
                                        name="persona" 
                                        value={persona.id} 
                                        checked={interviewerPersona === persona.id}
                                        onChange={(e) => setInterviewerPersona(e.target.value)}
                                        className="sr-only" 
                                    />
                                    <div className="font-bold mb-1">{persona.title}</div>
                                    <div className="text-[10px] text-brand-fg/50 leading-relaxed">{persona.desc}</div>
                                </label>
                            ))}
                        </div>
                    </section>

                    {/* Interview Focus Weights */}
                    <section className="glass-panel p-8 rounded-3xl border border-white/5 space-y-6">
                        <h2 className="text-xl font-semibold flex items-center gap-2"><Brain className="text-accent-green" size={20}/> Interview Focus Weights</h2>
                        
                        <div className="space-y-6">
                            <div>
                                <label className="flex justify-between text-sm font-medium text-brand-fg/70 mb-2">
                                    <span>Resume Context vs Job Description</span>
                                    <span className="text-accent-green">{weights.resume}% / {weights.jd}%</span>
                                </label>
                                <input 
                                    type="range" min="0" max="100" 
                                    value={weights.resume} 
                                    onChange={e => setWeights(prev => ({...prev, resume: Number(e.target.value), jd: 100 - Number(e.target.value)}))} 
                                    className="w-full accent-accent-green" 
                                />
                            </div>

                            <div className="space-y-4 pt-4 border-t border-white/5">
                                <label className="block text-sm font-medium text-brand-fg/70 mb-2">Topic Distribution</label>
                                
                                <div className="flex items-center gap-4">
                                    <span className="w-32 text-sm">DSA</span>
                                    <input type="range" min="0" max="100" value={weights.dsa} onChange={e => setWeights(prev => ({...prev, dsa: Number(e.target.value)}))} className="flex-1 accent-blue-500" />
                                    <span className="w-12 text-right text-sm">{weights.dsa}%</span>
                                </div>
                                <div className="flex items-center gap-4">
                                    <span className="w-32 text-sm">System Design</span>
                                    <input type="range" min="0" max="100" value={weights.systemDesign} onChange={e => setWeights(prev => ({...prev, systemDesign: Number(e.target.value)}))} className="flex-1 accent-purple-500" />
                                    <span className="w-12 text-right text-sm">{weights.systemDesign}%</span>
                                </div>
                                <div className="flex items-center gap-4">
                                    <span className="w-32 text-sm">Behavioral</span>
                                    <input type="range" min="0" max="100" value={weights.behavioral} onChange={e => setWeights(prev => ({...prev, behavioral: Number(e.target.value)}))} className="flex-1 accent-orange-500" />
                                    <span className="w-12 text-right text-sm">{weights.behavioral}%</span>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Action Bar */}
                    <div className="flex justify-end gap-4 pt-4">
                        <Link href="/enterprise/rooms" className="px-6 py-3 rounded-full text-brand-fg/70 hover:bg-white/5 hover:text-white transition font-medium">
                            Cancel
                        </Link>
                        <button 
                            onClick={handleCreate}
                            disabled={loading}
                            className="px-8 py-3 bg-accent-green text-black font-semibold rounded-full hover:bg-accent-green/90 transition shadow-[0_0_20px_rgba(34,197,94,0.3)] disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                        >
                            {loading ? <div className="w-5 h-5 border-2 border-black border-t-transparent rounded-full animate-spin"/> : <Save size={20}/>}
                            {loading ? "Generating Room..." : "Create Room"}
                        </button>
                    </div>

                </motion.div>
            </div>
        </div>
    );
}
