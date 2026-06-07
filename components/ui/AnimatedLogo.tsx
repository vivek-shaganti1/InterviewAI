"use client";
import React from "react";
import { motion } from "framer-motion";

interface AnimatedLogoProps {
  size?: number;
  className?: string;
}

export function AnimatedLogo({ size = 64, className = "" }: AnimatedLogoProps) {
  return (
    <motion.div
      variants={{
        initial: { y: 0 },
        animate: {
          y: [-3, 3, -3],
          transition: {
            duration: 3.5,
            repeat: Infinity,
            ease: "easeInOut",
          },
        },
      }}
      initial="initial"
      animate="animate"
      className={`relative flex items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Breathing Neon Glow Filter controlled via motion filter variants */}
          <filter id="neonAnimatedGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          
          <linearGradient id="neonAnimGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#00FF88" />
            <stop offset="100%" stopColor="#B7FF00" />
          </linearGradient>
        </defs>

        <motion.g
          filter="url(#neonAnimatedGlow)"
          animate={{
            opacity: [0.85, 1, 0.85],
          }}
          transition={{
            duration: 3.5,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        >
          {/* Left Bar: Draw from top-left (25, 20) down-right to (46, 62) */}
          <motion.line
            x1="25"
            y1="20"
            x2="46"
            y2="62"
            stroke="url(#neonAnimGrad)"
            strokeWidth="7.5"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{
              duration: 1.2,
              ease: [0.16, 1, 0.3, 1], // Spring-like custom ease
            }}
          />

          {/* Right Bar: Draw from top-right (75, 20) down-left to (54, 62) */}
          <motion.line
            x1="75"
            y1="20"
            x2="54"
            y2="62"
            stroke="url(#neonAnimGrad)"
            strokeWidth="7.5"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{
              duration: 1.2,
              ease: [0.16, 1, 0.3, 1],
            }}
          />

          {/* Center Dot: Fades in after bars finish drawing */}
          <motion.circle
            cx="50"
            cy="78"
            r="5"
            fill="#B7FF00"
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{
              delay: 0.9,
              type: "spring",
              stiffness: 120,
              damping: 10,
            }}
          />
        </motion.g>
      </svg>
    </motion.div>
  );
}
