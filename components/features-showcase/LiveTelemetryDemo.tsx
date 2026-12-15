"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Activity } from "lucide-react";

export default function LiveTelemetryDemo() {
  const [metrics, setMetrics] = useState({
    eyeContact: 89,
    focus: 82,
    tabSwitches: 1
  });

  useEffect(() => {
    const interval = setInterval(() => {
      setMetrics(prev => {
        // Add random jitter to percentages (-2 to +2)
        const jitter = () => Math.floor(Math.random() * 5) - 2;
        
        const newEye = Math.max(0, Math.min(100, prev.eyeContact + jitter()));
        const newFocus = Math.max(0, Math.min(100, prev.focus + jitter()));

        return { ...prev, eyeContact: newEye, focus: newFocus };
      });
    }, 800); // update every 800ms

    return () => clearInterval(interval);
  }, []);

  const renderProgressBar = (label: string, value: number, colorClass: string) => {
    // Generate the blocky terminal-style progress bar
    const totalBlocks = 20;
    const filledBlocks = Math.round((value / 100) * totalBlocks);
    
    return (
      <div className="mb-6">
        <div className="flex justify-between items-end mb-2">
          <span className="text-xs font-mono uppercase tracking-widest text-brand-fg/70">{label}</span>
          <span className={`font-mono text-sm font-bold ${colorClass}`}>{value}%</span>
        </div>
        <div className="flex gap-[2px] h-4">
          {Array.from({ length: totalBlocks }).map((_, i) => (
            <motion.div 
              key={i}
              initial={false}
              animate={{ opacity: i < filledBlocks ? 1 : 0.2 }}
              transition={{ duration: 0.3 }}
              className={`flex-1 ${colorClass.replace('text-', 'bg-')}`}
            />
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="w-full dark:bg-[#0a0a0a] bg-white border dark:border-[#222] border-black/10 rounded-3xl p-8 relative overflow-hidden shadow-2xl">
      {/* Cyberpunk grid overlay */}
      <div className="absolute inset-0 bg-[url('https://transparenttextures.com/patterns/carbon-fibre.png')] opacity-20 pointer-events-none" />
      <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-[#00ff87] to-transparent opacity-50" />
      
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-8 pb-4 border-b dark:border-white/10 border-black/10">
          <div className="flex items-center gap-3">
            <Activity className="text-[#00ff87] animate-pulse" size={20} />
            <h3 className="text-sm font-mono uppercase tracking-[0.2em] dark:text-white text-black">Integrity Signals</h3>
          </div>
          <span className="text-[10px] font-mono text-brand-fg/60 uppercase tracking-widest">Simulated sample</span>
        </div>

        <div className="grid md:grid-cols-2 gap-x-12 gap-y-4">
          <div>
            {renderProgressBar("Looking at screen", metrics.eyeContact, "text-[#00ff87]")}
            {renderProgressBar("Focus Level", metrics.focus, "text-[#3b82f6]")}
          </div>
          <div>
            <div className="grid grid-cols-2 gap-4">
              <div className="dark:bg-white/5 bg-black/5 border dark:border-white/10 border-black/10 p-4 rounded-xl">
                <div className="text-[10px] font-mono uppercase tracking-widest text-brand-fg/50 mb-1">Tab Switches</div>
                <div className="text-2xl font-mono dark:text-white text-black">{metrics.tabSwitches}</div>
              </div>
              <div className="dark:bg-white/5 bg-black/5 border dark:border-white/10 border-black/10 p-4 rounded-xl">
                <div className="text-[10px] font-mono uppercase tracking-widest text-brand-fg/50 mb-1">Faces visible</div>
                <div className="text-2xl font-mono dark:text-white text-black">1</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
