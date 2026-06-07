"use client";
import React from "react";
import { motion } from "framer-motion";

interface ButtonLoaderProps {
  size?: number;
}

export function ButtonLoader({ size = 20 }: ButtonLoaderProps) {
  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{
        scale: [0.8, 1.0, 0.8],
        rotate: [-6, 6, -6],
        opacity: 1,
      }}
      exit={{ scale: 0.8, opacity: 0 }}
      transition={{
        scale: {
          duration: 1.0, // Pulse every second
          repeat: Infinity,
          ease: "easeInOut",
        },
        rotate: {
          duration: 2.2, // Subtly swing left/right
          repeat: Infinity,
          ease: "easeInOut",
        },
        opacity: {
          duration: 0.15,
        },
      }}
      className="flex items-center justify-center shrink-0"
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
          <linearGradient id="btnLoaderGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#00FF88" />
            <stop offset="100%" stopColor="#B7FF00" />
          </linearGradient>
        </defs>

        {/* Outer subtle glow on the button scale loader */}
        <g filter="drop-shadow(0px 0px 4px rgba(0, 255, 136, 0.45))">
          {/* Left Bar */}
          <line
            x1="25"
            y1="20"
            x2="46"
            y2="62"
            stroke="url(#btnLoaderGrad)"
            strokeWidth="9"
            strokeLinecap="round"
          />
          {/* Right Bar */}
          <line
            x1="75"
            y1="20"
            x2="54"
            y2="62"
            stroke="url(#btnLoaderGrad)"
            strokeWidth="9"
            strokeLinecap="round"
          />
          {/* Center Dot */}
          <circle cx="50" cy="78" r="7" fill="#B7FF00" />
        </g>
      </svg>
    </motion.div>
  );
}
export default ButtonLoader;
