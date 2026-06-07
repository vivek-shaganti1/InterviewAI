"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Pause, AlertTriangle, CheckCircle, ShieldAlert } from "lucide-react";

type TimelineEvent = {
  id: string;
  time: string;
  seconds: number;
  label: string;
  reason: string;
  impact: string;
  metric: string;
  type: "normal" | "warning" | "critical" | "success";
};

const events: TimelineEvent[] = [
  { id: "e1", time: "00:14", seconds: 14, label: "Normal Baseline", reason: "Candidate established baseline metrics.", impact: "None", metric: "Confidence: 95%", type: "normal" },
  { id: "e2", time: "01:43", seconds: 103, label: "Confidence Drop", reason: "Speech hesitation detected on system design question.", impact: "-3 Behavioral Score", metric: "Confidence: 87%", type: "warning" },
  { id: "e3", time: "02:18", seconds: 138, label: "Eye Contact Warning", reason: "Gaze diverted to secondary monitor for 4 seconds.", impact: "-5 Integrity Score", metric: "Focus: 72%", type: "critical" },
  { id: "e4", time: "03:31", seconds: 211, label: "Tab Switch Detected", reason: "Browser lost focus.", impact: "-10 Integrity Score", metric: "Risk: HIGH", type: "critical" },
  { id: "e5", time: "04:12", seconds: 252, label: "Recovered", reason: "Candidate returned to active window and resumed coding.", impact: "+2 Focus Score", metric: "Focus: 92%", type: "success" },
  { id: "e6", time: "05:44", seconds: 344, label: "Final Recommendation", reason: "Consensus reached among all 5 agents.", impact: "None", metric: "Result: HIRE", type: "success" },
];

export default function ReplayTimeline() {
  const [hoveredEvent, setHoveredEvent] = useState<TimelineEvent | null>(null);
  const totalSeconds = 400; // Total timeline duration

  const getTypeColor = (type: string) => {
    switch(type) {
      case "normal": return "#3b82f6";
      case "warning": return "#f59e0b";
      case "critical": return "#ef4444";
      case "success": return "#10b981";
      default: return "#ffffff";
    }
  };

  const getTypeIcon = (type: string) => {
    switch(type) {
      case "normal": return <CheckCircle size={14} className="text-blue-500" />;
      case "warning": return <AlertTriangle size={14} className="text-amber-500" />;
      case "critical": return <ShieldAlert size={14} className="text-red-500" />;
      case "success": return <CheckCircle size={14} className="text-emerald-500" />;
      default: return null;
    }
  };

  return (
    <div className="w-full dark:bg-black/40 bg-black/5 backdrop-blur-md rounded-3xl border dark:border-white/10 border-black/10 p-8">
      <div className="flex justify-between items-center mb-12">
        <div className="flex items-center gap-4">
          <button className="w-10 h-10 rounded-full dark:bg-white/10 bg-black/10 flex items-center justify-center hover:bg-white/20 transition-colors">
            <Play size={16} className="dark:text-white text-black ml-1" />
          </button>
          <div>
            <h4 className="text-sm font-bold dark:text-white text-black uppercase tracking-widest font-mono">Replay Engine</h4>
            <div className="text-xs text-brand-fg/50 font-mono mt-0.5">Scrub timeline to inspect AI reasoning</div>
          </div>
        </div>
      </div>

      {/* Scrubber Area */}
      <div className="relative pt-6 pb-12">
        {/* Track */}
        <div className="absolute left-0 right-0 h-1.5 dark:bg-white/10 bg-black/10 rounded-full" />
        <div className="absolute left-0 w-3/4 h-1.5 bg-gradient-to-r from-accent-green/20 to-accent-green rounded-full" />

        {/* Events */}
        {events.map((evt) => {
          const leftPercent = (evt.seconds / totalSeconds) * 100;
          const isHovered = hoveredEvent?.id === evt.id;
          const color = getTypeColor(evt.type);

          return (
            <div
              key={evt.id}
              className="absolute top-[-3px] cursor-pointer group z-10"
              style={{ left: `${leftPercent}%` }}
              onMouseEnter={() => setHoveredEvent(evt)}
              onMouseLeave={() => setHoveredEvent(null)}
            >
              {/* Node Marker */}
              <motion.div 
                className="w-3 h-3 rounded-full border-2 border-black -ml-1.5"
                style={{ backgroundColor: color }}
                animate={{ scale: isHovered ? 1.5 : 1 }}
              />
              
              {/* Time Label (below track) */}
              <div className="absolute top-6 left-1/2 -translate-x-1/2 text-[10px] font-mono text-brand-fg/40 group-hover:dark:text-white text-black transition-colors">
                {evt.time}
              </div>
            </div>
          );
        })}

        {/* Dynamic Tooltip / Panel */}
        <AnimatePresence>
          {hoveredEvent && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 5, scale: 0.95 }}
              className="absolute top-[-140px] w-64 dark:bg-[#111] bg-white border dark:border-white/10 border-black/10 rounded-2xl p-4 shadow-2xl z-50 pointer-events-none"
              style={{ 
                left: `${(hoveredEvent.seconds / totalSeconds) * 100}%`,
                x: "-50%" // Center it over the marker
              }}
            >
              {/* Little triangle pointing down */}
              <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 dark:bg-[#111] bg-white border-b border-r dark:border-white/10 border-black/10 transform rotate-45" />
              
              <div className="flex items-center gap-2 mb-3 border-b dark:border-white/5 border-black/5 pb-3">
                {getTypeIcon(hoveredEvent.type)}
                <span className="text-xs font-bold dark:text-white text-black uppercase tracking-wide">{hoveredEvent.label}</span>
              </div>
              
              <div className="space-y-2 text-[11px] leading-relaxed">
                <div>
                  <span className="text-brand-fg/40 uppercase tracking-wider font-mono text-[9px] block mb-0.5">Reason</span>
                  <span className="text-brand-fg/80">{hoveredEvent.reason}</span>
                </div>
                <div className="flex justify-between pt-2">
                  <div>
                    <span className="text-brand-fg/40 uppercase tracking-wider font-mono text-[9px] block mb-0.5">Impact</span>
                    <span className="text-red-400 font-mono">{hoveredEvent.impact}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-brand-fg/40 uppercase tracking-wider font-mono text-[9px] block mb-0.5">Status</span>
                    <span className="dark:text-white text-black font-mono">{hoveredEvent.metric}</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
