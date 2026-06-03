"use client";

import { motion } from "framer-motion";
import { Users, Activity, ShieldAlert, Target } from "lucide-react";
import Link from "next/link";

export default function DashboardOverview() {
    // Mock Data for UI presentation until DB is wired
    const stats = [
        { title: "Active Candidates", value: "24", icon: <Users size={20} className="text-blue-400" /> },
        { title: "Interviews Today", value: "8", icon: <Activity size={20} className="text-accent-green" /> },
        { title: "Avg Technical Score", value: "7.2", icon: <Target size={20} className="text-emerald-400" /> },
        { title: "Suspicious Flags", value: "3", icon: <ShieldAlert size={20} className="text-amber-500" /> },
    ];

    const recentInterviews = [
        { id: "1", name: "Alex Chen", role: "Senior Frontend Engineer", score: 8.5, status: "Strong Hire", time: "2 hours ago" },
        { id: "2", name: "Sarah Jenkins", role: "Backend Developer", score: 4.2, status: "Reject", time: "5 hours ago", flag: "High Cheating Risk" },
        { id: "3", name: "David Kim", role: "Fullstack Engineer", score: 6.8, status: "Borderline", time: "1 day ago" },
    ];

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <header className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Organization Overview</h1>
                    <p className="text-brand-fg/60 mt-1">Enterprise Hiring Intelligence Pipeline</p>
                </div>
                <button 
                    onClick={() => alert("Demo Enterprise Datasets Loaded Successfully!")}
                    className="flex items-center gap-2 rounded-xl border border-accent-green/30 bg-accent-green/10 px-4 py-2 text-sm font-semibold text-accent-green hover:bg-accent-green/20 transition-all"
                >
                    Load Demo Datasets
                </button>
            </header>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {stats.map((stat, i) => (
                    <div key={i} className="glass-panel p-6 rounded-2xl border border-white/5 bg-brand-bg/40">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-sm font-medium text-brand-fg/60">{stat.title}</h3>
                            <div className="p-2 bg-white/5 rounded-lg">{stat.icon}</div>
                        </div>
                        <div className="text-3xl font-bold">{stat.value}</div>
                    </div>
                ))}
            </div>

            {/* Recent Interviews Table */}
            <div className="glass-panel rounded-3xl border border-white/5 bg-brand-bg/40 overflow-hidden">
                <div className="p-6 border-b border-white/5 flex items-center justify-between">
                    <h2 className="text-lg font-semibold">Recent Interviews</h2>
                    <button className="text-sm text-accent-green hover:underline">View All</button>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-white/5 text-brand-fg/60">
                            <tr>
                                <th className="px-6 py-4 font-medium">Candidate</th>
                                <th className="px-6 py-4 font-medium">Role</th>
                                <th className="px-6 py-4 font-medium">Score</th>
                                <th className="px-6 py-4 font-medium">Status</th>
                                <th className="px-6 py-4 font-medium">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {recentInterviews.map((interview) => (
                                <tr key={interview.id} className="hover:bg-white/[0.02] transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="font-medium text-brand-fg">{interview.name}</div>
                                        <div className="text-xs text-brand-fg/40">{interview.time}</div>
                                    </td>
                                    <td className="px-6 py-4 text-brand-fg/80">{interview.role}</td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            <span className="font-bold">{interview.score}</span>
                                            <div className="w-16 h-1.5 bg-white/10 rounded-full overflow-hidden">
                                                <div 
                                                    className={`h-full rounded-full ${interview.score >= 8 ? 'bg-accent-green' : interview.score >= 6 ? 'bg-amber-500' : 'bg-red-500'}`}
                                                    style={{ width: `${(interview.score / 10) * 100}%` }}
                                                />
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                                            interview.status.includes('Hire') ? 'bg-accent-green/10 text-accent-green border-accent-green/20' : 
                                            interview.status === 'Reject' ? 'bg-red-500/10 text-red-400 border-red-500/20' : 
                                            'bg-amber-500/10 text-amber-500 border-amber-500/20'
                                        }`}>
                                            {interview.status}
                                        </span>
                                        {interview.flag && (
                                            <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border bg-red-500/10 text-red-400 border-red-500/20">
                                                {interview.flag}
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4">
                                        <Link href={`/dashboard/replay/${interview.id}`} className="text-accent-green hover:text-emerald-400 font-medium transition-colors">
                                            Watch Replay &rarr;
                                        </Link>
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
