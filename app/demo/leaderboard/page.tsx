"use client";

import { motion } from "framer-motion";
import { Trophy, TrendingUp, Medal, Star, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";

export default function DemoLeaderboardPage() {
    const router = useRouter();
    
    const leaderboardData = [
        { name: "Sarah Jenkins", role: "Senior Frontend", score: 92, status: "Strong Hire", trend: "up" },
        { name: "Michael Chen", role: "Backend Systems", score: 88, status: "Hire", trend: "up" },
        { name: "Elena Rodriguez", role: "DevOps Engineer", score: 85, status: "Hire", trend: "flat" },
        { name: "David Kim", role: "Senior Frontend", score: 71, status: "No Hire", trend: "down" },
        { name: "James Wilson", role: "Backend Systems", score: 64, status: "No Hire", trend: "down" },
    ];

    return (
        <div className="min-h-screen bg-brand-bg text-brand-fg p-6 md:p-12 font-sans relative overflow-hidden">
            {/* Background Glow */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[300px] bg-accent-green/10 blur-[100px] -z-10 rounded-full" />
            
            <div className="max-w-5xl mx-auto">
                <header className="mb-12 flex items-center justify-between">
                    <div>
                        <h1 className="text-4xl font-black tracking-tight mb-2">Global Leaderboard</h1>
                        <p className="text-brand-fg/50 font-medium">Enterprise Candidate Rankings — Q3 Hiring Sprint</p>
                    </div>
                    <div className="flex gap-4">
                        <div className="px-6 py-3 glass-panel rounded-2xl border border-white/5 flex flex-col items-center justify-center">
                            <span className="text-2xl font-black text-accent-green">142</span>
                            <span className="text-[10px] font-bold uppercase tracking-widest text-brand-fg/40">Total Evaluated</span>
                        </div>
                        <div className="px-6 py-3 glass-panel rounded-2xl border border-white/5 flex flex-col items-center justify-center">
                            <span className="text-2xl font-black text-white">14</span>
                            <span className="text-[10px] font-bold uppercase tracking-widest text-brand-fg/40">Offers Extended</span>
                        </div>
                    </div>
                </header>

                <div className="glass-panel rounded-3xl border border-white/10 overflow-hidden bg-black/20 backdrop-blur-3xl shadow-2xl">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-white/10 text-xs font-bold uppercase tracking-widest text-brand-fg/40">
                                <th className="p-6">Rank</th>
                                <th className="p-6">Candidate</th>
                                <th className="p-6">Target Role</th>
                                <th className="p-6 text-center">AI Score</th>
                                <th className="p-6 text-right">Verdict</th>
                                <th className="p-6"></th>
                            </tr>
                        </thead>
                        <tbody>
                            {leaderboardData.map((c, i) => (
                                <motion.tr 
                                    key={i}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: i * 0.1 }}
                                    className="border-b border-white/5 hover:bg-white/5 transition group cursor-pointer"
                                    onClick={() => i === 0 ? router.push('/demo/report') : null}
                                >
                                    <td className="p-6">
                                        {i === 0 ? <Trophy className="text-yellow-400 drop-shadow-[0_0_10px_rgba(250,204,21,0.5)]" size={24} /> : 
                                         i === 1 ? <Medal className="text-gray-300" size={24} /> : 
                                         i === 2 ? <Medal className="text-amber-600" size={24} /> : 
                                         <span className="font-bold text-brand-fg/30 pl-2">{i+1}</span>}
                                    </td>
                                    <td className="p-6 font-bold text-lg">{c.name}</td>
                                    <td className="p-6 text-brand-fg/60 font-medium">{c.role}</td>
                                    <td className="p-6 text-center">
                                        <div className="inline-flex items-center justify-center w-12 h-12 rounded-full border-2 border-white/10 font-black">
                                            {c.score}
                                        </div>
                                    </td>
                                    <td className="p-6 text-right">
                                        <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest border
                                            ${c.status === 'Strong Hire' ? 'bg-accent-green/10 text-accent-green border-accent-green/30' : 
                                              c.status === 'Hire' ? 'bg-white/10 text-white border-white/20' : 
                                              'bg-red-500/10 text-red-500 border-red-500/30'}`}
                                        >
                                            {c.status}
                                        </span>
                                    </td>
                                    <td className="p-6 text-right">
                                        <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                            <ChevronRight size={16} />
                                        </div>
                                    </td>
                                </motion.tr>
                            ))}
                        </tbody>
                    </table>
                </div>

            </div>
        </div>
    );
}
