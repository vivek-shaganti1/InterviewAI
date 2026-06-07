"use client";
import React from 'react';
import { motion } from 'framer-motion';

export default function RecruiterOSPage() {
  return (
    <div className="min-h-screen bg-[#050505] text-white p-8 font-sans selection:bg-[#00ff87] selection:text-black">
      <div className="max-w-6xl mx-auto space-y-12">
        <header>
          <motion.h1 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-5xl font-extrabold tracking-tight mb-4"
          >
            Recruiter<span className="text-[#00ff87]">OS</span>
          </motion.h1>
          <p className="text-xl text-gray-400">
            The mission control center for high-velocity hiring teams. Manage pipelines, configure AI agents, and review detailed candidate dossiers.
          </p>
        </header>

        <section className="bg-white/5 border border-white/10 rounded-2xl p-8 backdrop-blur-md">
          <h2 className="text-3xl font-semibold mb-8">Pipeline Command Center</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
            {['Total Candidates', 'Interviews Completed', 'Average Score', 'Flagged Reviews'].map((stat, i) => (
              <div key={i} className="bg-black border border-white/10 rounded-xl p-4 flex flex-col justify-center">
                <span className="text-gray-500 text-xs uppercase font-bold tracking-wider mb-1">{stat}</span>
                <span className="text-[#00ff87] text-3xl font-bold">
                  {i === 0 ? '14,203' : i === 1 ? '12,450' : i === 2 ? '78.4' : '312'}
                </span>
              </div>
            ))}
          </div>

          <div className="bg-[#0a0a0a] rounded-xl border border-white/5 p-6">
            <h3 className="text-xl font-semibold mb-4 text-white">Dynamic AI Configuration</h3>
            <p className="text-gray-400 text-sm mb-6">
              RecruiterOS allows non-technical users to calibrate the AI Interviewer's personality, strictness, and technical focus via an intuitive visual interface, completely abstracting the complex prompt engineering layer.
            </p>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-mono text-gray-300">Technical Rigor</span>
                <input type="range" className="w-1/2 accent-[#00ff87]" defaultValue={80} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-mono text-gray-300">Empathy & Warmth</span>
                <input type="range" className="w-1/2 accent-[#00ff87]" defaultValue={60} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-mono text-gray-300">Hint Propensity</span>
                <input type="range" className="w-1/2 accent-[#00ff87]" defaultValue={30} />
              </div>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-gradient-to-br from-[#111] to-[#050505] p-8 rounded-2xl border border-white/10">
            <h3 className="text-2xl font-bold text-white mb-4">ATS Integrations</h3>
            <p className="text-gray-400 text-sm leading-relaxed mb-6">
              RecruiterOS acts as middleware between the AI Inference Engine and your source of truth. We offer deeply integrated, bi-directional sync with Greenhouse, Lever, and Workday.
            </p>
            <div className="flex space-x-4">
              <div className="px-4 py-2 bg-white/10 rounded text-xs font-bold text-white">Greenhouse</div>
              <div className="px-4 py-2 bg-white/10 rounded text-xs font-bold text-white">Lever</div>
              <div className="px-4 py-2 bg-white/10 rounded text-xs font-bold text-white">Workday</div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-[#111] to-[#050505] p-8 rounded-2xl border border-white/10">
            <h3 className="text-2xl font-bold text-white mb-4">Candidate Dossiers</h3>
            <p className="text-gray-400 text-sm leading-relaxed">
              Upon completion, RecruiterOS generates an immutable, deeply analytical dossier. This includes the aggregate score, sub-scores, full code execution history, the time-synced Replay Engine link, and a concise AI-generated executive summary of the candidate's strengths and weaknesses.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
