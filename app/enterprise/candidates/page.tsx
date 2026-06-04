"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Search,
  Filter,
  MoreHorizontal,
  Plus,
  ArrowUpRight,
  MessageSquare,
  AlertTriangle,
  Code2,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { generateSeedData } from "@/lib/db/seed-local";

import { useEffect } from "react";
// Mocks will be loaded in the component if isDemo is true

const STAGES = [
  { id: "applied", label: "Applied", color: "bg-brand-fg/5 text-brand-fg/60" },
  { id: "screening", label: "Screening", color: "bg-blue-500/10 text-blue-500" },
  { id: "scheduled", label: "Scheduled", color: "bg-purple-500/10 text-purple-500" },
  { id: "interview_in_progress", label: "In Progress", color: "bg-orange-500/10 text-orange-500" },
  { id: "technical_review", label: "Tech Review", color: "bg-cyan-500/10 text-cyan-500" },
  { id: "behavioral_review", label: "Behavioral", color: "bg-pink-500/10 text-pink-500" },
  { id: "team_review", label: "Team Review", color: "bg-indigo-500/10 text-indigo-500" },
  { id: "shortlisted", label: "Shortlisted", color: "bg-accent-green/10 text-accent-green" },
  { id: "offered", label: "Offered", color: "bg-yellow-500/10 text-yellow-500" },
  { id: "hired", label: "Hired", color: "bg-green-500/10 text-green-500" },
  { id: "rejected", label: "Rejected", color: "bg-red-500/10 text-red-500" },
];

export default function CandidatesPipelinePage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [isDemo, setIsDemo] = useState(true);

  useEffect(() => {
    setIsDemo(true);
  }, []);

  const seed = isDemo ? generateSeedData() : { roomCandidates: [], rooms: [] };
  const allCandidates = seed.roomCandidates;
  const rooms = seed.rooms;
  
  // Distribute candidates to random stages for demo purposes since we don't have real pipeline statuses
  const candidatesWithStages = allCandidates.map((c: any, i: number) => ({
    ...c,
    pipelineStatus: c.status === 'completed' 
      ? (c.overallScore! >= 85 ? 'shortlisted' : c.overallScore! >= 70 ? 'technical_review' : 'rejected')
      : (c.status === 'in_progress' ? 'interview_in_progress' : 'applied'),
    roomName: rooms.find((r: any) => r.id === c.roomId)?.name || 'General Role',
  }));

  const filteredCandidates = candidatesWithStages.filter((c) =>
    (c.candidateName || c.candidateEmail).toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="h-[calc(100vh-theme(spacing.16))] flex flex-col p-6 space-y-6 overflow-hidden">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
            Hiring Pipeline
            {isDemo && <span className="text-[10px] bg-accent-green/20 text-accent-green px-2 py-1 rounded-full uppercase tracking-widest border border-accent-green/30">Demo Account</span>}
          </h1>
          <p className="text-sm text-brand-fg/50 mt-1">Manage candidates across all stages.</p>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-fg/40" />
            <input
              type="text"
              placeholder="Search candidates..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-64 bg-brand-fg/5 border border-brand-fg/10 rounded-xl pl-9 pr-4 py-2 text-sm focus:outline-none focus:border-accent-green transition-colors"
            />
          </div>
          <button className="flex items-center gap-2 px-4 py-2 bg-brand-fg/5 border border-brand-fg/10 rounded-xl text-sm font-bold hover:bg-brand-fg/10 transition-colors">
            <Filter size={16} /> Filters
          </button>
          <Link
            href="/enterprise/candidates/compare"
            className="flex items-center gap-2 px-4 py-2 bg-accent-green text-brand-bg rounded-xl text-sm font-bold shadow-[0_0_15px_rgba(34,197,94,0.3)] hover:brightness-110 transition"
          >
            <Code2 size={16} /> Compare Candidates
          </Link>
        </div>
      </div>

      {/* Kanban Board */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden pb-4">
        <div className="flex gap-4 h-full min-w-max">
          {STAGES.map((stage) => {
            const stageCandidates = filteredCandidates.filter(c => c.pipelineStatus === stage.id);
            return (
              <div key={stage.id} className="w-80 h-full flex flex-col bg-brand-fg/[0.02] border border-brand-fg/5 rounded-2xl p-3 shrink-0">
                <div className="flex items-center justify-between mb-4 px-2">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${stage.color.split(' ')[0].replace('/10', '')}`} />
                    <span className="text-xs font-black uppercase tracking-widest text-brand-fg/60">
                      {stage.label}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-brand-fg/40 bg-brand-fg/5 px-2 py-0.5 rounded-full">
                    {stageCandidates.length}
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto space-y-3 pr-1 custom-scrollbar">
                  {stageCandidates.map((c) => (
                    <div
                      key={c.id}
                      className="glass-panel p-4 rounded-xl border border-brand-fg/10 hover:border-brand-fg/20 transition-colors cursor-grab active:cursor-grabbing group"
                    >
                      <div className="flex justify-between items-start mb-2">
                        <div className="font-bold text-sm truncate pr-2">
                          {c.candidateName || c.candidateEmail}
                        </div>
                        <button className="text-brand-fg/30 hover:text-brand-fg opacity-0 group-hover:opacity-100 transition-opacity">
                          <MoreHorizontal size={16} />
                        </button>
                      </div>
                      
                      <div className="text-[10px] font-medium text-brand-fg/50 mb-3 truncate">
                        {c.roomName}
                      </div>
                      
                      <div className="flex items-center gap-2 mb-3">
                        {c.overallScore !== null && c.overallScore !== undefined ? (
                          <div className={`text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 ${
                            c.overallScore >= 85 ? 'bg-green-500/10 text-green-500' :
                            c.overallScore >= 70 ? 'bg-yellow-500/10 text-yellow-500' :
                            'bg-red-500/10 text-red-500'
                          }`}>
                            <TrendingUp size={10} />
                            Score: {c.overallScore}
                          </div>
                        ) : null}
                        {c.overallScore && c.overallScore > 90 ? (
                          <div className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-500 flex items-center gap-1">
                            <AlertTriangle size={10} /> Suspicion
                          </div>
                        ) : null}
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-brand-fg/5">
                        <div className="flex -space-x-2">
                          <div className="w-6 h-6 rounded-full bg-brand-fg/10 border border-brand-bg flex items-center justify-center text-[8px] font-bold">JW</div>
                          <div className="w-6 h-6 rounded-full bg-brand-fg/10 border border-brand-bg flex items-center justify-center text-[8px] font-bold"><Plus size={10}/></div>
                        </div>
                        <div className="flex items-center gap-2">
                          <MessageSquare size={12} className="text-brand-fg/30" />
                          <span className="text-[10px] font-bold text-brand-fg/40">2</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
