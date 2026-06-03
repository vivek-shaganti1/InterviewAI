"use client";

import React from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import {
  DoorOpen,
  Users,
  Target,
  TrendingUp,
  ArrowRight,
  Plus,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Pause,
} from "lucide-react";
import { generateSeedData } from "@/lib/db/seed-local";

const seed = generateSeedData();
const org = seed.organizations[0]; // In a real app, this comes from the authenticated user's session

// STRICT ORGANIZATION SCOPING
const rooms = seed.rooms.filter(r => r.organizationId === org.id);
const roomIds = new Set(rooms.map(r => r.id));
const allCandidates = seed.roomCandidates.filter(c => roomIds.has(c.roomId));

const activeRooms = rooms.filter(r => r.status === 'active').length;
const totalCandidates = allCandidates.length;
const completedCandidates = allCandidates.filter(c => c.status === 'completed');
const completionRate = totalCandidates > 0 ? Math.round((completedCandidates.length / totalCandidates) * 100) : 0;
const avgScore = completedCandidates.length > 0
  ? Math.round(completedCandidates.reduce((s, c) => s + (c.overallScore || 0), 0) / completedCandidates.length)
  : 0;

const STATS = [
  { label: "Active Rooms", value: activeRooms, icon: DoorOpen, color: "text-accent-green", change: "+2 this week" },
  { label: "Total Candidates", value: totalCandidates, icon: Users, color: "text-blue-400", change: "+18 this week" },
  { label: "Completion Rate", value: `${completionRate}%`, icon: Target, color: "text-purple-400", change: "+5% vs last month" },
  { label: "Avg Score", value: `${avgScore}/100`, icon: TrendingUp, color: "text-amber-400", change: "+3 pts this month" },
];

const FUNNEL = [
  { stage: "Applied", count: totalCandidates, pct: 100 },
  { stage: "Interviewed", count: completedCandidates.length + allCandidates.filter(c => c.status === 'in_progress').length, pct: 72 },
  { stage: "Passed", count: completedCandidates.filter(c => (c.overallScore || 0) >= 75).length, pct: 45 },
  { stage: "Offered", count: Math.round(completedCandidates.filter(c => (c.overallScore || 0) >= 85).length * 0.7), pct: 18 },
  { stage: "Hired", count: Math.round(completedCandidates.filter(c => (c.overallScore || 0) >= 90).length * 0.5), pct: 8 },
];

const statusIcon: Record<string, React.ReactNode> = {
  active: <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />,
  paused: <Pause size={12} className="text-yellow-500" />,
  completed: <CheckCircle2 size={12} className="text-brand-fg/30" />,
  archived: <Clock size={12} className="text-brand-fg/20" />,
};

export default function EnterpriseDashboard() {
  return (
    <div className="space-y-8 max-w-6xl">
      {/* Welcome Header */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <h1 className="text-2xl font-black tracking-tight">
          Welcome back, <span className="text-accent-green">Jennifer</span>
        </h1>
        <p className="mt-1 text-sm text-brand-fg/40">
          {org.name} &bull; {activeRooms} active rooms &bull; {allCandidates.filter(c => c.status === 'in_progress').length} interviews in progress
        </p>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STATS.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 + i * 0.05 }}
            className="glass-panel rounded-2xl p-5 border border-brand-fg/5 dark:border-white/5"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] font-black uppercase tracking-widest text-brand-fg/30">{stat.label}</span>
              <stat.icon size={14} className={stat.color} />
            </div>
            <div className="text-3xl font-black tracking-tight">{stat.value}</div>
            <div className="mt-1.5 text-[10px] font-bold text-green-500 bg-green-500/10 px-2 py-0.5 rounded-full w-fit">
              {stat.change}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Two Column */}
      <div className="grid gap-6 lg:grid-cols-5">
        {/* Active Rooms */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="lg:col-span-3 glass-panel rounded-3xl border border-brand-fg/5 dark:border-white/5 p-6"
        >
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-sm font-black uppercase tracking-widest text-brand-fg/40">Interview Rooms</h2>
            <Link
              href="/enterprise/rooms/create"
              className="flex items-center gap-1.5 rounded-xl bg-accent-green px-3 py-1.5 text-[10px] font-black text-brand-bg hover:brightness-110 transition"
            >
              <Plus size={12} /> New Room
            </Link>
          </div>

          <div className="space-y-2.5">
            {rooms.filter(r => r.status !== 'archived').slice(0, 5).map((room, i) => {
              const candidates = allCandidates.filter(c => c.roomId === room.id);
              const completed = candidates.filter(c => c.status === 'completed').length;
              return (
                <motion.div
                  key={room.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 + i * 0.04 }}
                >
                  <Link
                    href={`/enterprise/rooms/${room.id}`}
                    className="flex items-center justify-between rounded-2xl p-3.5 border border-brand-fg/[0.03] dark:border-white/[0.03] hover:bg-brand-fg/[0.02] dark:hover:bg-white/[0.02] transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {statusIcon[room.status]}
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate group-hover:text-accent-green transition-colors">
                          {room.name}
                        </div>
                        <div className="text-[10px] text-brand-fg/30 mt-0.5">
                          {room.roomConfig?.roleTitle || 'General'} &bull; {completed}/{candidates.length} completed
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-[10px] font-bold text-brand-fg/20 bg-brand-fg/5 dark:bg-white/5 px-2 py-0.5 rounded-lg">
                        {room.roomCode}
                      </span>
                      <ArrowRight size={12} className="text-brand-fg/20 group-hover:text-accent-green transition-colors" />
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>

          <Link
            href="/enterprise/rooms"
            className="mt-4 flex items-center justify-center gap-1 text-[10px] font-bold text-accent-green hover:underline"
          >
            View all rooms <ArrowRight size={10} />
          </Link>
        </motion.div>

        {/* Hiring Funnel */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="lg:col-span-2 glass-panel rounded-3xl border border-brand-fg/5 dark:border-white/5 p-6"
        >
          <h2 className="text-sm font-black uppercase tracking-widest text-brand-fg/40 mb-5">Hiring Funnel</h2>

          <div className="space-y-4">
            {FUNNEL.map((step, i) => (
              <div key={step.stage} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-brand-fg/60">{step.stage}</span>
                  <span className="font-bold">{step.count}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-brand-fg/5 dark:bg-white/5 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${step.pct}%` }}
                    transition={{ duration: 1, delay: 0.4 + i * 0.1, ease: [0.16, 1, 0.3, 1] }}
                    className="h-full rounded-full bg-gradient-to-r from-accent-green to-accent-emerald"
                  />
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Bottom Grid: Recent Candidates & Live Feed */}
      <div className="grid gap-6 lg:grid-cols-2">
        
        {/* Recent Completed Candidates */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>
          <h2 className="text-sm font-black uppercase tracking-widest text-brand-fg/40 mb-4">Recent Candidates</h2>
          <div className="space-y-2">
            {completedCandidates.slice(0, 5).map((c, i) => {
              const room = rooms.find(r => r.id === c.roomId);
              const score = c.overallScore || 0;
              return (
                <motion.div
                  key={c.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 + i * 0.03 }}
                  className="glass-panel rounded-2xl p-3.5 border border-brand-fg/5 dark:border-white/5 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className={`h-9 w-9 rounded-xl flex items-center justify-center text-xs font-black ${
                      score >= 85 ? "bg-green-500/10 text-green-500"
                      : score >= 70 ? "bg-yellow-500/10 text-yellow-500"
                      : "bg-red-500/10 text-red-500"
                    }`}>
                      {score}
                    </div>
                    <div>
                      <div className="text-xs font-bold">{c.candidateName}</div>
                      <div className="text-[10px] text-brand-fg/30">{room?.name || 'Unknown Room'}</div>
                    </div>
                  </div>
                  <div className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full border ${
                    score >= 85 ? "border-green-500/20 bg-green-500/5 text-green-500"
                    : score >= 70 ? "border-yellow-500/20 bg-yellow-500/5 text-yellow-500"
                    : "border-red-500/20 bg-red-500/5 text-red-500"
                  }`}>
                    {score >= 85 ? 'Strong Hire' : score >= 70 ? 'Review' : 'No Hire'}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </motion.div>

        {/* Live Feed */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>
          <h2 className="text-sm font-black uppercase tracking-widest text-brand-fg/40 mb-4 flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-accent-green animate-pulse" />
            Live Command Center
          </h2>
          <div className="glass-panel rounded-3xl border border-brand-fg/5 dark:border-white/5 p-5 h-[340px] overflow-hidden flex flex-col">
            <div className="space-y-4 flex-1 overflow-y-auto pr-2 custom-scrollbar">
              {[
                { time: '12:10', text: 'Excellent Recovery on System Design', type: 'positive' },
                { time: '12:07', text: 'Suspicious Reading Pattern Detected', type: 'warning' },
                { time: '12:05', text: 'Confidence Drop Detected', type: 'neutral' },
                { time: '12:03', text: 'Strong System Design Reasoning', type: 'positive' },
                { time: '11:58', text: 'Candidate joined: Sarah Connor', type: 'neutral' }
              ].map((event, i) => (
                <div key={i} className="flex gap-3">
                  <div className="text-[10px] font-mono text-brand-fg/30 mt-0.5 w-10 shrink-0">
                    [{event.time}]
                  </div>
                  <div className={`text-xs font-medium ${
                    event.type === 'warning' ? 'text-yellow-500' :
                    event.type === 'positive' ? 'text-green-500' :
                    'text-brand-fg/70'
                  }`}>
                    {event.text}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>

      {/* AI Recommendation Panel */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55 }}>
         <div className="glass-panel rounded-3xl p-6 border border-accent-green/20 bg-accent-green/[0.02]">
           <div className="flex items-center gap-2 mb-4">
             <Target size={16} className="text-accent-green" />
             <h2 className="text-sm font-black uppercase tracking-widest text-accent-green">AI Hiring Recommendations</h2>
           </div>
           <div className="grid md:grid-cols-3 gap-6">
              <div>
                <div className="text-[10px] font-bold text-brand-fg/50 uppercase tracking-widest mb-2">Strongest Candidate</div>
                <div className="font-bold text-sm">
                    {completedCandidates.length > 0 
                        ? completedCandidates.reduce((prev, current) => (prev.overallScore || 0) > (current.overallScore || 0) ? prev : current).candidateName
                        : 'No candidates yet'}
                </div>
                <div className="text-xs text-brand-fg/50 mt-1">Exceptional architecture skills and authentic communication.</div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-brand-fg/50 uppercase tracking-widest mb-2">Highest Growth Potential</div>
                <div className="font-bold text-sm">
                    {completedCandidates.length > 1 
                        ? completedCandidates[1].candidateName
                        : 'No candidates yet'}
                </div>
                <div className="text-xs text-brand-fg/50 mt-1">Struggled initially but adapted rapidly to hints.</div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-red-500/50 uppercase tracking-widest mb-2">Suspicion Alert</div>
                <div className="font-bold text-sm">
                    {completedCandidates.length > 2
                        ? completedCandidates[completedCandidates.length - 1].candidateName
                        : 'No alerts active'}
                </div>
                <div className="text-xs text-brand-fg/50 mt-1">Multiple tab switches and reading patterns detected.</div>
              </div>
           </div>
         </div>
      </motion.div>
    </div>
  );
}
