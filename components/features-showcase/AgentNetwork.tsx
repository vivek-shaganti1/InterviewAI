"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Brain, Code, Eye, Layers, UserCheck, Zap } from "lucide-react";

type Agent = {
  id: string;
  title: string;
  x: number;
  y: number;
  icon: React.ReactNode;
  color: string;
  details: string[];
};

const agents: Agent[] = [
  { id: "tech", title: "Technical Agent", x: 20, y: 20, icon: <Code />, color: "#3b82f6", details: ["Code Analysis", "Problem Solving", "System Design"] },
  { id: "behavior", title: "Behavioral Agent", x: 80, y: 20, icon: <UserCheck />, color: "#10b981", details: ["Communication", "Leadership", "Teamwork"] },
  { id: "integrity", title: "Integrity Agent", x: 20, y: 80, icon: <Eye />, color: "#f59e0b", details: ["Eye Tracking", "Tab Switching", "Suspicious Behavior"] },
  { id: "memory", title: "Memory Agent", x: 80, y: 80, icon: <Layers />, color: "#8b5cf6", details: ["Resume Memory", "Historical Responses", "Consistency Analysis"] },
  { id: "recruiter", title: "Recruiter Agent", x: 50, y: 15, icon: <Brain />, color: "#ec4899", details: ["Hiring Recommendation", "Candidate Fit", "Role Alignment"] },
];

const coreEngine: Agent = { id: "core", title: "Core Consensus Engine", x: 50, y: 50, icon: <Zap />, color: "#00ff87", details: ["Final Consensus", "Weighted Scoring", "Decision Engine"] };

export default function AgentNetwork() {
  const [activeNode, setActiveNode] = useState<Agent | null>(coreEngine);

  return (
    <div className="relative w-full h-[600px] dark:bg-black/40 bg-black/5 rounded-3xl border dark:border-white/10 border-black/10 overflow-hidden flex items-center justify-center">
      {/* Background Grid */}
      <div className="absolute inset-0 bg-[url('https://transparenttextures.com/patterns/cubes.png')] opacity-[0.03] pointer-events-none" />
      
      {/* SVG Connecting Lines */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
        {agents.map((agent) => (
          <g key={`line-${agent.id}`}>
            <motion.line
              x1={`${agent.x}%`} y1={`${agent.y}%`}
              x2={`${coreEngine.x}%`} y2={`${coreEngine.y}%`}
              stroke="url(#glowGradient)"
              strokeWidth="2"
              strokeDasharray="4 4"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0.2, 0.8, 0.2] }}
              transition={{ repeat: Infinity, duration: 3, delay: Math.random() * 2 }}
            />
            {/* Flowing packet */}
            <motion.circle
              r="3"
              fill={agent.color}
              initial={{ cx: `${agent.x}%`, cy: `${agent.y}%` }}
              animate={{ cx: `${coreEngine.x}%`, cy: `${coreEngine.y}%` }}
              transition={{ duration: 2, repeat: Infinity, ease: "linear", delay: Math.random() * 2 }}
            />
          </g>
        ))}
        <defs>
          <linearGradient id="glowGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00ff87" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.1" />
          </linearGradient>
        </defs>
      </svg>

      {/* Nodes */}
      {[...agents, coreEngine].map((agent) => {
        const isActive = activeNode?.id === agent.id;
        const isCore = agent.id === "core";
        return (
          <motion.div
            key={agent.id}
            className={`absolute z-10 flex flex-col items-center justify-center cursor-pointer transition-all duration-300 ${isActive ? 'scale-110' : 'scale-100 hover:scale-105'}`}
            style={{ left: `${agent.x}%`, top: `${agent.y}%`, x: "-50%", y: "-50%" }}
            onClick={() => setActiveNode(agent)}
          >
            <div className={`relative flex items-center justify-center rounded-full ${isCore ? 'w-24 h-24' : 'w-16 h-16'} dark:bg-black bg-white border ${isActive ? 'dark:border-white border-black' : 'dark:border-white/20 border-black/20'}`}>
              <div className="absolute inset-0 rounded-full blur-md opacity-50" style={{ backgroundColor: agent.color }} />
              <div className="relative z-10 dark:text-white text-black" style={{ color: agent.color }}>
                {agent.icon}
              </div>
            </div>
            <span className={`mt-3 text-xs md:text-sm font-mono tracking-widest uppercase px-2 py-1 rounded dark:bg-black/60 bg-black/5 border ${isActive ? 'dark:text-white text-black dark:border-white/40 border-black/40' : 'text-brand-fg/50 dark:border-white/5 border-black/5'}`}>
              {agent.title}
            </span>
          </motion.div>
        );
      })}

      {/* Detail Panel */}
      <AnimatePresence mode="wait">
        {activeNode && (
          <motion.div
            key={activeNode.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute bottom-6 left-6 md:left-auto md:right-6 md:bottom-6 w-[calc(100%-3rem)] md:w-80 bg-black/80 backdrop-blur-xl border dark:border-white/10 border-black/10 p-6 rounded-2xl z-20"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg dark:bg-white/5 bg-black/5 border dark:border-white/10 border-black/10" style={{ color: activeNode.color }}>
                {activeNode.icon}
              </div>
              <h3 className="text-lg font-bold dark:text-white text-black">{activeNode.title}</h3>
            </div>
            <ul className="space-y-3">
              {activeNode.details.map((detail, idx) => (
                <motion.li 
                  key={idx}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  className="flex items-center gap-2 text-sm text-brand-fg/70"
                >
                  <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: activeNode.color }} />
                  {detail}
                </motion.li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
