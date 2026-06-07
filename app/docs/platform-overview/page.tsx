"use client";
import React from 'react';
import { motion } from 'framer-motion';

export default function PlatformOverview() {
  return (
    <div className="min-h-screen bg-[#050505] text-white p-8 font-sans selection:bg-[#00ff87] selection:text-black">
      <div className="max-w-6xl mx-auto space-y-12">
        <header>
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-5xl font-extrabold tracking-tight mb-4"
          >
            Platform <span className="text-[#00ff87]">Overview</span>
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-xl text-gray-400"
          >
            The world's most advanced autonomous AI interviewing platform, built for enterprise scale and zero-bias hiring.
          </motion.p>
        </header>
        
        <motion.section 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className="bg-white/5 border border-white/10 rounded-2xl p-8 backdrop-blur-md"
        >
          <h2 className="text-3xl font-semibold mb-6">Core Architecture Map</h2>
          <div className="flex justify-center my-10 overflow-hidden">
            <motion.svg width="600" height="400" viewBox="0 0 600 400" className="w-full h-auto max-w-3xl">
              <defs>
                <linearGradient id="neon" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#00ff87" />
                  <stop offset="100%" stopColor="#028043" />
                </linearGradient>
              </defs>
              <motion.circle cx="300" cy="200" r="80" fill="url(#neon)" opacity="0.2" animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }} />
              <circle cx="300" cy="200" r="50" fill="url(#neon)" />
              <text x="300" y="205" textAnchor="middle" fill="#050505" fontWeight="bold">AI Core</text>
              
              <g stroke="#00ff87" strokeWidth="2" strokeDasharray="5,5">
                <motion.line x1="150" y1="100" x2="260" y2="170" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2, repeat: Infinity }} />
                <motion.line x1="450" y1="100" x2="340" y2="170" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2, delay: 0.5, repeat: Infinity }} />
                <motion.line x1="150" y1="300" x2="260" y2="230" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2, delay: 1, repeat: Infinity }} />
                <motion.line x1="450" y1="300" x2="340" y2="230" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2, delay: 1.5, repeat: Infinity }} />
              </g>

              <rect x="70" y="70" width="100" height="60" rx="10" fill="#111" stroke="#333" />
              <text x="120" y="105" textAnchor="middle" fill="#fff" fontSize="12">Telemetry</text>

              <rect x="430" y="70" width="100" height="60" rx="10" fill="#111" stroke="#333" />
              <text x="480" y="105" textAnchor="middle" fill="#fff" fontSize="12">Scoring</text>

              <rect x="70" y="270" width="100" height="60" rx="10" fill="#111" stroke="#333" />
              <text x="120" y="305" textAnchor="middle" fill="#fff" fontSize="12">RecruiterOS</text>

              <rect x="430" y="270" width="100" height="60" rx="10" fill="#111" stroke="#333" />
              <text x="480" y="305" textAnchor="middle" fill="#fff" fontSize="12">Integrations</text>
            </motion.svg>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-gray-300 mt-12">
            <div className="p-6 bg-black/40 rounded-xl border border-white/5">
              <h3 className="text-[#00ff87] text-xl font-bold mb-2">Real-time Inference</h3>
              <p>Our platform leverages sub-200ms latency LLMs to conduct human-like, dynamic technical and behavioral interviews at scale. Every interaction is context-aware and deeply personalized to the candidate's responses.</p>
            </div>
            <div className="p-6 bg-black/40 rounded-xl border border-white/5">
              <h3 className="text-[#00ff87] text-xl font-bold mb-2">Multi-modal Anti-Cheat</h3>
              <p>Advanced gaze tracking, keystroke dynamics, and audio-environment analysis run locally in the browser to ensure absolute integrity without requiring invasive client installations.</p>
            </div>
            <div className="p-6 bg-black/40 rounded-xl border border-white/5">
              <h3 className="text-[#00ff87] text-xl font-bold mb-2">Deterministic Scoring</h3>
              <p>Unlike standard generic AI judgments, our Scoring Engine maps conversational nodes to predefined rubrics (e.g., STAR method, algorithmic efficiency) ensuring absolute objectivity across thousands of candidates.</p>
            </div>
            <div className="p-6 bg-black/40 rounded-xl border border-white/5">
              <h3 className="text-[#00ff87] text-xl font-bold mb-2">Enterprise Scale</h3>
              <p>SOC2 Type II compliant architecture built on edge-native technologies, handling 10,000+ concurrent interviews with zero degradation in latency or quality.</p>
            </div>
          </div>
        </motion.section>
      </div>
    </div>
  );
}
