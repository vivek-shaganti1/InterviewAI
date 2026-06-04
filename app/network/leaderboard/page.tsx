"use client";

import { motion } from "framer-motion";
import { Trophy, Flame, Target, Star, Medal, ArrowUp, ArrowDown, Activity } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { generateSeedData } from "@/lib/db/seed-local";
import { useEffect } from "react";

export default function LeaderboardPage() {
    const [filter, setFilter] = useState("Global");
    const [isDemo, setIsDemo] = useState(true);

    useEffect(() => {
        setIsDemo(true);
    }, []);

    const seed = isDemo ? generateSeedData().leaderboard : [];
    // Convert seed leaderboard to format expected by UI
    const leaderboard = isDemo ? [
        { id: "p1", name: "Alex Chen", handle: "@alexc", elo: 2450, xp: 145000, streak: 42, tier: "Grandmaster", trend: "up", role: "Frontend" },
        { id: "p2", name: "Sarah Jenkins", handle: "@sarahj", elo: 2380, xp: 132000, streak: 15, tier: "Master", trend: "up", role: "Backend" },
        { id: "p3", name: "David Kim", handle: "@dkim99", elo: 2310, xp: 115000, streak: 8, tier: "Master", trend: "down", role: "Fullstack" },
        { id: "p4", name: "Elena Rodriguez", handle: "@elenar", elo: 2200, xp: 98000, streak: 21, tier: "Diamond", trend: "up", role: "Backend" },
        { id: "p5", name: "Michael Chang", handle: "@mchang", elo: 2150, xp: 85000, streak: 3, tier: "Diamond", trend: "same", role: "Frontend" },
    ] : [];

    return (
        <div className="min-h-screen bg-brand-bg text-brand-fg p-8 font-sans pb-24">
            <div className="max-w-5xl mx-auto mt-8 space-y-10">
                
                {/* Header */}
                <div className="text-center space-y-4">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/30 mb-2 shadow-[0_0_30px_rgba(245,158,11,0.2)]">
                        <Trophy size={32} className="text-amber-500" />
                    </div>
                    <h1 className="text-4xl font-bold tracking-tight">Global Rankings</h1>
                    <p className="text-brand-fg/60 max-w-lg mx-auto">Compete against the world's best engineers. Climb the ELO ladder, earn badges, and get noticed by top-tier enterprise recruiters.</p>
                </div>

                {/* Filters */}
                <div className="flex justify-center gap-2">
                    {["Global", "Frontend", "Backend", "Fullstack", "Company"].map(f => (
                        <button 
                            key={f}
                            onClick={() => setFilter(f)}
                            className={`px-5 py-2 rounded-full text-sm font-medium transition-all ${
                                filter === f 
                                ? 'bg-white text-black' 
                                : 'bg-white/5 hover:bg-white/10 text-brand-fg/70'
                            }`}
                        >
                            {f}
                        </button>
                    ))}
                </div>

                {/* Top 3 Podium (Visual) */}
                {leaderboard.length > 2 ? (
                    <div className="flex justify-center items-end gap-4 h-64 mt-12 mb-16">
                        {/* 2nd Place */}
                        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="w-48 flex flex-col items-center">
                            <div className="w-16 h-16 rounded-full bg-gray-300 border-4 border-gray-400 mb-4 flex items-center justify-center text-black font-bold text-xl shadow-[0_0_20px_rgba(209,213,219,0.5)]">
                                <span className="opacity-0">IMG</span> {/* Placeholder for Avatar */}
                            </div>
                            <div className="text-center mb-4">
                                <div className="font-bold">{leaderboard[1].handle}</div>
                                <div className="text-xs text-brand-fg/60">{leaderboard[1].elo} ELO</div>
                            </div>
                            <div className="w-full h-32 bg-gradient-to-t from-gray-500/20 to-gray-400/40 rounded-t-2xl border border-gray-400/30 flex items-start justify-center pt-4">
                                <span className="text-4xl font-black text-gray-400/50">2</span>
                            </div>
                        </motion.div>

                        {/* 1st Place */}
                        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-56 flex flex-col items-center">
                            <div className="absolute -top-12 z-10"><Trophy className="text-amber-400 drop-shadow-[0_0_15px_rgba(251,191,36,0.8)]" size={32}/></div>
                            <div className="w-20 h-20 rounded-full bg-amber-400 border-4 border-amber-300 mb-4 flex items-center justify-center text-black font-bold text-2xl shadow-[0_0_30px_rgba(251,191,36,0.6)] relative">
                            </div>
                            <div className="text-center mb-4">
                                <div className="font-bold text-amber-400">{leaderboard[0].handle}</div>
                                <div className="text-sm text-brand-fg/60">{leaderboard[0].elo} ELO</div>
                            </div>
                            <div className="w-full h-40 bg-gradient-to-t from-amber-500/20 to-amber-400/40 rounded-t-2xl border border-amber-400/30 flex items-start justify-center pt-4">
                                <span className="text-5xl font-black text-amber-400/50">1</span>
                            </div>
                        </motion.div>

                        {/* 3rd Place */}
                        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="w-48 flex flex-col items-center">
                            <div className="w-16 h-16 rounded-full bg-orange-700 border-4 border-orange-600 mb-4 flex items-center justify-center text-black font-bold text-xl shadow-[0_0_20px_rgba(194,65,12,0.5)]">
                            </div>
                            <div className="text-center mb-4">
                                <div className="font-bold">{leaderboard[2].handle}</div>
                                <div className="text-xs text-brand-fg/60">{leaderboard[2].elo} ELO</div>
                            </div>
                            <div className="w-full h-24 bg-gradient-to-t from-orange-700/20 to-orange-600/40 rounded-t-2xl border border-orange-600/30 flex items-start justify-center pt-4">
                                <span className="text-4xl font-black text-orange-600/50">3</span>
                            </div>
                        </motion.div>
                    </div>
                ) : (
                    <div className="flex justify-center items-center h-64 mt-12 mb-16 text-brand-fg/30 font-bold">
                        No ranking data available yet.
                    </div>
                )}

                {/* Leaderboard Table */}
                <div className="glass-panel rounded-3xl border border-white/5 overflow-hidden">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-white/5 bg-black/40 text-brand-fg/50 text-xs uppercase tracking-wider">
                                <th className="p-4 pl-6 w-16 text-center">Rank</th>
                                <th className="p-4">Candidate</th>
                                <th className="p-4">Tier</th>
                                <th className="p-4">ELO Rating</th>
                                <th className="p-4">Total XP</th>
                                <th className="p-4 pr-6 text-right">Streak</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {leaderboard.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="p-8 text-center text-brand-fg/30 font-bold">
                                        No ranking data available yet.
                                    </td>
                                </tr>
                            )}
                            {leaderboard.map((p, i) => (
                                <tr key={p.id} className="hover:bg-white/5 transition group cursor-pointer">
                                    <td className="p-4 pl-6 text-center">
                                        <span className="font-mono text-brand-fg/40 group-hover:text-white transition">{i + 1}</span>
                                    </td>
                                    <td className="p-4">
                                        <Link href={`/network/profile/${p.id}`} className="block">
                                            <div className="font-bold text-white flex items-center gap-2">
                                                {p.name}
                                                {p.trend === 'up' && <ArrowUp size={12} className="text-accent-green" />}
                                                {p.trend === 'down' && <ArrowDown size={12} className="text-red-500" />}
                                            </div>
                                            <div className="text-xs text-brand-fg/50">{p.handle} • {p.role}</div>
                                        </Link>
                                    </td>
                                    <td className="p-4">
                                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border border-white/10 bg-black/40">
                                            <Medal size={12} className={i < 3 ? 'text-amber-500' : 'text-blue-400'} />
                                            {p.tier}
                                        </div>
                                    </td>
                                    <td className="p-4">
                                        <span className="font-mono font-semibold text-accent-green">{p.elo}</span>
                                    </td>
                                    <td className="p-4">
                                        <span className="font-mono text-brand-fg/70">{(p.xp / 1000).toFixed(1)}k</span>
                                    </td>
                                    <td className="p-4 pr-6 text-right">
                                        <div className="inline-flex items-center justify-end gap-1.5 text-amber-500 font-mono font-bold">
                                            {p.streak} <Flame size={14} className="fill-amber-500/20" />
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

            </div>
        </div>
    );
}
