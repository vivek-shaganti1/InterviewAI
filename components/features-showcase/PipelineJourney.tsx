"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Upload, Video, Activity, Brain, Gavel, FileCheck } from "lucide-react";

const steps = [
  { id: "resume", title: "Resume Ingestion", icon: <Upload size={20} /> },
  { id: "interview", title: "Dynamic AI Interview", icon: <Video size={20} /> },
  { id: "telemetry", title: "Telemetry Analysis", icon: <Activity size={20} /> },
  { id: "consensus", title: "Agent Consensus", icon: <Brain size={20} /> },
  { id: "decision", title: "Decision Engine", icon: <Gavel size={20} /> },
  { id: "recommendation", title: "Hiring Recommendation", icon: <FileCheck size={20} /> },
];

export default function PipelineJourney() {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % steps.length);
    }, 2000); // Sequence every 2 seconds
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="w-full max-w-4xl mx-auto py-12 px-6">
      <div className="relative flex flex-col md:flex-row justify-between items-center md:items-start gap-8 md:gap-0">
        
        {/* Background connector line (Desktop) */}
        <div className="hidden md:block absolute top-8 left-10 right-10 h-0.5 dark:bg-white/5 bg-black/5 z-0" />
        
        {/* Animated flow line (Desktop) */}
        <div className="hidden md:block absolute top-8 left-10 h-0.5 bg-accent-green z-0 transition-all duration-700 ease-in-out" style={{ width: `calc(${(activeStep / (steps.length - 1)) * 100}% - 2.5rem)` }} />

        {/* Background connector line (Mobile) */}
        <div className="md:hidden absolute top-0 bottom-0 left-8 w-0.5 dark:bg-white/5 bg-black/5 z-0" />
        
        {/* Animated flow line (Mobile) */}
        <div className="md:hidden absolute top-0 left-8 w-0.5 bg-accent-green z-0 transition-all duration-700 ease-in-out" style={{ height: `${(activeStep / (steps.length - 1)) * 100}%` }} />

        {steps.map((step, idx) => {
          const isActive = idx === activeStep;
          const isPast = idx < activeStep;
          
          return (
            <div key={step.id} className="relative z-10 flex md:flex-col items-center gap-6 md:gap-4 w-full md:w-auto">
              {/* Icon Circle */}
              <motion.div 
                className={`w-16 h-16 rounded-2xl flex items-center justify-center border-2 transition-colors duration-500 shrink-0 ${
                  isActive ? 'dark:bg-black bg-white border-accent-green text-accent-green shadow-[0_0_30px_rgba(0,255,135,0.4)]' : 
                  isPast ? 'bg-accent-green/10 border-accent-green/30 text-accent-green' : 
                  'dark:bg-black bg-white dark:border-white/10 border-black/10 text-brand-fg/30'
                }`}
                animate={{ scale: isActive ? 1.1 : 1 }}
              >
                {step.icon}
              </motion.div>

              {/* Text Label */}
              <div className="text-left md:text-center w-full md:w-32">
                <div className={`text-xs font-bold uppercase tracking-widest font-mono transition-colors duration-500 ${
                  isActive ? 'dark:text-white text-black' : 
                  isPast ? 'text-brand-fg/70' : 
                  'text-brand-fg/30'
                }`}>
                  {step.title}
                </div>
                {isActive && (
                  <motion.div 
                    initial={{ opacity: 0, y: 5 }} 
                    animate={{ opacity: 1, y: 0 }} 
                    className="text-[10px] text-accent-green mt-1 font-mono uppercase tracking-wider"
                  >
                    Processing...
                  </motion.div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
