"use client";
import React from "react";
import { motion } from "framer-motion";

interface LogoProps {
  size?: number;
  variant?: "symbol" | "lockup" | "user";
  className?: string;
}

export function Logo({ size = 32, variant = "symbol", className = "" }: LogoProps) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      {/* SVG Icon */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        <defs>
          <filter id="neonStaticGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id="neonStaticGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#00FF88" />
            <stop offset="100%" stopColor="#B7FF00" />
          </linearGradient>
        </defs>

        {/* Outer glowing ring / Sci-Fi Dial Boundary */}
        <circle 
          cx="50" 
          cy="50" 
          r="46" 
          stroke="url(#neonStaticGrad)" 
          strokeWidth="1.5" 
          strokeDasharray="4 4" 
          opacity="0.2" 
        />
        <circle 
          cx="50" 
          cy="50" 
          r="40" 
          stroke="rgba(255,255,255,0.03)" 
          strokeWidth="1" 
        />

        <g filter="url(#neonStaticGlow)">
          {/* Static Left Bar of futuristic V */}
          <line
            x1="25"
            y1="20"
            x2="46"
            y2="62"
            stroke="url(#neonStaticGrad)"
            strokeWidth="7.5"
            strokeLinecap="round"
          />
          
          {/* Static Right Bar of futuristic V */}
          <line
            x1="75"
            y1="20"
            x2="54"
            y2="62"
            stroke="url(#neonStaticGrad)"
            strokeWidth="7.5"
            strokeLinecap="round"
          />

          {/* Glowing Bouncing / Squashing Dot Core */}
          <motion.circle
            cx="50"
            cy="74"
            r="6"
            fill="#B7FF00"
            animate={{
              y: [0, 8, 0],
              scaleX: [1, 1.2, 1],
              scaleY: [1, 0.8, 1],
            }}
            style={{ transformOrigin: "50px 74px" }}
            transition={{
              duration: 1.2,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />

          {/* Emitted Neon Energy Pulse at Impact Point */}
          <motion.circle
            cx="50"
            cy="82"
            r="6"
            stroke="#00FF88"
            strokeWidth="1.5"
            fill="none"
            animate={{
              scale: [0.8, 1.8, 2.4],
              opacity: [0, 0.65, 0],
            }}
            transition={{
              duration: 1.2,
              repeat: Infinity,
              ease: "easeOut",
              times: [0, 0.5, 1], // Trigger peak scale/opacity at maximum extension (impact)
            }}
          />
        </g>
      </svg>

      {/* Optional Brand Text labels */}
      {variant === "lockup" && (
        <span className="font-black text-sm tracking-tight text-brand-fg dark:text-white select-none">
          Interview<span className="text-accent-green">AI</span>
        </span>
      )}

      {variant === "user" && (
        <span className="font-mono text-xs font-bold tracking-wider text-brand-fg/70 select-none">
          vivek<span className="text-accent-green">@interview</span>
        </span>
      )}
    </div>
  );
}
export default Logo;
