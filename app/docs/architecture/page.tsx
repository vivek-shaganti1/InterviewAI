"use client";
import React from 'react';
import { motion } from 'framer-motion';

export default function ArchitecturePage() {
  return (
    <div className="min-h-screen bg-[#050505] text-white p-8 font-sans selection:bg-[#00ff87] selection:text-black">
      <div className="max-w-6xl mx-auto space-y-12">
        <header>
          <motion.h1 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-5xl font-extrabold tracking-tight mb-4"
          >
            System <span className="text-[#00ff87]">Architecture</span>
          </motion.h1>
          <p className="text-xl text-gray-400">
            A resilient, globally distributed system designed for real-time WebRTC audio/video and sub-millisecond AI inference.
          </p>
        </header>

        <section className="bg-white/5 border border-white/10 rounded-2xl p-8 backdrop-blur-md">
          <h2 className="text-3xl font-semibold mb-8 text-white">Global Edge Network</h2>
          <div className="flex justify-center items-center py-12">
            <motion.svg width="800" height="400" viewBox="0 0 800 400" className="w-full max-w-4xl">
              <defs>
                <linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#00ff87" stopOpacity="0.1" />
                  <stop offset="50%" stopColor="#00ff87" stopOpacity="1" />
                  <stop offset="100%" stopColor="#00ff87" stopOpacity="0.1" />
                </linearGradient>
              </defs>
              
              {/* Clients */}
              <g transform="translate(50, 100)">
                <rect width="120" height="60" rx="8" fill="#111" stroke="#333" />
                <text x="60" y="35" textAnchor="middle" fill="#fff" fontSize="14">Browser Client</text>
                <text x="60" y="50" textAnchor="middle" fill="#00ff87" fontSize="10">WebRTC / WSS</text>
              </g>

              <g transform="translate(50, 240)">
                <rect width="120" height="60" rx="8" fill="#111" stroke="#333" />
                <text x="60" y="35" textAnchor="middle" fill="#fff" fontSize="14">Mobile Client</text>
                <text x="60" y="50" textAnchor="middle" fill="#00ff87" fontSize="10">WebRTC / WSS</text>
              </g>

              {/* Edge Gateway */}
              <g transform="translate(300, 170)">
                <motion.rect 
                  width="140" height="60" rx="8" fill="#111" stroke="#00ff87" strokeWidth="2"
                  animate={{ boxShadow: ["0 0 0px #00ff87", "0 0 20px #00ff87", "0 0 0px #00ff87"] }}
                  transition={{ duration: 2, repeat: Infinity }}
                />
                <text x="70" y="35" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="bold">Edge Gateway</text>
              </g>

              {/* Services */}
              <g transform="translate(550, 50)">
                <rect width="150" height="60" rx="8" fill="#111" stroke="#444" />
                <text x="75" y="35" textAnchor="middle" fill="#fff" fontSize="14">Inference Engine</text>
              </g>
              <g transform="translate(550, 170)">
                <rect width="150" height="60" rx="8" fill="#111" stroke="#444" />
                <text x="75" y="35" textAnchor="middle" fill="#fff" fontSize="14">State Memory</text>
              </g>
              <g transform="translate(550, 290)">
                <rect width="150" height="60" rx="8" fill="#111" stroke="#444" />
                <text x="75" y="35" textAnchor="middle" fill="#fff" fontSize="14">Postgres (Vector)</text>
              </g>

              {/* Connecting Lines */}
              <motion.path d="M 170 130 C 230 130, 250 200, 300 200" fill="none" stroke="url(#lineGrad)" strokeWidth="3" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.5, repeat: Infinity }} />
              <motion.path d="M 170 270 C 230 270, 250 200, 300 200" fill="none" stroke="url(#lineGrad)" strokeWidth="3" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.5, delay: 0.5, repeat: Infinity }} />
              
              <motion.path d="M 440 200 C 490 200, 500 80, 550 80" fill="none" stroke="#555" strokeWidth="2" strokeDasharray="5,5" animate={{ strokeDashoffset: -20 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }} />
              <motion.path d="M 440 200 L 550 200" fill="none" stroke="#555" strokeWidth="2" strokeDasharray="5,5" animate={{ strokeDashoffset: -20 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }} />
              <motion.path d="M 440 200 C 490 200, 500 320, 550 320" fill="none" stroke="#555" strokeWidth="2" strokeDasharray="5,5" animate={{ strokeDashoffset: -20 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }} />
            </motion.svg>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="bg-[#0c0c0c] p-8 rounded-2xl border border-white/5">
            <h3 className="text-xl font-bold text-white mb-4">WebRTC Streaming</h3>
            <p className="text-gray-400 text-sm leading-relaxed mb-4">
              Our WebRTC infrastructure maintains bidirectional, sub-50ms audio/video pipelines. Voice Activity Detection (VAD) models run on the edge to minimize transport payload and ensure seamless turn-taking between the candidate and the AI agent.
            </p>
            <pre className="bg-black p-4 rounded-lg text-xs text-[#00ff87] overflow-x-auto">
              <code>
{`// Pseudo WebRTC Config
const rtcConfig = {
  iceServers: [
    { urls: 'stun:global.stun.twilio.com:3478' }
  ],
  sdpSemantics: 'unified-plan'
};`}
              </code>
            </pre>
          </div>

          <div className="bg-[#0c0c0c] p-8 rounded-2xl border border-white/5">
            <h3 className="text-xl font-bold text-white mb-4">State & Memory</h3>
            <p className="text-gray-400 text-sm leading-relaxed mb-4">
              We leverage Redis for ephemeral interview state and Supabase with pgvector for long-term memory. Context windows are dynamically managed: sliding windows for recent turns, and vector retrieval for recalling points made 20 minutes ago.
            </p>
            <ul className="text-gray-500 text-sm list-disc pl-5 space-y-2">
              <li>L1 Cache: Local Browser State</li>
              <li>L2 Cache: Edge Redis (up to 10k context)</li>
              <li>L3 Storage: pgvector (infinite recall)</li>
            </ul>
          </div>

          <div className="bg-[#0c0c0c] p-8 rounded-2xl border border-white/5">
            <h3 className="text-xl font-bold text-white mb-4">Security & Isolation</h3>
            <p className="text-gray-400 text-sm leading-relaxed mb-4">
              Code execution environments for technical interviews are strictly sandboxed via Firecracker microVMs. Each candidate session spins up an isolated, ephemeral runtime that is destroyed instantly upon interview completion, preventing cross-tenant data leakage.
            </p>
            <div className="mt-4 px-3 py-1 inline-block bg-[#00ff87]/10 text-[#00ff87] text-xs font-mono rounded-full border border-[#00ff87]/20">
              SOC2 Type II Certified
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
