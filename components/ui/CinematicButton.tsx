"use client";

import React from "react";
import { motion } from "framer-motion";

interface CinematicButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  isLoading?: boolean;
  variant?: "primary" | "secondary" | "outline";
  children: React.ReactNode;
}

export function CinematicButton({
  isLoading = false,
  variant = "primary",
  children,
  className = "",
  disabled,
  ...props
}: CinematicButtonProps) {
  
  // Style variations matching our dark/premium aesthetic
  const getVariantStyles = () => {
    switch (variant) {
      case "secondary":
        return "bg-zinc-900 border border-white/5 hover:border-white/10 hover:bg-zinc-850 text-white shadow-sm";
      case "outline":
        return "bg-transparent border border-brand-fg/15 hover:bg-brand-fg/5 text-brand-fg";
      default:
        return "bg-brand-fg text-brand-bg hover:opacity-90 shadow-[0_4px_20px_-4px_rgba(0,255,136,0.15)]";
    }
  };

  return (
    <button
      disabled={isLoading || disabled}
      className={`relative inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-sm font-bold transition-all duration-300 disabled:opacity-70 disabled:cursor-not-allowed select-none ${getVariantStyles()} ${className}`}
      {...props}
    >
      {/* 1. Main Button Label */}
      <span className={`flex items-center gap-2 transition-all duration-300 ${isLoading ? "opacity-0 scale-95" : "opacity-100 scale-100"}`}>
        {children}
      </span>

      {/* 2. Premium V Logo Loader */}
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center">
          <svg
            width={28}
            height={28}
            viewBox="0 0 100 100"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="filter drop-shadow-[0_0_6px_rgba(0,255,136,0.4)]"
          >
            <defs>
              <linearGradient id="btnLoaderGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#00FF88" />
                <stop offset="100%" stopColor="#B6FF00" />
              </linearGradient>
              <filter id="btnGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur in="SourceGraphic" stdDeviation="2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Left Stroke soft breathing */}
            <motion.line
              x1="25"
              y1="20"
              x2="46"
              y2="62"
              stroke="url(#btnLoaderGrad)"
              strokeWidth="8.5"
              strokeLinecap="round"
              filter="url(#btnGlow)"
              animate={{ opacity: [0.6, 1, 0.6] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
            />

            {/* Right Stroke soft breathing */}
            <motion.line
              x1="75"
              y1="20"
              x2="54"
              y2="62"
              stroke="url(#btnLoaderGrad)"
              strokeWidth="8.5"
              strokeLinecap="round"
              filter="url(#btnGlow)"
              animate={{ opacity: [0.6, 1, 0.6] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut", delay: 0.15 }}
            />

            {/* Dot quick pulsing */}
            <motion.circle
              cx="50"
              cy="74"
              r="6.5"
              fill="#B6FF00"
              filter="url(#btnGlow)"
              animate={{
                scale: [1, 1.35, 1],
                opacity: [0.8, 1, 0.8]
              }}
              transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
            />
          </svg>
        </div>
      )}
    </button>
  );
}
