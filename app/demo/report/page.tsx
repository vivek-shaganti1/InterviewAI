"use client";

import { ShieldCheck, MessageSquare, Code2 } from "lucide-react";

export default function DemoReportPage() {
    return (
        <div className="min-h-screen bg-[#0a0a0a] text-[#ededed] p-6 font-sans">
            <div className="max-w-4xl mx-auto">
                
                {/* Header Actions */}
                <header className="flex justify-between items-center mb-10">
                    <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded bg-accent-green text-black flex items-center justify-center font-bold font-serif">IA</div>
                        <span className="font-bold tracking-widest uppercase text-sm text-brand-fg/80">Example report</span>
                    </div>
                    <span className="rounded-lg border border-white/20 px-4 py-2 text-xs font-bold uppercase tracking-wider">Sample data, not a real candidate</span>
                </header>

                {/* Main Report Container */}
                <div className="bg-white text-black rounded-sm shadow-2xl p-10 md:p-16 space-y-12">
                    
                    {/* Title Section */}
                    <div className="border-b-4 border-black pb-8 flex justify-between items-end">
                        <div>
                            <h1 className="text-5xl font-black tracking-tight mb-2 uppercase">Sarah Jenkins</h1>
                            <p className="text-xl font-serif text-gray-500 italic">Senior Frontend Engineer</p>
                        </div>
                        <div className="text-right">
                            <div className="text-5xl font-black text-green-600">92%</div>
                            <div className="text-xs font-bold uppercase tracking-widest text-gray-400 mt-1">Overall score</div>
                        </div>
                    </div>

                    {/* Quick Stats Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {[
                            ["Technical", "94"],
                            ["Coding", "91"],
                            ["Communication", "90"],
                            ["Integrity", "96"],
                        ].map(([label, score]) => (
                            <div key={label} className="p-4 bg-gray-50 border border-gray-200">
                                <div className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-1">{label}</div>
                                <div className="text-2xl font-black">{score}/100</div>
                            </div>
                        ))}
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
                                        Explained React state management clearly and compared caching strategies with their trade-offs.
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
                                        Clear and structured answers, with a specific example of resolving a disagreement between teams.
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
                                        No contradictions found between answers. No integrity events were flagged, and the candidate was looking at the screen for most of the interview.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Final Verdict */}
                    <div className="bg-gray-900 text-white p-8 rounded-sm">
                        <h2 className="text-sm font-bold uppercase tracking-widest text-gray-400 mb-2">AI recommendation</h2>
                        <div className="text-3xl font-black mb-4">STRONG HIRE</div>
                        <p className="text-gray-300 font-serif leading-relaxed">
                            The answers and code meet the requirements for the role. This is a recommendation from AI. A person on the hiring team makes the decision.
                        </p>
                    </div>

                </div>
            </div>
        </div>
    );
}
