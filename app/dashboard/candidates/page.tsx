"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Users, Search, Filter, ShieldAlert, CheckCircle2, ChevronRight, XCircle, Sparkles } from "lucide-react";
import Link from "next/link";
import { generateSeedData } from "@/lib/db/seed-local";

export default function CandidatesPage() {
    const [searchQuery, setSearchQuery] = useState("");
    const [isDemo, setIsDemo] = useState(true);

    const seed = isDemo ? generateSeedData() : { roomCandidates: [], rooms: [] };
    const MOCK_CANDIDATES = seed.roomCandidates.map(c => {
        const room = seed.rooms.find(r => r.id === c.roomId);
        return {
            id: c.id,
            name: c.candidateName || c.candidateEmail,
            email: c.candidateEmail,
            role: room?.roomConfig?.roleTitle || room?.name || "Unknown Role",
            score: c.overallScore || 0,
            status: c.status,
            joinedAt: c.joinedAt,
            completedAt: c.completedAt,
            flag: (c.overallScore || 0) < 60 && c.status === 'completed' ? "High Cheating Risk" : null
        };
    });

    const filteredCandidates = MOCK_CANDIDATES.filter(c => 
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.role.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Candidates</h1>
                    <p className="text-brand-fg/60 mt-1">Manage and evaluate your applicant pipeline</p>
                </div>
                
                <div className="flex items-center gap-3">
                    <div className="relative">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-fg/40" />
                        <input 
                            type="text" 
                            placeholder="Search candidates..." 
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            className="w-full sm:w-64 rounded-xl border border-white/10 bg-brand-bg/40 pl-9 pr-4 py-2 text-sm text-brand-fg placeholder:text-brand-fg/40 outline-none focus:border-accent-green/40 transition-colors"
                        />
                    </div>
                    <Link href="/interview" className="flex items-center gap-2 rounded-xl bg-accent-green px-4 py-2 text-sm font-bold text-brand-bg hover:bg-emerald-400 transition-colors shadow-[0_0_15px_rgba(0,200,117,0.3)]">
                        <Sparkles size={16} /> Test AI Room
                    </Link>
                    <button className="flex items-center gap-2 rounded-xl border border-white/10 bg-brand-bg/40 px-4 py-2 text-sm font-medium hover:bg-white/5 transition-colors">
                        <Filter size={16} /> Filter
                    </button>
                </div>
            </header>

            <div className="glass-panel rounded-3xl border border-white/5 bg-brand-bg/40 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-white/5 text-brand-fg/60">
                            <tr>
                                <th className="px-6 py-4 font-medium">Candidate Info</th>
                                <th className="px-6 py-4 font-medium">Applied Role</th>
                                <th className="px-6 py-4 font-medium">Status</th>
                                <th className="px-6 py-4 font-medium">Overall Score</th>
                                <th className="px-6 py-4 font-medium text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {filteredCandidates.length > 0 ? (
                                filteredCandidates.map((candidate, idx) => (
                                    <motion.tr 
                                        key={candidate.id}
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: idx * 0.05 }}
                                        className="hover:bg-white/5 transition-colors group"
                                    >
                                        <td className="px-6 py-4">
                                            <div className="font-semibold">{candidate.name}</div>
                                            <div className="text-xs text-brand-fg/50">{candidate.email}</div>
                                        </td>
                                        <td className="px-6 py-4 text-brand-fg/80">{candidate.role}</td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col gap-1">
                                                <span className={`inline-flex items-center gap-1.5 w-fit rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                                                    candidate.status === 'completed' ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20" :
                                                    candidate.status === 'in_progress' ? "bg-blue-500/10 text-blue-400 border border-blue-500/20" :
                                                    "bg-white/5 text-brand-fg/60 border border-white/10"
                                                }`}>
                                                    {candidate.status === 'completed' ? <CheckCircle2 size={12} /> : 
                                                     candidate.status === 'in_progress' ? <span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span><span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span></span> : 
                                                     <Users size={12} />}
                                                    {candidate.status.replace('_', ' ')}
                                                </span>
                                                {candidate.flag && (
                                                    <span className="flex items-center gap-1 text-[10px] text-red-400">
                                                        <ShieldAlert size={10} /> {candidate.flag}
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            {candidate.status === 'completed' ? (
                                                <div className="flex items-center gap-2">
                                                    <div className="w-16 h-2 bg-white/5 rounded-full overflow-hidden">
                                                        <div 
                                                            className={`h-full rounded-full ${
                                                                candidate.score >= 80 ? 'bg-emerald-500' :
                                                                candidate.score >= 60 ? 'bg-amber-500' : 'bg-red-500'
                                                            }`}
                                                            style={{ width: `${Math.min(100, Math.max(0, candidate.score))}%` }}
                                                        />
                                                    </div>
                                                    <span className="font-mono font-bold text-xs">{candidate.score}/100</span>
                                                </div>
                                            ) : (
                                                <span className="text-brand-fg/40 text-xs italic">Awaiting completion</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <button className="p-2 text-brand-fg/40 hover:text-accent-green hover:bg-accent-green/10 rounded-lg transition-colors">
                                                <ChevronRight size={18} />
                                            </button>
                                        </td>
                                    </motion.tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center text-brand-fg/40">
                                        <Users size={32} className="mx-auto mb-3 opacity-20" />
                                        <p>No candidates found matching &quot;{searchQuery}&quot;</p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
