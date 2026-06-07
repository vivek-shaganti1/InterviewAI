"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Users, UserPlus, UserX, UserCheck, Clock, ShieldAlert, Sparkles, AlertCircle } from "lucide-react";

export default function RecruiterDashboardMock() {
  const [activeCandidates, setActiveCandidates] = useState([
    { id: 1, name: "Sarah Connor", role: "DevSecOps", score: 92, status: "STRONG HIRE", avatar: "SC" },
    { id: 2, name: "John Doe", role: "Backend Engineer", score: 85, status: "HIRE", avatar: "JD" },
    { id: 3, name: "Jane Smith", role: "Frontend Dev", score: 71, status: "BORDERLINE", avatar: "JS" },
    { id: 4, name: "Alex Johnson", role: "Data Scientist", score: 45, status: "NO HIRE", avatar: "AJ" },
  ]);

  // Simulate streaming updates
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveCandidates(prev => {
        const copy = [...prev];
        // randomly update a score to simulate live streaming
        const idxToUpdate = Math.floor(Math.random() * copy.length);
        const jitter = Math.floor(Math.random() * 3) - 1; // -1, 0, 1
        copy[idxToUpdate].score = Math.max(0, Math.min(100, copy[idxToUpdate].score + jitter));
        return copy;
      });
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  const getStatusColor = (status: string) => {
    if (status === "STRONG HIRE") return "text-[#00ff87] bg-[#00ff87]/10 border-[#00ff87]/20";
    if (status === "HIRE") return "text-emerald-400 bg-emerald-400/10 border-emerald-400/20";
    if (status === "BORDERLINE") return "text-amber-400 bg-amber-400/10 border-amber-400/20";
    return "text-red-400 bg-red-400/10 border-red-400/20";
  };

  return (
    <div className="w-full dark:bg-[#0a0a0c] bg-white border dark:border-white/10 border-black/10 rounded-[2rem] overflow-hidden shadow-2xl flex flex-col font-sans">
      {/* Top Nav Mock */}
      <div className="h-14 border-b dark:border-white/5 border-black/5 flex items-center justify-between px-6 dark:bg-white/[0.02] bg-black/5">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-red-500" />
          <div className="w-3 h-3 rounded-full bg-amber-500" />
          <div className="w-3 h-3 rounded-full bg-green-500" />
        </div>
        <div className="text-[10px] uppercase tracking-widest text-brand-fg/40 font-mono">Recruiter OS Preview</div>
        <div className="w-8 h-8 rounded-full dark:bg-white/10 bg-black/10 border dark:border-white/20 border-black/20" />
      </div>

      <div className="flex-1 p-8 grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Sidebar Metrics */}
        <div className="lg:col-span-1 space-y-4">
          <div className="dark:bg-white/5 bg-black/5 border dark:border-white/5 border-black/5 rounded-2xl p-5">
            <div className="flex items-center gap-3 text-brand-fg/60 mb-2"><ActivityIcon /> <span className="text-xs uppercase tracking-widest font-mono">Active</span></div>
            <div className="text-3xl font-black dark:text-white text-black">12</div>
          </div>
          <div className="dark:bg-white/5 bg-black/5 border dark:border-white/5 border-black/5 rounded-2xl p-5">
            <div className="flex items-center gap-3 text-brand-fg/60 mb-2"><Users size={16} /> <span className="text-xs uppercase tracking-widest font-mono">Total</span></div>
            <div className="text-3xl font-black dark:text-white text-black">124</div>
          </div>
          <div className="bg-[#00ff87]/5 border border-[#00ff87]/10 rounded-2xl p-5">
            <div className="flex items-center gap-3 text-[#00ff87] mb-2"><UserCheck size={16} /> <span className="text-xs uppercase tracking-widest font-mono">Shortlisted</span></div>
            <div className="text-3xl font-black text-[#00ff87]">37</div>
          </div>
          <div className="bg-red-500/5 border border-red-500/10 rounded-2xl p-5">
            <div className="flex items-center gap-3 text-red-500 mb-2"><UserX size={16} /> <span className="text-xs uppercase tracking-widest font-mono">Rejected</span></div>
            <div className="text-3xl font-black text-red-500">61</div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="lg:col-span-3 flex flex-col gap-6">
          
          {/* AI Insights Banner */}
          <div className="bg-blue-500/10 border border-blue-500/20 rounded-2xl p-5 flex items-start gap-4">
            <Sparkles className="text-blue-400 shrink-0 mt-0.5" size={20} />
            <div>
              <h4 className="text-sm font-bold text-blue-400 uppercase tracking-widest font-mono mb-1">AI Hiring Insight</h4>
              <p className="text-xs text-blue-100/70 leading-relaxed">
                Sarah Connor's system design capabilities rank in the top 2% of all candidates processed globally this year. The consensus engine strongly recommends moving to offer stage immediately.
              </p>
            </div>
          </div>

          {/* Live Candidate Table */}
          <div className="dark:bg-white/5 bg-black/5 border dark:border-white/5 border-black/5 rounded-2xl overflow-hidden flex-1">
            <div className="grid grid-cols-12 gap-4 px-6 py-4 border-b dark:border-white/5 border-black/5 dark:bg-black/40 bg-black/5 text-[10px] uppercase tracking-widest text-brand-fg/50 font-mono">
              <div className="col-span-5">Candidate</div>
              <div className="col-span-3 text-center">AI Score</div>
              <div className="col-span-4 text-right">Recommendation</div>
            </div>
            
            <div className="divide-y divide-white/5">
              <AnimatePresence>
                {activeCandidates.map(cand => (
                  <motion.div 
                    key={cand.id}
                    layout
                    className="grid grid-cols-12 gap-4 px-6 py-4 items-center dark:hover:bg-white/[0.02] hover:bg-black/[0.02] transition-colors cursor-pointer"
                  >
                    <div className="col-span-5 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-gray-700 to-gray-500 flex items-center justify-center text-[10px] font-bold dark:text-white text-black shadow-inner">
                        {cand.avatar}
                      </div>
                      <div>
                        <div className="text-sm font-bold dark:text-white text-black">{cand.name}</div>
                        <div className="text-[10px] text-brand-fg/50 uppercase tracking-widest mt-0.5">{cand.role}</div>
                      </div>
                    </div>
                    
                    <div className="col-span-3 flex items-center justify-center">
                      <motion.div 
                        key={cand.score}
                        initial={{ scale: 1.2, color: '#00ff87' }}
                        animate={{ scale: 1, color: '#ffffff' }}
                        className="font-mono text-lg font-bold"
                      >
                        {cand.score}
                      </motion.div>
                    </div>

                    <div className="col-span-4 flex justify-end">
                      <div className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border ${getStatusColor(cand.status)}`}>
                        {cand.status}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

function ActivityIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}
