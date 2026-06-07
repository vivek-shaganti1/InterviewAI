"use client";
import React from "react";
import { motion } from "framer-motion";
import { AnimatedLogo } from "./AnimatedLogo";

interface LoadingScreenProps {
  message?: string;
  subMessage?: string;
}

export function LoadingScreen({
  message = "InterviewAI",
  subMessage = "Initializing Intelligence...",
}: LoadingScreenProps) {
  return (
    <div className="fixed inset-0 z-50 bg-[#050505] flex flex-col items-center justify-center backdrop-blur-xl">
      {/* Dynamic ambient background glow that expands outward */}
      <motion.div
        initial={{ opacity: 0.1, scale: 0.8 }}
        animate={{
          opacity: [0.1, 0.25, 0.1],
          scale: [0.8, 1.2, 0.8],
        }}
        transition={{
          duration: 4,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="absolute w-[400px] h-[400px] rounded-full bg-accent-green/10 blur-[120px] pointer-events-none -z-10"
      />

      {/* Main Logo Container */}
      <div className="flex flex-col items-center gap-6">
        <AnimatedLogo size={80} />

        {/* Text Area */}
        <div className="text-center mt-2 space-y-1.5 z-10">
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6, duration: 0.8, ease: "easeOut" }}
            className="text-2xl font-black tracking-tight text-white"
          >
            {message === "InterviewAI" ? (
              <>
                Interview<span className="text-accent-green">AI</span>
              </>
            ) : (
              message
            )}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.45 }}
            transition={{ delay: 1.1, duration: 0.8 }}
            className="text-xs font-mono tracking-widest text-brand-fg/80 uppercase font-semibold"
          >
            {subMessage}
          </motion.p>
        </div>
      </div>
    </div>
  );
}
export default LoadingScreen;
