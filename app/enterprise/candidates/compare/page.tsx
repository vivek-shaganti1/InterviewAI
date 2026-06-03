"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  Search,
  CheckCircle2,
  AlertTriangle,
  Code2,
  MessageSquare,
  Network,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { generateSeedData } from "@/lib/db/seed-local";

const seed = generateSeedData();
const allCandidates = seed.roomCandidates.filter(c => c.status === 'completed' && c.overallScore);

export default function CompareCandidatesPage() {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredCandidates = allCandidates.filter((c) =>
    (c.candidateName || c.candidateEmail).toLowerCase().includes(searchQuery.toLowerCase())
  );

  const selectedCandidates = selectedIds.map(id => allCandidates.find(c => c.id === id)!).filter(Boolean);

  const toggleCandidate = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter(i => i !== id));
    } else if (selectedIds.length < 3) {
      setSelectedIds([...selectedIds, id]);
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Link href="/enterprise/candidates" className="text-brand-fg/40 hover:text-brand-fg text-xs font-bold flex items-center gap-1 mb-2 transition-colors">
            <ChevronLeft size={12} /> Back to Pipeline
          </Link>
          <h1 className="text-2xl font-black tracking-tight">
            Compare Candidates
          </h1>
          <p className="text-sm text-brand-fg/50 mt-1">Select up to 3 candidates to compare side-by-side.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-fg/40" />
            <input
              type="text"
              placeholder="Search to compare..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-64 bg-brand-fg/5 border border-brand-fg/10 rounded-xl pl-9 pr-4 py-2 text-sm focus:outline-none focus:border-accent-green transition-colors"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Selection List */}
        <div className="lg:col-span-1 space-y-3">
          <h2 className="text-xs font-black uppercase tracking-widest text-brand-fg/40 mb-4">Eligible Candidates</h2>
          {filteredCandidates.map(c => (
            <div 
              key={c.id} 
              onClick={() => toggleCandidate(c.id)}
              className={`p-3 rounded-xl border cursor-pointer transition-all ${
                selectedIds.includes(c.id) 
                  ? 'bg-accent-green/10 border-accent-green text-brand-fg' 
                  : 'glass-panel border-brand-fg/10 hover:border-brand-fg/30'
              }`}
            >
              <div className="flex justify-between items-center">
                <div>
                  <div className="font-bold text-sm truncate">{c.candidateName || c.candidateEmail}</div>
                  <div className="text-[10px] text-brand-fg/50">Score: {c.overallScore}</div>
                </div>
                {selectedIds.includes(c.id) && <CheckCircle2 size={16} className="text-accent-green" />}
              </div>
            </div>
          ))}
        </div>

        {/* Comparison Board */}
        <div className="lg:col-span-3">
          {selectedCandidates.length === 0 ? (
            <div className="h-full min-h-[400px] flex flex-col items-center justify-center glass-panel rounded-3xl border border-brand-fg/10 border-dashed">
              <Code2 size={32} className="text-brand-fg/20 mb-4" />
              <p className="text-brand-fg/40 font-medium">Select candidates from the left to begin comparison.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {selectedCandidates.map((c, i) => {
                // Mock metrics based on overall score for realism
                const techScore = Math.min(100, (c.overallScore || 0) + (Math.random() * 10 - 5));
                const commScore = Math.min(100, (c.overallScore || 0) + (Math.random() * 20 - 10));
                const archScore = Math.min(100, (c.overallScore || 0) + (Math.random() * 15 - 5));
                const isSuspicious = (c.overallScore || 0) > 95 && Math.random() > 0.5;

                return (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: i * 0.1 }}
                    key={c.id} 
                    className="glass-panel rounded-3xl border border-brand-fg/10 p-6 flex flex-col"
                  >
                    <div className="text-center mb-6 pb-6 border-b border-brand-fg/10">
                      <div className="w-16 h-16 rounded-full bg-brand-fg/5 border border-brand-fg/10 flex items-center justify-center text-xl font-black mx-auto mb-3">
                        {c.candidateName ? c.candidateName.charAt(0) : '?'}
                      </div>
                      <h3 className="font-bold text-lg truncate">{c.candidateName}</h3>
                      <p className="text-xs text-brand-fg/50">{c.candidateEmail}</p>
                    </div>

                    <div className="space-y-6 flex-1">
                      {/* Overall Score */}
                      <div>
                        <div className="flex justify-between text-xs font-bold mb-2">
                          <span className="text-brand-fg/50">OVERALL</span>
                          <span className={c.overallScore! >= 85 ? 'text-green-500' : 'text-yellow-500'}>{c.overallScore}/100</span>
                        </div>
                        <div className="h-1.5 bg-brand-fg/5 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${c.overallScore! >= 85 ? 'bg-green-500' : 'bg-yellow-500'}`} style={{ width: `${c.overallScore}%` }} />
                        </div>
                      </div>

                      {/* Tech Score */}
                      <div>
                        <div className="flex justify-between text-xs font-bold mb-2">
                          <span className="text-brand-fg/50 flex items-center gap-1"><Code2 size={12}/> TECH</span>
                          <span>{Math.round(techScore)}</span>
                        </div>
                        <div className="h-1.5 bg-brand-fg/5 rounded-full overflow-hidden">
                          <div className="h-full rounded-full bg-cyan-500" style={{ width: `${techScore}%` }} />
                        </div>
                      </div>

                      {/* Comm Score */}
                      <div>
                        <div className="flex justify-between text-xs font-bold mb-2">
                          <span className="text-brand-fg/50 flex items-center gap-1"><MessageSquare size={12}/> COMM</span>
                          <span>{Math.round(commScore)}</span>
                        </div>
                        <div className="h-1.5 bg-brand-fg/5 rounded-full overflow-hidden">
                          <div className="h-full rounded-full bg-purple-500" style={{ width: `${commScore}%` }} />
                        </div>
                      </div>

                      {/* Arch Score */}
                      <div>
                        <div className="flex justify-between text-xs font-bold mb-2">
                          <span className="text-brand-fg/50 flex items-center gap-1"><Network size={12}/> ARCHITECTURE</span>
                          <span>{Math.round(archScore)}</span>
                        </div>
                        <div className="h-1.5 bg-brand-fg/5 rounded-full overflow-hidden">
                          <div className="h-full rounded-full bg-indigo-500" style={{ width: `${archScore}%` }} />
                        </div>
                      </div>
                    </div>

                    {/* Telemetry Alerts */}
                    <div className="mt-6 pt-6 border-t border-brand-fg/10">
                      <div className="text-[10px] font-black uppercase tracking-widest text-brand-fg/40 mb-3">AI Intelligence</div>
                      {isSuspicious ? (
                        <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-2">
                          <AlertTriangle size={14} className="text-red-500 shrink-0 mt-0.5" />
                          <div className="text-xs text-red-500 font-medium">Suspicious tab-switching pattern detected during technical challenge.</div>
                        </div>
                      ) : (
                        <div className="p-3 bg-accent-green/10 border border-accent-green/20 rounded-xl flex items-start gap-2">
                          <Zap size={14} className="text-accent-green shrink-0 mt-0.5" />
                          <div className="text-xs text-accent-green font-medium">Consistent authenticity across all answers. Strong eye contact.</div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
