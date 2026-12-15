"use client";

import React, { useState, MouseEvent, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Brain, Activity, Shield, Layers, FileCheck, Clock, X } from "lucide-react";

type ModuleData = {
  id: string;
  title: string;
  icon: React.ReactNode;
  color: string;
  summary: string;
  details: { label: string; text: string }[];
};

const modulesData: ModuleData[] = [
  {
    id: "panel",
    title: "Evaluator Agents",
    icon: <Brain size={24} />,
    color: "#00ff87",
    summary: "Separate agents score each answer from different angles.",
    details: [
      { label: "Technical", text: "Accuracy, architecture and reasoning." },
      { label: "Behavioral", text: "Communication, leadership and ownership." },
      { label: "Authenticity", text: "Contradictions and overstated experience." },
      { label: "Recruiter", text: "Fit with the role." },
    ],
  },
  {
    id: "telemetry",
    title: "Integrity Signals",
    icon: <Activity size={24} />,
    color: "#34d399",
    summary: "Browser signals that a reviewer can check after the interview.",
    details: [
      { label: "Gaze", text: "An estimate of whether the candidate is looking at the screen." },
      { label: "Tabs and fullscreen", text: "When the candidate leaves the tab or fullscreen." },
      { label: "Clips", text: "Short silent clips around flagged events, not a full recording." },
    ],
  },
  {
    id: "reasons",
    title: "Written Reasons",
    icon: <Shield size={24} />,
    color: "#2dd4bf",
    summary: "Scores come with comments, and decisions are logged.",
    details: [
      { label: "Comments", text: "Agents explain the scores they give." },
      { label: "Audit trail", text: "Who recorded a hiring decision, and when." },
    ],
  },
  {
    id: "memory",
    title: "Interview Memory",
    icon: <Layers size={24} />,
    color: "#10b981",
    summary: "Later questions take earlier answers into account.",
    details: [
      { label: "Strong and weak areas", text: "Kept as a short summary during the interview." },
      { label: "Follow-ups", text: "Contradictions can be asked about again." },
    ],
  },
  {
    id: "coding",
    title: "Coding Round",
    icon: <FileCheck size={24} />,
    color: "#4ade80",
    summary: "Code runs against visible and hidden tests on Judge0.",
    details: [
      { label: "Languages", text: "Python, JavaScript, Java and C++." },
      { label: "Problems", text: "From a built-in bank with test cases." },
      { label: "Review", text: "An AI review is added to the test results." },
    ],
  },
  {
    id: "async",
    title: "No Scheduling",
    icon: <Clock size={24} />,
    color: "#00ff87",
    summary: "Candidates take the interview without an interviewer on the call.",
    details: [
      { label: "Invitations", text: "Sent by email to each candidate." },
      { label: "Length", text: "Set by the recruiter for each room." },
    ],
  },
];

function ModuleCard({ item, onClick }: { item: ModuleData; onClick: () => void }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setMousePos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  return (
    <motion.div
      ref={cardRef}
      layoutId={`module-card-${item.id}`}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      whileHover={{ scale: 1.02 }}
      className="relative group cursor-pointer h-full glass-panel p-6 rounded-3xl border dark:border-white/5 border-black/5 overflow-hidden transition-all duration-300"
      style={{
        transformStyle: "preserve-3d",
        transformPerspective: 1000,
      }}
    >
      {/* Dynamic Spotlight */}
      <div 
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
        style={{
          background: `radial-gradient(400px circle at ${mousePos.x}px ${mousePos.y}px, ${item.color}20, transparent 40%)`
        }}
      />

      <motion.div layoutId={`module-icon-${item.id}`} className="mb-6 w-12 h-12 rounded-2xl dark:bg-white/5 bg-black/5 border dark:border-white/10 border-black/10 flex items-center justify-center dark:text-white text-black shadow-inner" style={{ color: item.color }}>
        {item.icon}
      </motion.div>

      <motion.h3 layoutId={`module-title-${item.id}`} className="text-xl font-bold dark:text-white text-black mb-6">
        {item.title}
      </motion.h3>

      <p className="text-sm leading-relaxed text-brand-fg/60">{item.summary}</p>

      <div className="mt-8 text-center text-[10px] font-mono tracking-[0.2em] text-brand-fg/40 group-hover:dark:text-white/80 text-black/80 transition-colors uppercase">
        [ Read more ]
      </div>
    </motion.div>
  );
}

export default function ExpandableModules() {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selectedItem = modulesData.find(m => m.id === selectedId);

  return (
    <div className="relative w-full">
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {modulesData.map(item => (
          <div key={item.id} className="h-full">
            <ModuleCard item={item} onClick={() => setSelectedId(item.id)} />
          </div>
        ))}
      </div>

      <AnimatePresence>
        {selectedId && selectedItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 dark:bg-black/60 bg-black/5 backdrop-blur-sm">
            {/* Click outside to close */}
            <div className="absolute inset-0" onClick={() => setSelectedId(null)} />
            
            <motion.div
              layoutId={`module-card-${selectedItem.id}`}
              className="relative w-full max-w-2xl dark:bg-black bg-white border dark:border-white/20 border-black/20 rounded-3xl p-8 overflow-hidden shadow-[0_0_50px_rgba(0,0,0,0.8)]"
            >
              {/* Glow background */}
              <div 
                className="absolute -top-40 -right-40 w-80 h-80 rounded-full blur-[100px] opacity-20 pointer-events-none"
                style={{ backgroundColor: selectedItem.color }}
              />

              <button 
                onClick={() => setSelectedId(null)}
                className="absolute top-6 right-6 p-2 rounded-full dark:bg-white/5 bg-black/5 hover:dark:bg-white/10 bg-black/10 dark:text-white/50 text-black/50 hover:dark:text-white text-black transition-colors"
              >
                <X size={20} />
              </button>

              <div className="flex items-center gap-4 mb-8">
                <motion.div layoutId={`module-icon-${selectedItem.id}`} className="w-16 h-16 rounded-2xl dark:bg-white/5 bg-black/5 border dark:border-white/10 border-black/10 flex items-center justify-center shadow-inner" style={{ color: selectedItem.color }}>
                  {selectedItem.icon}
                </motion.div>
                <div>
                  <div className="text-xs font-mono uppercase tracking-widest text-brand-fg/50 mb-1">Details</div>
                  <motion.h3 layoutId={`module-title-${selectedItem.id}`} className="text-3xl font-black dark:text-white text-black">
                    {selectedItem.title}
                  </motion.h3>
                </div>
              </div>

              <div className="space-y-6">
                {selectedItem.details.map((detail, idx) => (
                  <motion.div 
                    key={idx}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 + idx * 0.1 }}
                  >
                    <div className="text-lg font-bold dark:text-white text-black">{detail.label}</div>
                    <div className="text-brand-fg/70">{detail.text}</div>
                  </motion.div>
                ))}
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
