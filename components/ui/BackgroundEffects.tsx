"use client";

import { motion, useSpring, useMotionValue } from "framer-motion";
import { useEffect, useState } from "react";

// Standard passive background details
export default function BackgroundEffects() {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const particleX = useMotionValue(0);
  const particleY = useMotionValue(0);
  const particleSpringX = useSpring(particleX, { damping: 40, stiffness: 60 });
  const particleSpringY = useSpring(particleY, { damping: 40, stiffness: 60 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const { clientX, clientY } = e;
      const midX = window.innerWidth / 2;
      const midY = window.innerHeight / 2;

      particleX.set((clientX - midX) / 18);
      particleY.set((clientY - midY) / 18);
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, [particleX, particleY]);

  return (
    <div className="absolute inset-0 -z-50 overflow-hidden bg-brand-bg select-none pointer-events-none">
      {/* Floating Particles */}
      <motion.div
        style={{ x: particleSpringX, y: particleSpringY }}
        className="absolute inset-0 pointer-events-none overflow-hidden"
      >
        <motion.div
          className="absolute h-2 w-2 rounded-full bg-accent-green blur-[1px] opacity-[0.03] shadow-[0_0_8px_#00ff88]"
          style={{ top: "22%", left: "32%" }}
          animate={{
            y: [0, -45, 0],
            x: [0, -10, 0],
            opacity: [0.02, 0.04, 0.02]
          }}
          transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute h-4 w-4 rounded-full bg-accent-emerald blur-[2px] opacity-[0.02] shadow-[0_0_10px_#10b981]"
          style={{ bottom: "25%", right: "32%" }}
          animate={{
            y: [0, 50, 0],
            x: [0, 25, 0],
            opacity: [0.01, 0.03, 0.01]
          }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute h-2.5 w-2.5 rounded-full bg-accent-green blur-[1px] opacity-[0.04] shadow-[0_0_8px_#00ff88]"
          style={{ bottom: "35%", left: "26%" }}
          animate={{
            y: [0, -45, 0],
            x: [0, -15, 0],
            opacity: [0.04, 0.08, 0.04]
          }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        />
      </motion.div>

      {/* Animated Mesh Blobs */}
      <div className="absolute inset-0 opacity-100 dark:opacity-50 blur-[80px] md:blur-[110px]">
        <div className="absolute -left-[10%] -top-[10%] h-[50vw] w-[50vw] rounded-full bg-gradient-to-br from-emerald-400/35 to-teal-500/25 dark:from-emerald-500/15 dark:to-teal-900/5 animate-mesh-flow-1" />
        <div className="absolute -right-[10%] top-[20%] h-[45vw] w-[45vw] rounded-full bg-gradient-to-bl from-green-500/25 to-emerald-600/15 dark:from-emerald-950/15 dark:to-green-950/5 animate-mesh-flow-2" />
      </div>

      {/* Grid Overlay */}
      <div className="absolute inset-0 cyber-grid opacity-30 dark:opacity-10 [mask-image:radial-gradient(circle_at_center,black_50%,transparent_90%)]" />

      {/* Elegant Radial Light Core */}
      <div className="absolute left-1/2 top-[75%] md:top-[70%] h-[500px] w-[90vw] max-w-[1200px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-tr from-accent-green/30 via-accent-emerald/20 to-transparent blur-[120px] opacity-100 dark:opacity-50 animate-glow-breath" />
    </div>
  );
}