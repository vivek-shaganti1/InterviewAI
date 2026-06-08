"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Logo } from "@/components/ui/Logo";

interface Props {
  onComplete: () => void;
}

export function CinematicOverlay({ onComplete }: Props) {
  const [phase, setPhase] = useState<"enter" | "flash" | "exit">("enter");

  useEffect(() => {
    // Sharp sequence timing
    const t1 = setTimeout(() => setPhase("flash"), 800);
    const t2 = setTimeout(() => setPhase("exit"), 1400);
    const t3 = setTimeout(() => onComplete(), 2000);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [onComplete]);

  return (
    <motion.div
      className="fixed inset-0 z-[99999] flex items-center justify-center overflow-hidden bg-brand-bg"
      initial={{ opacity: 1 }}
      animate={{ opacity: phase === "exit" ? 0 : 1 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
    >
      <AnimatePresence>
        {phase !== "exit" && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0, filter: "blur(10px)" }}
            animate={{ 
              scale: phase === "flash" ? 1.05 : 1, 
              opacity: 1, 
              filter: phase === "flash" ? "blur(0px) brightness(1.5)" : "blur(0px) brightness(1)" 
            }}
            exit={{ scale: 1.1, opacity: 0, filter: "blur(20px)" }}
            transition={{ 
              duration: phase === "flash" ? 0.2 : 0.8, 
              ease: "circOut" 
            }}
            className="relative"
          >
            {/* The Logo itself */}
            <Logo size={120} variant="symbol" />
            
            {/* Flash Effect */}
            {phase === "flash" && (
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: [0, 1, 0], scale: [0.8, 2, 3] }}
                transition={{ duration: 0.6, ease: "easeOut" }}
                className="absolute inset-0 bg-accent-green rounded-full blur-[40px] mix-blend-screen"
                style={{ zIndex: -1 }}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
