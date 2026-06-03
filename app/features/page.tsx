"use client";

import React from "react";
import { motion } from "framer-motion";
import { Shield, Brain, Activity, Clock, FileCheck, Layers } from "lucide-react";
import Navbar from "@/components/ui/Navbar";
import BackgroundEffects from "@/components/ui/BackgroundEffects";

export default function FeaturesPage() {
  const features = [
    {
      title: "Multi-Agent Consensus",
      description: "Five specialized AI agents (Technical, Behavioral, Authenticity, Telemetry, and Recruiter) evaluate the candidate simultaneously and debate to reach a final, unbiased hiring score.",
      icon: <Brain size={24} className="text-accent-green" />
    },
    {
      title: "Real-Time Telemetry",
      description: "Edge-based browser tracking monitors eye movement, tab switching, typing cadence, and micro-expressions to flag potential integrity violations instantly.",
      icon: <Activity size={24} className="text-emerald-400" />
    },
    {
      title: "Explainable AI Reasoning",
      description: "Every score is backed by a transparent audit log. The Replay Engine allows you to click any flag and jump exactly to the moment in the interview where the AI detected an issue.",
      icon: <Shield size={24} className="text-teal-400" />
    },
    {
      title: "Persistent Candidate Memory",
      description: "The AI remembers details from the candidate's resume and previous answers, actively fact-checking them against new claims made later in the interview.",
      icon: <Layers size={24} className="text-accent-emerald" />
    },
    {
      title: "Sandboxed Code Execution",
      description: "Candidates write and execute code in a secure, isolated sandbox. Time and space complexities are evaluated dynamically against optimal benchmarks.",
      icon: <FileCheck size={24} className="text-green-400" />
    },
    {
      title: "Asynchronous Workflows",
      description: "Stop trying to coordinate 5 different calendars for a technical screen. Candidates interview on their own time; you get the executive summary the next morning.",
      icon: <Clock size={24} className="text-accent-green" />
    }
  ];

  return (
    <main className="relative min-h-screen bg-brand-bg text-brand-fg overflow-hidden flex flex-col pb-20">
      <BackgroundEffects />
      <Navbar />

      <div className="relative z-10 max-w-6xl mx-auto px-6 pt-24 text-center w-full">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-accent-green/20 bg-accent-green/10 px-4 py-1.5 text-xs text-accent-green shadow-[0_0_15px_rgba(0,255,135,0.15)] mb-6">
            <span className="font-semibold tracking-wide uppercase">Enterprise Capabilities</span>
          </div>
          
          <h1 className="text-4xl md:text-6xl font-black tracking-tight mb-4">
            Built for <span className="bg-gradient-to-r from-accent-green to-emerald-400 bg-clip-text text-transparent italic font-serif">Uncompromising</span> Scale.
          </h1>
          <p className="text-brand-fg/60 max-w-2xl mx-auto text-lg mb-20">
            We replaced the brittle, bias-prone single interviewer with a distributed, high-availability intelligence mesh.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 text-left">
          {features.map((feat, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 * i, duration: 0.5 }}
              className="glass-panel p-8 rounded-3xl border border-brand-fg/5 bg-brand-bg/60 hover:bg-brand-bg/80 transition-colors"
            >
              <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-6 shadow-inner">
                {feat.icon}
              </div>
              <h3 className="text-xl font-bold mb-3">{feat.title}</h3>
              <p className="text-sm text-brand-fg/60 leading-relaxed">
                {feat.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </main>
  );
}
