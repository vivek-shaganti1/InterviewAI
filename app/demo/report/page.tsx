"use client";

import { motion } from "framer-motion";
import { Download, Share2, Target, ShieldCheck, MessageSquare, Code2, AlertTriangle } from "lucide-react";

export default function DemoReportPage() {
    return (
        <div className="min-h-screen bg-[#0a0a0a] text-[#ededed] p-6 font-sans">
            <div className="max-w-4xl mx-auto">
                
                {/* Header Actions */}
                <header className="flex justify-between items-center mb-10">
                    <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded bg-accent-green text-black flex items-center justify-center font-bold font-serif">IA</div>
                        <span className="font-bold tracking-widest uppercase text-sm text-brand-fg/80">Executive Dossier</span>
                    </div>
                    <div className="flex gap-3">
                        <button className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 transition border border-white/10 text-xs font-bold uppercase tracking-wider">
                            <Share2 size={14} /> Share
                        </button>
                        <button className="flex items-center gap-2 px-4 py-2 rounded-lg bg-accent-green hover:bg-accent-green/90 text-black transition font-bold text-xs uppercase tracking-wider shadow-[0_0_15px_rgba(34,197,94,0.3)]">
                            <Download size={14} /> Export PDF
                        </button>
                    </div>
                </header>

                {/* Main Report Container */}
                <div className="bg-white text-black rounded-sm shadow-2xl p-10 md:p-16 space-y-12">
                    
                    {/* Title Section */}
                    <div className="border-b-4 border-black pb-8 flex justify-between items-end">
                        <div>
                            <h1 className="text-5xl font-black tracking-tight mb-2 uppercase">Sarah Jenkins</h1>
                            <p className="text-xl font-serif text-gray-500 italic">Senior Frontend Engineer — Req #4092</p>
                        </div>
                        <div className="text-right">
                            <div className="text-5xl font-black text-green-600">92%</div>
                            <div className="text-xs font-bold uppercase tracking-widest text-gray-400 mt-1">Role Readiness</div>
                        </div>
                    </div>

                    {/* Quick Stats Grid */}
                    <div className="grid grid-cols-4 gap-4">
                        <div className="p-4 bg-gray-50 border border-gray-200">
                            <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Percentile</div>
                            <div className="text-2xl font-black">99.8th</div>
                            <div className="text-[10px] text-green-600 font-bold uppercase mt-1">Top 1% of cohort</div>
                        </div>
                        <div className="p-4 bg-gray-50 border border-gray-200">
                            <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Org Benchmark</div>
                            <div className="text-2xl font-black">+14%</div>
                            <div className="text-[10px] text-green-600 font-bold uppercase mt-1">Above average</div>
                        </div>
                        <div className="p-4 bg-gray-50 border border-gray-200">
                            <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Hiring Risk</div>
                            <div className="text-2xl font-black text-green-600">LOW</div>
                            <div className="text-[10px] text-gray-500 font-bold uppercase mt-1">4% Risk Score</div>
                        </div>
                        <div className="p-4 bg-gray-50 border border-gray-200">
                            <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">AI Trust Score</div>
                            <div className="text-2xl font-black">98%</div>
                            <div className="text-[10px] text-green-600 font-bold uppercase mt-1">High Confidence</div>
                        </div>
                    </div>

                    {/* Multi-Agent Breakdown */}
                    <div>
                        <h2 className="text-xl font-black uppercase tracking-widest border-b border-gray-200 pb-2 mb-6">Multi-Agent Evaluation Panel</h2>
                        
                        <div className="space-y-4">
                            {/* Technical Agent */}
                            <div className="flex gap-4 p-4 border border-gray-200 bg-white">
                                <div className="shrink-0 pt-1">
                                    <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center">
                                        <Code2 size={20} />
                                    </div>
                                </div>
                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <h3 className="font-black text-lg">Technical & Architecture Agent</h3>
                                        <span className="font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded text-sm">94/100</span>
                                    </div>
                                    <p className="text-sm text-gray-600 leading-relaxed font-serif">
                                        Demonstrated exceptional mastery of React state machines and spatial complexity optimization. Easily navigated the system design curveball regarding Redis caching strategies.
                                    </p>
                                </div>
                            </div>

                            {/* Behavioral Agent */}
                            <div className="flex gap-4 p-4 border border-gray-200 bg-white">
                                <div className="shrink-0 pt-1">
                                    <div className="w-10 h-10 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center">
                                        <MessageSquare size={20} />
                                    </div>
                                </div>
                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <h3 className="font-black text-lg">Behavioral & Communication Agent</h3>
                                        <span className="font-bold text-purple-600 bg-purple-50 px-2 py-0.5 rounded text-sm">90/100</span>
                                    </div>
                                    <p className="text-sm text-gray-600 leading-relaxed font-serif">
                                        Clear, concise, and structured communication. Used the STAR method effectively when discussing past cross-functional conflicts. Maintained composure under direct questioning.
                                    </p>
                                </div>
                            </div>

                            {/* Authenticity Agent */}
                            <div className="flex gap-4 p-4 border border-gray-200 bg-white">
                                <div className="shrink-0 pt-1">
                                    <div className="w-10 h-10 rounded-full bg-green-100 text-green-600 flex items-center justify-center">
                                        <ShieldCheck size={20} />
                                    </div>
                                </div>
                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <h3 className="font-black text-lg">Telemetry & Authenticity Agent</h3>
                                        <span className="font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded text-sm">98/100</span>
                                    </div>
                                    <p className="text-sm text-gray-600 leading-relaxed font-serif">
                                        Zero suspicion flags generated. Visual focus remained &gt;95% locked to the screen. Typing biometrics during the coding phase matched natural human baseline models. Voice stress analysis showed steady confidence.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Final Verdict */}
                    <div className="bg-gray-900 text-white p-8 rounded-sm">
                        <h2 className="text-sm font-bold uppercase tracking-widest text-gray-400 mb-2">Orchestrator Verdict</h2>
                        <div className="text-3xl font-black mb-4">STRONG HIRE</div>
                        <p className="text-gray-300 font-serif leading-relaxed">
                            Based on the aggregated consensus of the multi-agent panel, this candidate vastly exceeds the technical requirements for the Senior Frontend Engineer role while maintaining an impeccable authenticity score. Immediate offer extension is recommended.
                        </p>
                    </div>

                </div>
            </div>
        </div>
    );
}
