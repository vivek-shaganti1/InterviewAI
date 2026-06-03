"use client";

import { motion } from "framer-motion";
import { ShieldCheck, Flame, Trophy, Calendar, Globe, Link as LinkIcon, ExternalLink, BrainCircuit, Activity, BarChart4 } from "lucide-react";
import { use } from "react";
import Link from "next/link";

export default function CandidateProfilePage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);

    // Mock Profile Data
    const profile = {
        name: "Alex Chen",
        handle: "@alexc",
        role: "Senior Frontend Engineer",
        joined: "March 2024",
        elo: 2450,
        tier: "Grandmaster",
        streak: 42,
        xp: 145000,
        percentile: 99.8,
        badges: [
            { name: "React Virtuoso", icon: "⚛️", desc: "Scored 10/10 in Advanced React Architecture" },
            { name: "System Scaler", icon: "🏗️", desc: "Passed 5+ System Design Stress Tests" },
            { name: "Bug Hunter", icon: "🐛", desc: "Solved 10 edge-cases in live coding" },
            { name: "Ice Cold", icon: "🧊", desc: "Maintained >90% focus under maximum stress" }
        ],
        recentInterviews: [
            { role: "Staff Frontend Engineer", company: "Acme Corp", score: 9.2, date: "2 days ago", status: "Offer" },
            { role: "Senior UI Architect", company: "GlobalTech", score: 8.8, date: "1 week ago", status: "Pending" },
            { role: "Frontend Lead", company: "StartUp Inc", score: 9.5, date: "3 weeks ago", status: "Offer" }
        ],
        radarStats: {
            dsa: 92,
            react: 98,
            architecture: 88,
            communication: 95,
            authenticity: 100
        }
    };

    return (
        <div className="min-h-screen bg-brand-bg text-brand-fg p-8 font-sans pb-24">
            <div className="max-w-6xl mx-auto mt-8 space-y-8">
                
                {/* Top Profile Card */}
                <div className="glass-panel p-8 rounded-3xl border border-white/5 relative overflow-hidden flex flex-col md:flex-row gap-8 items-start md:items-center">
                    <div className="absolute top-0 right-0 p-8 opacity-5">
                        <Trophy size={200} />
                    </div>

                    <div className="relative z-10 w-32 h-32 rounded-full bg-gradient-to-br from-amber-400 to-orange-600 border-4 border-black shadow-[0_0_40px_rgba(251,191,36,0.3)] flex items-center justify-center text-black font-black text-4xl">
                        AC
                    </div>

                    <div className="relative z-10 flex-1 space-y-3">
                        <div className="flex items-center gap-3">
                            <h1 className="text-4xl font-bold text-white tracking-tight">{profile.name}</h1>
                            <span title="Verified Candidate"><ShieldCheck className="text-accent-green" size={24} /></span>
                        </div>
                        <div className="text-xl text-brand-fg/80">{profile.role}</div>
                        <div className="flex items-center gap-4 text-sm text-brand-fg/50 font-mono">
                            <span>{profile.handle}</span>
                            <span>•</span>
                            <span className="flex items-center gap-1"><Calendar size={14}/> Joined {profile.joined}</span>
                        </div>
                        <div className="flex gap-3 pt-2">
                            <button className="p-2 hover:bg-white/10 rounded-xl transition text-brand-fg/60 hover:text-white"><Globe size={18}/></button>
                            <button className="p-2 hover:bg-white/10 rounded-xl transition text-brand-fg/60 hover:text-blue-400"><LinkIcon size={18}/></button>
                            <button className="px-4 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-sm transition">Resume.pdf</button>
                        </div>
                    </div>

                    <div className="relative z-10 flex flex-col gap-4 min-w-[200px]">
                        <div className="bg-black/40 p-4 rounded-2xl border border-white/5 flex flex-col items-center justify-center text-center">
                            <div className="text-xs text-brand-fg/50 uppercase tracking-widest mb-1">Global Tier</div>
                            <div className="text-xl font-bold text-amber-500">{profile.tier}</div>
                            <div className="font-mono text-xs text-brand-fg/40 mt-1">{profile.elo} ELO</div>
                        </div>
                        <div className="bg-black/40 p-4 rounded-2xl border border-white/5 flex justify-between items-center">
                            <div>
                                <div className="text-[10px] text-brand-fg/50 uppercase tracking-widest mb-1">Current Streak</div>
                                <div className="font-mono text-lg font-bold text-white flex items-center gap-1">{profile.streak} <Flame size={14} className="text-orange-500"/></div>
                            </div>
                            <div className="h-8 w-[1px] bg-white/10" />
                            <div className="text-right">
                                <div className="text-[10px] text-brand-fg/50 uppercase tracking-widest mb-1">Total XP</div>
                                <div className="font-mono text-lg font-bold text-accent-green">{(profile.xp/1000).toFixed(0)}k</div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    
                    {/* Left Column: Badges & Radar */}
                    <div className="md:col-span-1 space-y-8">
                        <div className="glass-panel p-6 rounded-3xl border border-white/5">
                            <h3 className="text-sm font-semibold uppercase tracking-widest text-brand-fg/50 mb-6 flex items-center gap-2">
                                <Trophy size={16} className="text-amber-500"/> Earned Badges
                            </h3>
                            <div className="space-y-4">
                                {profile.badges.map((b, i) => (
                                    <div key={i} className="flex gap-4 p-3 bg-white/5 rounded-xl border border-white/5 hover:bg-white/10 transition">
                                        <div className="text-3xl">{b.icon}</div>
                                        <div>
                                            <div className="font-bold text-sm text-white mb-0.5">{b.name}</div>
                                            <div className="text-xs text-brand-fg/60 leading-relaxed">{b.desc}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="glass-panel p-6 rounded-3xl border border-white/5 flex flex-col items-center justify-center text-center">
                            <BarChart4 size={32} className="text-accent-green mb-4" />
                            <div className="text-4xl font-black text-white">{profile.percentile}</div>
                            <div className="text-sm font-medium text-brand-fg/60 mt-1">Percentile globally</div>
                            <p className="text-xs text-brand-fg/40 mt-4 leading-relaxed max-w-[200px]">Candidate performs better than 99.8% of engineers in our dataset.</p>
                        </div>
                    </div>

                    {/* Right Column: Interview History */}
                    <div className="md:col-span-2 space-y-8">
                        <div className="glass-panel p-6 rounded-3xl border border-white/5 h-full">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-sm font-semibold uppercase tracking-widest text-brand-fg/50 flex items-center gap-2">
                                    <Activity size={16} className="text-accent-green"/> Interview History
                                </h3>
                                <Link href="/network/leaderboard" className="text-xs text-accent-green hover:underline">View Global Leaderboard</Link>
                            </div>

                            <div className="space-y-4">
                                {profile.recentInterviews.map((iv, i) => (
                                    <div key={i} className="p-5 bg-black/40 rounded-2xl border border-white/5 flex justify-between items-center hover:bg-white/5 transition">
                                        <div>
                                            <div className="font-bold text-white text-lg mb-1">{iv.role}</div>
                                            <div className="text-sm text-brand-fg/60 flex items-center gap-2">
                                                {iv.company} • {iv.date}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-6">
                                            <div className="text-center hidden sm:block">
                                                <div className="text-[10px] uppercase tracking-widest text-brand-fg/50 mb-1">Score</div>
                                                <div className="font-mono text-xl font-bold text-accent-green">{iv.score.toFixed(1)}</div>
                                            </div>
                                            <div className="text-center">
                                                <div className="text-[10px] uppercase tracking-widest text-brand-fg/50 mb-1">Result</div>
                                                <div className={`px-3 py-1 rounded-full text-xs font-bold ${
                                                    iv.status === 'Offer' ? 'bg-accent-green/20 text-accent-green' : 'bg-amber-500/20 text-amber-500'
                                                }`}>
                                                    {iv.status}
                                                </div>
                                            </div>
                                            <button className="p-2 bg-white/5 hover:bg-white/10 rounded-xl transition">
                                                <ExternalLink size={16} className="text-brand-fg/50" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Verification Disclaimer */}
                            <div className="mt-8 p-4 bg-accent-green/5 border border-accent-green/10 rounded-xl flex gap-3 text-sm text-accent-green/80">
                                <BrainCircuit size={20} className="shrink-0" />
                                <p>All data on this profile is cryptographically signed and verified by the InterviewAI Orchestration Engine. Candidates cannot manually alter their ELO, badges, or scores.</p>
                            </div>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
}
