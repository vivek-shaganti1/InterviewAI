"use client";
import React from 'react';
import { motion } from 'framer-motion';

export default function AIAgentsPage() {
  const agents = [
    {
      title: "Technical Evaluator",
      icon: "⚙️",
      desc: "Deep expertise in over 40 programming languages. Capable of dynamically adjusting problem difficulty, providing multi-layered hints, and assessing algorithmic complexity (Big O) in real-time."
    },
    {
      title: "Behavioral Analyst",
      icon: "🧠",
      desc: "Trained on thousands of elite HR interactions to conduct deep STAR (Situation, Task, Action, Result) method interviews. It analyzes sentiment, empathy, and leadership traits from verbal responses."
    },
    {
      title: "Integrity Monitor",
      icon: "🛡️",
      desc: "A silent, background agent that continuously processes multi-modal signals (audio, visual, system events) to calculate a live confidence score of the candidate's academic integrity."
    },
    {
      title: "Memory Synthesizer",
      icon: "💾",
      desc: "Constantly running RAG (Retrieval-Augmented Generation) on the candidate's resume, past answers, and the role's JD to ensure the primary agents ask cohesive, non-repetitive questions."
    }
  ];

  return (
    <div className="min-h-screen bg-[#050505] text-white p-8 font-sans selection:bg-[#00ff87] selection:text-black">
      <div className="max-w-6xl mx-auto space-y-12">
        <header>
          <motion.h1 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-5xl font-extrabold tracking-tight mb-4"
          >
            Orchestrated <span className="text-[#00ff87]">AI Agents</span>
          </motion.h1>
          <p className="text-xl text-gray-400">
            A single interview is not conducted by one model, but a specialized swarm of micro-agents working in perfect synchrony.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-12">
          {agents.map((agent, i) => (
            <motion.div 
              key={i}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.15 }}
              className="bg-white/5 border border-white/10 rounded-2xl p-8 hover:bg-white/10 transition-colors group"
            >
              <div className="text-4xl mb-4 grayscale group-hover:grayscale-0 transition-all">{agent.icon}</div>
              <h3 className="text-2xl font-bold text-white mb-3 group-hover:text-[#00ff87] transition-colors">{agent.title}</h3>
              <p className="text-gray-400 leading-relaxed text-sm">
                {agent.desc}
              </p>
            </motion.div>
          ))}
        </div>

        <section className="bg-gradient-to-br from-[#0a0a0a] to-[#111] border border-white/10 rounded-2xl p-8 mt-12">
          <h2 className="text-3xl font-semibold mb-6">Agent Communication Protocol</h2>
          <p className="text-gray-400 mb-6 max-w-3xl">
            Agents communicate via an event-driven message bus running on Redis Pub/Sub. When the Technical Evaluator detects a candidate struggling with a problem, it broadcasts a <code>CANDIDATE_DISTRESS</code> event. The Behavioral Analyst may then interject to test resilience and emotional response under pressure.
          </p>
          <div className="bg-black rounded-xl p-6 border border-white/5 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-1 h-full bg-[#00ff87]"></div>
            <pre className="text-xs text-gray-300 font-mono">
              <span className="text-[#00ff87]">{"// Event payload example"}</span><br/>
              {"{"}<br/>
              {"  \"timestamp\": 1718042455,"}<br/>
              {"  \"source\": \"AGENT_TECH_EVAL\","}<br/>
              {"  \"event\": \"HINT_PROVIDED\","}<br/>
              {"  \"payload\": {"}<br/>
              {"    \"problem_id\": \"two-sum-opt\","}<br/>
              {"    \"hint_level\": 2,"}<br/>
              {"    \"candidate_state\": \"CONFUSED\""}<br/>
              {"  }"}<br/>
              {"}"}
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
}
