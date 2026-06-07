"use client";
import React from 'react';
import { motion } from 'framer-motion';

export default function InterviewFlowPage() {
  const steps = [
    { name: "Identity Verification", detail: "Government ID scan and facial biometrics check." },
    { name: "Environment Check", detail: "Camera, microphone, and workspace lighting validation." },
    { name: "Behavioral Phase", detail: "Conversational assessment of soft skills and past experiences." },
    { name: "Technical Phase", detail: "Live coding environment with real-time AI compilation and feedback." },
    { name: "Q&A Session", detail: "Candidate asks the AI questions about the company culture and role." }
  ];

  return (
    <div className="min-h-screen bg-[#050505] text-white p-8 font-sans selection:bg-[#00ff87] selection:text-black">
      <div className="max-w-6xl mx-auto space-y-12">
        <header>
          <h1 className="text-5xl font-extrabold tracking-tight mb-4">
            Interview <span className="text-[#00ff87]">Flow</span>
          </h1>
          <p className="text-xl text-gray-400">
            A deterministic, strictly managed state machine ensures every candidate goes through a fair and comprehensive evaluation.
          </p>
        </header>

        <section className="bg-white/5 border border-white/10 rounded-2xl p-8 backdrop-blur-md">
          <div className="flex flex-col md:flex-row items-start justify-between relative">
            <div className="absolute left-[15px] top-0 bottom-0 w-0.5 bg-gray-800 hidden md:block"></div>
            
            <div className="w-full space-y-12">
              {steps.map((step, idx) => (
                <div key={idx} className="relative flex items-start group">
                  <motion.div 
                    initial={{ scale: 0 }}
                    whileInView={{ scale: 1 }}
                    viewport={{ once: true }}
                    className="w-8 h-8 rounded-full bg-[#050505] border-2 border-[#00ff87] flex items-center justify-center z-10 shrink-0 mt-1 shadow-[0_0_10px_#00ff87]"
                  >
                    <span className="text-xs font-bold text-[#00ff87]">{idx + 1}</span>
                  </motion.div>
                  <motion.div 
                    initial={{ opacity: 0, x: 20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.2 }}
                    className="ml-8 bg-black/40 border border-white/5 rounded-xl p-6 w-full group-hover:border-[#00ff87]/50 transition-colors"
                  >
                    <h3 className="text-xl font-bold text-white mb-2">{step.name}</h3>
                    <p className="text-gray-400 text-sm">{step.detail}</p>
                  </motion.div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-gradient-to-br from-[#050505] to-[#111] border border-[#00ff87]/20 rounded-2xl p-8">
          <h2 className="text-2xl font-semibold mb-4 text-[#00ff87]">Dynamic Time Allocation</h2>
          <p className="text-gray-300 leading-relaxed">
            The platform does not strictly enforce time limits per question, but rather per phase. If a candidate solves a technical problem rapidly, the AI may introduce a "Follow-up Edge Case" to consume the remaining phase time constructively, maximizing the signal density.
          </p>
          <div className="mt-6 flex h-4 rounded-full overflow-hidden w-full bg-gray-800">
            <motion.div initial={{ width: 0 }} animate={{ width: "10%" }} className="bg-gray-500 h-full" title="Setup" />
            <motion.div initial={{ width: 0 }} animate={{ width: "30%" }} transition={{ delay: 0.2 }} className="bg-[#00ff87] h-full" title="Behavioral" />
            <motion.div initial={{ width: 0 }} animate={{ width: "50%" }} transition={{ delay: 0.4 }} className="bg-[#028043] h-full" title="Technical" />
            <motion.div initial={{ width: 0 }} animate={{ width: "10%" }} transition={{ delay: 0.6 }} className="bg-white h-full" title="Q&A" />
          </div>
          <div className="flex justify-between text-xs text-gray-500 mt-2 font-mono">
            <span>0:00</span>
            <span>Setup</span>
            <span>Behavioral</span>
            <span>Technical</span>
            <span>Q&A</span>
            <span>60:00</span>
          </div>
        </section>
      </div>
    </div>
  );
}
