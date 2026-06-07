"use client";
import React from 'react';
import { motion } from 'framer-motion';

export default function TelemetryEnginePage() {
  return (
    <div className="min-h-screen bg-[#050505] text-white p-8 font-sans selection:bg-[#00ff87] selection:text-black">
      <div className="max-w-6xl mx-auto space-y-12">
        <header>
          <motion.h1 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-5xl font-extrabold tracking-tight mb-4"
          >
            Telemetry <span className="text-[#00ff87]">Engine</span>
          </motion.h1>
          <p className="text-xl text-gray-400">
            A silent, highly optimized sub-system performing real-time behavioral analysis and anti-cheat validation.
          </p>
        </header>

        <section className="bg-white/5 border border-white/10 rounded-2xl p-8 backdrop-blur-md">
          <h2 className="text-3xl font-semibold mb-6">Multi-modal Signal Processing</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="p-6 bg-[#0a0a0a] rounded-xl border border-white/5">
              <div className="text-[#00ff87] text-3xl mb-4">👁️</div>
              <h3 className="text-lg font-bold mb-2">Gaze Tracking</h3>
              <p className="text-gray-400 text-sm">Monitors eye movement patterns. Triggers flags if sustained focus shifts outside the primary viewport for extended periods.</p>
            </div>
            <div className="p-6 bg-[#0a0a0a] rounded-xl border border-white/5">
              <div className="text-[#00ff87] text-3xl mb-4">⌨️</div>
              <h3 className="text-lg font-bold mb-2">Keystroke Dynamics</h3>
              <p className="text-gray-400 text-sm">Analyzes typing velocity and rhythm to detect copy-paste events or the presence of automated typing scripts.</p>
            </div>
            <div className="p-6 bg-[#0a0a0a] rounded-xl border border-white/5">
              <div className="text-[#00ff87] text-3xl mb-4">🎙️</div>
              <h3 className="text-lg font-bold mb-2">Audio Environment</h3>
              <p className="text-gray-400 text-sm">Background noise classification and secondary voice detection ensure the candidate is alone and unassisted.</p>
            </div>
          </div>

          <div className="bg-black border border-[#00ff87]/30 rounded-xl p-6 relative overflow-hidden">
            <motion.div 
              className="absolute top-0 left-0 h-1 bg-[#00ff87]" 
              animate={{ width: ["0%", "100%", "0%"] }} 
              transition={{ duration: 3, repeat: Infinity }}
            />
            <h4 className="text-[#00ff87] font-mono text-sm mb-4">Live Telemetry Feed (Simulated)</h4>
            <div className="space-y-2 font-mono text-xs text-gray-400">
              <p><span className="text-green-500">[INFO]</span> 14:02:33 - Gaze locked on viewport (Confidence: 0.98)</p>
              <p><span className="text-green-500">[INFO]</span> 14:02:35 - Keystroke variance nominal</p>
              <p><span className="text-yellow-500">[WARN]</span> 14:02:40 - Alt-Tab event detected. Focus lost for 1.2s</p>
              <p><span className="text-green-500">[INFO]</span> 14:02:42 - Focus regained. Proceeding normal inference.</p>
            </div>
          </div>
        </section>

        <section className="bg-gradient-to-tr from-[#0a0a0a] to-[#1a1a1a] p-8 rounded-2xl border border-white/10">
          <h2 className="text-2xl font-semibold mb-4 text-white">Privacy-First Architecture</h2>
          <p className="text-gray-300 mb-4">
            Our Telemetry Engine is built entirely on client-side WebAssembly models. This means biometrics, gaze vectors, and raw audio are processed strictly within the candidate's browser. Only aggregated metadata and flags (e.g., "Secondary voice detected") are transmitted to our servers.
          </p>
          <ul className="list-disc pl-5 text-gray-400 space-y-2">
            <li>No invasive OS-level software installation required.</li>
            <li>Zero retention of raw video feeds unless explicitly authorized.</li>
            <li>GDPR, CCPA, and SOC2 compliant data handling.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
