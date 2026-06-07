"use client";
import React from 'react';
import { motion } from 'framer-motion';

export default function ScoringSystemPage() {
  return (
    <div className="min-h-screen bg-[#050505] text-white p-8 font-sans selection:bg-[#00ff87] selection:text-black">
      <div className="max-w-6xl mx-auto space-y-12">
        <header>
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-5xl font-extrabold tracking-tight mb-4"
          >
            Scoring <span className="text-[#00ff87]">System</span>
          </motion.h1>
          <p className="text-xl text-gray-400">
            A deterministic, rubric-driven evaluation pipeline that guarantees zero-bias, equitable candidate assessment.
          </p>
        </header>

        <section className="bg-white/5 border border-white/10 rounded-2xl p-8 backdrop-blur-md">
          <h2 className="text-3xl font-semibold mb-6">The Multi-Dimensional Rubric</h2>
          <div className="space-y-6">
            <p className="text-gray-300">
              Unlike generic LLM summaries ("The candidate did well"), our scoring system outputs deterministic numeric scores across highly specific axes defined by the hiring team prior to the interview.
            </p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-[#0c0c0c] p-6 rounded-xl border border-white/5">
                <h3 className="text-[#00ff87] font-bold text-lg mb-2">Technical Execution</h3>
                <ul className="text-sm text-gray-400 space-y-2">
                  <li className="flex justify-between"><span>Algorithmic Complexity</span> <span className="text-white">95/100</span></li>
                  <li className="flex justify-between"><span>Code Cleanliness</span> <span className="text-white">88/100</span></li>
                  <li className="flex justify-between"><span>Edge Case Handling</span> <span className="text-white">70/100</span></li>
                </ul>
                <div className="w-full bg-gray-800 h-1 mt-4 rounded-full"><div className="bg-[#00ff87] h-full w-[84%]"></div></div>
              </div>

              <div className="bg-[#0c0c0c] p-6 rounded-xl border border-white/5">
                <h3 className="text-[#00ff87] font-bold text-lg mb-2">Behavioral Attributes</h3>
                <ul className="text-sm text-gray-400 space-y-2">
                  <li className="flex justify-between"><span>Communication Clarity</span> <span className="text-white">92/100</span></li>
                  <li className="flex justify-between"><span>Conflict Resolution (STAR)</span> <span className="text-white">85/100</span></li>
                  <li className="flex justify-between"><span>System Design Rationale</span> <span className="text-white">90/100</span></li>
                </ul>
                <div className="w-full bg-gray-800 h-1 mt-4 rounded-full"><div className="bg-[#00ff87] h-full w-[89%]"></div></div>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-black border border-white/10 rounded-2xl p-8">
          <h2 className="text-2xl font-semibold mb-4 text-white">Confidence Intervals</h2>
          <p className="text-gray-400 mb-6 text-sm">
            Every score emitted by the platform includes a confidence interval. If a candidate solves a problem perfectly but takes exactly 2 seconds (suggesting a potential copy-paste, circumventing telemetry), the score may remain high, but the confidence interval drops sharply, flagging the session for human review.
          </p>

          <div className="relative h-32 w-full mt-8">
            <motion.svg width="100%" height="100%" preserveAspectRatio="none">
              <defs>
                <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00ff87" stopOpacity="0.5" />
                  <stop offset="100%" stopColor="#00ff87" stopOpacity="0" />
                </linearGradient>
              </defs>
              <motion.path 
                d="M 0 100 Q 150 20, 300 80 T 600 50 T 1000 10 L 1000 120 L 0 120 Z" 
                fill="url(#scoreGrad)" 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 2 }}
              />
              <motion.path 
                d="M 0 100 Q 150 20, 300 80 T 600 50 T 1000 10" 
                fill="none" 
                stroke="#00ff87" 
                strokeWidth="3"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 2, ease: "easeOut" }}
              />
            </motion.svg>
            <div className="absolute top-2 right-4 text-xs font-mono text-[#00ff87]">Aggregate Signal Curve</div>
          </div>
        </section>
      </div>
    </div>
  );
}
