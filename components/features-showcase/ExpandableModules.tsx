"use client";

import React, { useState, MouseEvent, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Brain, Activity, Shield, Layers, FileCheck, Clock, X } from "lucide-react";

type ModuleData = {
  id: string;
  title: string;
  icon: React.ReactNode;
  status: string;
  agentsOnline: number;
  avgResponse: string;
  color: string;
  details: { label: string; score: number }[];
  finalConsensus: number;
};

const modulesData: ModuleData[] = [
  {
    id: "consensus",
    title: "AI Consensus Engine",
    icon: <Brain size={24} />,
    status: "ACTIVE",
    agentsOnline: 5,
    avgResponse: "112ms",
    color: "#00ff87",
    details: [
      { label: "Technical Agent", score: 8.4 },
      { label: "Behavioral Agent", score: 8.7 },
      { label: "Integrity Agent", score: 9.2 },
      { label: "Recruiter Agent", score: 8.9 }
    ],
    finalConsensus: 8.8
  },
  {
    id: "telemetry",
    title: "Real-Time Telemetry",
    icon: <Activity size={24} />,
    status: "TRACKING",
    agentsOnline: 2,
    avgResponse: "45ms",
    color: "#34d399",
    details: [
      { label: "Eye Tracking", score: 9.5 },
      { label: "Tab Switching", score: 10.0 },
      { label: "Micro Expressions", score: 8.1 }
    ],
    finalConsensus: 9.2
  },
  {
    id: "explainable",
    title: "Explainable AI",
    icon: <Shield size={24} />,
    status: "LOGGING",
    agentsOnline: 1,
    avgResponse: "20ms",
    color: "#2dd4bf",
    details: [
      { label: "Audit Trace", score: 9.9 },
      { label: "Reasoning Depth", score: 8.5 }
    ],
    finalConsensus: 9.2
  },
  {
    id: "memory",
    title: "Persistent Memory",
    icon: <Layers size={24} />,
    status: "SYNCED",
    agentsOnline: 3,
    avgResponse: "230ms",
    color: "#10b981",
    details: [
      { label: "Resume Parsing", score: 9.1 },
      { label: "Consistency Check", score: 8.8 },
      { label: "Fact Recall", score: 9.4 }
    ],
    finalConsensus: 9.1
  },
  {
    id: "sandbox",
    title: "Sandboxed Code",
    icon: <FileCheck size={24} />,
    status: "ISOLATED",
    agentsOnline: 2,
    avgResponse: "85ms",
    color: "#4ade80",
    details: [
      { label: "Execution Speed", score: 8.2 },
      { label: "Space Complexity", score: 7.9 },
      { label: "Security", score: 10.0 }
    ],
    finalConsensus: 8.7
  },
  {
    id: "async",
    title: "Async Workflows",
    icon: <Clock size={24} />,
    status: "READY",
    agentsOnline: 1,
    avgResponse: "N/A",
    color: "#00ff87",
    details: [
      { label: "Scheduling Efficiency", score: 9.8 },
      { label: "Candidate Satisfaction", score: 9.5 }
    ],
    finalConsensus: 9.6
  }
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

      <div className="space-y-4">
        <div className="flex justify-between items-center text-xs font-mono uppercase tracking-widest text-brand-fg/60 border-b dark:border-white/5 border-black/5 pb-2">
          <span>Status</span>
          <span className="dark:text-white text-black dark:bg-white/10 bg-black/10 px-2 py-0.5 rounded">{item.status}</span>
        </div>
        <div className="flex justify-between items-center text-xs font-mono uppercase tracking-widest text-brand-fg/60 border-b dark:border-white/5 border-black/5 pb-2">
          <span>Agents Online</span>
          <span className="dark:text-white text-black">{item.agentsOnline}</span>
        </div>
        <div className="flex justify-between items-center text-xs font-mono uppercase tracking-widest text-brand-fg/60 border-b dark:border-white/5 border-black/5 pb-2">
          <span>Avg Response</span>
          <span className="dark:text-white text-black">{item.avgResponse}</span>
        </div>
      </div>

      <div className="mt-8 text-center text-[10px] font-mono tracking-[0.2em] text-brand-fg/40 group-hover:dark:text-white/80 text-black/80 transition-colors uppercase">
        [ Explore Module ]
      </div>
    </motion.div>
  );
}

// Separate component to handle the number animation for scores
function AnimatedScore({ score }: { score: number }) {
  const [current, setCurrent] = useState(0);

  React.useEffect(() => {
    // Same defect as ImpactMetrics: the frame id was discarded, so switching
    // modules stacked a fresh rAF loop on top of every previous one and each
    // survivor kept calling setState every frame.
    let frame = 0;
    let startTime: number | undefined;
    const duration = 1000;

    const animate = (timestamp: number) => {
      if (startTime === undefined) startTime = timestamp;
      const progress = timestamp - startTime;
      const percentage = Math.min(progress / duration, 1);

      // Easing function for smooth deceleration
      const easeOutQuart = 1 - Math.pow(1 - percentage, 4);

      setCurrent(score * easeOutQuart);

      if (percentage < 1) {
        frame = requestAnimationFrame(animate);
      } else {
        setCurrent(score);
      }
    };

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [score]);

  return <span>{current.toFixed(1)}</span>;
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
                  <div className="text-xs font-mono uppercase tracking-widest text-brand-fg/50 mb-1">Module Details</div>
                  <motion.h3 layoutId={`module-title-${selectedItem.id}`} className="text-3xl font-black dark:text-white text-black">
                    {selectedItem.title}
                  </motion.h3>
                </div>
              </div>

              <div className="space-y-6 mb-10">
                {selectedItem.details.map((detail, idx) => (
                  <motion.div 
                    key={idx}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 + idx * 0.1 }}
                    className="flex items-center justify-between"
                  >
                    <span className="text-lg text-brand-fg/80">{detail.label}</span>
                    <span className="font-mono text-xl dark:text-white text-black font-bold">
                      <AnimatedScore score={detail.score} />
                    </span>
                  </motion.div>
                ))}
              </div>

              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="dark:bg-white/5 bg-black/5 border dark:border-white/10 border-black/10 rounded-2xl p-6 flex items-center justify-between"
              >
                <span className="text-sm font-mono uppercase tracking-widest text-brand-fg/60">Final Consensus Score</span>
                <span className="text-4xl font-black" style={{ color: selectedItem.color }}>
                  <AnimatedScore score={selectedItem.finalConsensus} />
                </span>
              </motion.div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
