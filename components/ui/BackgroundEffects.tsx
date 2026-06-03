"use client";

import { motion } from "framer-motion";

export default function BackgroundEffects() {
  return (
    <div className="absolute inset-0 -z-50 overflow-hidden bg-brand-bg select-none pointer-events-none">
      
      {/* Animated Mesh Blobs - Soft Sage & Emerald Glows */}
      <div className="absolute inset-0 opacity-100 dark:opacity-50 blur-[80px] md:blur-[110px]">
        {/* Blob 1: Deep Mint / Teal */}
        <div className="absolute -left-[10%] -top-[10%] h-[50vw] w-[50vw] rounded-full bg-gradient-to-br from-emerald-400/35 to-teal-500/25 dark:from-emerald-500/15 dark:to-teal-900/5 animate-mesh-flow-1" />
        
        {/* Blob 2: Sage Green & Forest Emerald */}
        <div className="absolute -right-[10%] top-[20%] h-[45vw] w-[45vw] rounded-full bg-gradient-to-bl from-green-500/25 to-emerald-600/15 dark:from-emerald-950/15 dark:to-green-950/5 animate-mesh-flow-2" />
        
        {/* Blob 3: Soft Emerald / Moss Green */}
        <div className="absolute left-[30%] bottom-[-10%] h-[40vw] w-[40vw] rounded-full bg-gradient-to-tr from-teal-400/25 to-green-400/15 dark:from-teal-950/8 dark:to-emerald-950/8 animate-float" />
      </div>

      {/* Futuristic Grid Overlay */}
      <div className="absolute inset-0 cyber-grid opacity-30 dark:opacity-10 [mask-image:radial-gradient(circle_at_center,black_50%,transparent_90%)]" />

      {/* Elegant Radial Light Core (behind mock dashboard) */}
      <div className="absolute left-1/2 top-[75%] md:top-[70%] h-[500px] w-[90vw] max-w-[1200px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-tr from-accent-green/30 via-accent-emerald/20 to-transparent blur-[120px] opacity-100 dark:opacity-50 animate-glow-breath" />

      {/* QClay Laser Lines rising from the bottom */}
      <div className="absolute inset-x-0 bottom-0 h-[450px] flex justify-center gap-16 pointer-events-none opacity-30 dark:opacity-45">
        {[...Array(4)].map((_, i) => (
          <motion.div
            key={`laser-${i}`}
            className="w-[1px] bg-gradient-to-t from-transparent via-accent-green/30 to-transparent"
            animate={{
              opacity: [0.15, 0.45, 0.15],
              height: ["240px", "400px", "240px"],
            }}
            transition={{
              duration: 5 + i * 1.5,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        ))}
      </div>

      {/* Floating QClay Tech Nodes */}
      <div className="absolute inset-0 pointer-events-none hidden lg:block overflow-hidden">
        {/* Node 1: Cortex (Top-Left) */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.8, duration: 1 }}
          className="absolute left-[6%] top-[28%] flex items-center gap-3.5"
        >
          <div className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-green opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-accent-green"></span>
          </div>
          <div className="flex flex-col text-left">
            <span className="text-[10px] font-mono tracking-widest text-brand-fg/30 uppercase">Node // Cortex</span>
            <span className="text-[11px] font-black text-brand-fg/60">20,945 p/s</span>
          </div>
        </motion.div>

        {/* Node 2: Quant (Top-Right) */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 1, duration: 1 }}
          className="absolute right-[8%] top-[34%] flex items-center gap-3.5"
        >
          <div className="flex flex-col text-right">
            <span className="text-[10px] font-mono tracking-widest text-brand-fg/30 uppercase">Node // Quant</span>
            <span className="text-[11px] font-black text-brand-fg/60">2,945 p/s</span>
          </div>
          <div className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-green opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-accent-green"></span>
          </div>
        </motion.div>

        {/* Node 3: Aelf (Bottom-Left) */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 1.2, duration: 1 }}
          className="absolute left-[5%] bottom-[28%] flex items-center gap-3.5"
        >
          <div className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-green opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-accent-green"></span>
          </div>
          <div className="flex flex-col text-left">
            <span className="text-[10px] font-mono tracking-widest text-brand-fg/30 uppercase">Node // Aelf</span>
            <span className="text-[11px] font-black text-brand-fg/60">19,345 p/s</span>
          </div>
        </motion.div>

        {/* Node 4: Meeton (Bottom-Right) */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 1.4, duration: 1 }}
          className="absolute right-[7%] bottom-[24%] flex items-center gap-3.5"
        >
          <div className="flex flex-col text-right">
            <span className="text-[10px] font-mono tracking-widest text-brand-fg/30 uppercase">Node // Meeton</span>
            <span className="text-[11px] font-black text-brand-fg/60">440 p/s</span>
          </div>
          <div className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-green opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-accent-green"></span>
          </div>
        </motion.div>
      </div>

      {/* Floating Sparkles / Mint Green Cosmic Dust */}
      <div className="absolute inset-0 opacity-40 dark:opacity-20">
        {[...Array(6)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute h-1 w-1 rounded-full bg-white dark:bg-emerald-300 shadow-[0_0_10px_rgba(0,255,135,0.6)]"
            style={{
              top: `${15 + i * 15}%`,
              left: `${10 + (i * 17) % 80}%`,
            }}
            animate={{
              y: [0, -30, 0],
              opacity: [0.2, 1, 0.2],
              scale: [0.8, 1.3, 0.8],
            }}
            transition={{
              duration: 5 + i * 2,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        ))}
      </div>
    </div>
  );
}