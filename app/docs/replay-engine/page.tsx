"use client";
import React from 'react';
import { motion } from 'framer-motion';

export default function ReplayEnginePage() {
  return (
    <div className="min-h-screen bg-[#050505] text-white p-8 font-sans selection:bg-[#00ff87] selection:text-black">
      <div className="max-w-6xl mx-auto space-y-12">
        <header>
          <motion.h1 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-5xl font-extrabold tracking-tight mb-4"
          >
            Replay <span className="text-[#00ff87]">Engine</span>
          </motion.h1>
          <p className="text-xl text-gray-400">
            A state-of-the-art time-travel debugger for human interviews, enabling recruiters to review sessions with granular control.
          </p>
        </header>

        <section className="bg-white/5 border border-white/10 rounded-2xl p-8 backdrop-blur-md">
          <h2 className="text-3xl font-semibold mb-6">Synchronized Event Playback</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-6">
              <p className="text-gray-400 leading-relaxed">
                The Replay Engine doesn't just play back video. It reconstructs the entire interview state—the code editor, console output, AI transcript, and telemetry flags—in perfect synchronization with the audio-video track.
              </p>
              <div className="p-4 bg-black/50 border border-white/5 rounded-lg">
                <h4 className="text-[#00ff87] font-semibold mb-2">Features</h4>
                <ul className="text-gray-400 text-sm space-y-2 list-none">
                  <li>▶️ <strong className="text-white">Smart Skip:</strong> Automatically jump to moments where the candidate struggled or compiled code.</li>
                  <li>🔍 <strong className="text-white">Deep Inspection:</strong> Hover over the timeline to see exact code diffs at any timestamp.</li>
                  <li>📊 <strong className="text-white">Telemetry Overlay:</strong> View flagged events (e.g., focus lost) mapped directly onto the timeline.</li>
                </ul>
              </div>
            </div>

            <div className="bg-black border border-[#00ff87]/20 rounded-xl p-4 flex flex-col items-center justify-center relative shadow-[0_0_20px_rgba(0,255,135,0.1)]">
              <div className="w-full h-40 bg-[#111] rounded-lg mb-4 flex items-center justify-center">
                <span className="text-gray-600 font-mono text-sm">[Video Stream Mock]</span>
              </div>
              <div className="w-full bg-gray-800 h-2 rounded-full relative">
                <motion.div 
                  className="absolute top-0 left-0 h-full bg-[#00ff87] rounded-full"
                  initial={{ width: "0%" }}
                  animate={{ width: "100%" }}
                  transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
                />
                <div className="absolute top-[-4px] left-[30%] w-3 h-3 bg-red-500 rounded-full" title="Flagged Event" />
                <div className="absolute top-[-4px] left-[60%] w-3 h-3 bg-yellow-500 rounded-full" title="Code Compiled" />
              </div>
            </div>
          </div>
        </section>

        <section className="bg-gradient-to-br from-[#111] to-[#0a0a0a] p-8 rounded-2xl border border-white/5">
          <h2 className="text-2xl font-semibold mb-4 text-white">Event Sourcing Architecture</h2>
          <p className="text-gray-400 mb-6 text-sm">
            During the live interview, every keystroke, scroll event, and API response is logged as an immutable event stream in our distributed database. The Replay Engine fetches this stream and applies it sequentially to a headless DOM, ensuring pixel-perfect recreation of the candidate's environment.
          </p>
          <pre className="bg-black p-4 rounded-lg text-xs text-[#00ff87] overflow-x-auto">
            <code>
{`{
  "event_id": "evt_9876xyz",
  "timestamp": 1718042500,
  "type": "EDITOR_CHANGE",
  "data": {
    "file": "solution.py",
    "diff": "@@ -1,3 +1,4 @@\\n def twoSum(nums, target):\\n-    pass\\n+    seen = {}"
  }
}`}
            </code>
          </pre>
        </section>
      </div>
    </div>
  );
}
