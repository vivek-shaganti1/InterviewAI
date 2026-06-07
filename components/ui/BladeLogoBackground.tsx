"use client";

import React, { useRef, useEffect, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { useTheme } from "next-themes";

export default function BladeLogoBackground() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const { resolvedTheme } = useTheme();
  
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  
  const { scrollY } = useScroll();
  const yParallax = useTransform(scrollY, [0, 1000], [0, 200]);
  const opacityParallax = useTransform(scrollY, [0, 800], [1, 0.3]);

  useEffect(() => {
    setMounted(true);
    const handleMouseMove = (e: MouseEvent) => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setMousePosition({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        });
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  const [windowSize, setWindowSize] = useState({ w: 1000, h: 800 });
  useEffect(() => {
    setWindowSize({ w: window.innerWidth, h: window.innerHeight });
    const handleResize = () => setWindowSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  if (!mounted) return null;

  const isLight = resolvedTheme === "light";

  const normalizedX = (mousePosition.x / windowSize.w) * 2 - 1;
  const normalizedY = (mousePosition.y / windowSize.h) * 2 - 1;

  const rotateX = normalizedY * -3; 
  const rotateY = normalizedX * 5;
  const translateX = normalizedX * 20;
  const translateY = normalizedY * 20;

  return (
    <div 
      ref={containerRef}
      className="absolute top-0 left-0 w-full h-[150vh] overflow-visible pointer-events-none z-[1]"
    >
      {/* Cyber Grid */}
      <div 
        className="absolute inset-0 z-[1]" 
        style={{
          opacity: isLight ? 1 : 0.02,
          backgroundImage: isLight 
            ? "linear-gradient(to right, rgba(0,0,0,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.03) 1px, transparent 1px)"
            : "linear-gradient(to right, #00FF88 1px, transparent 1px), linear-gradient(to bottom, #00FF88 1px, transparent 1px)",
          backgroundSize: "4rem 4rem"
        }}
      />

      {/* Film Grain Texture */}
      <div 
        className={`absolute inset-0 mix-blend-overlay z-[1] ${isLight ? 'opacity-[0.04]' : 'opacity-[0.02]'}`}
        style={{
          backgroundImage: "url('data:image/svg+xml,%3Csvg viewBox=\"0 0 200 200\" xmlns=\"http://www.w3.org/2000/svg\"%3E%3Cfilter id=\"noiseFilter\"%3E%3CfeTurbulence type=\"fractalNoise\" baseFrequency=\"0.65\" numOctaves=\"3\" stitchTiles=\"stitch\"/%3E%3C/filter%3E%3Crect width=\"100%25\" height=\"100%25\" filter=\"url(%23noiseFilter)\"/%3E%3C/svg%3E')"
        }}
      />

      {/* Mouse Spotlight */}
      <motion.div 
        className="absolute inset-0 z-[2] transition-opacity duration-500"
        style={{
          background: `radial-gradient(circle at ${mousePosition.x}px ${mousePosition.y}px, ${isLight ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.02)'}, transparent 40%)`,
        }}
      />

      {/* Massive Blade Logo Structure */}
      <motion.div
        className="absolute top-[-10vh] left-1/2 w-[1400px] h-[1400px] -translate-x-1/2 z-[3] flex justify-center perspective-[1000px] overflow-visible"
        style={{ y: yParallax, opacity: opacityParallax }}
      >
        <motion.div
          className="relative w-full h-full flex items-center justify-center transform-style-3d"
          animate={{ 
            rotateX: rotateX, 
            rotateY: rotateY,
            x: translateX,
            y: translateY,
            scale: [1, 1.01, 1],
          }}
          transition={{
            rotateX: { type: "spring", stiffness: 50, damping: 20 },
            rotateY: { type: "spring", stiffness: 50, damping: 20 },
            x: { type: "spring", stiffness: 50, damping: 20 },
            y: { type: "spring", stiffness: 50, damping: 20 },
            scale: { duration: 10, repeat: Infinity, ease: "easeInOut" }
          }}
        >
          
          {/* Layer 1: Giant Silhouette */}
          <LogoSVG 
            className="absolute inset-0 w-full h-full text-black blur-[20px] scale-105 transform-gpu" 
            style={{ opacity: isLight ? 0.02 : 0.05 }}
            fill="currentColor"
          />

          {/* Layer 3: Subtle Glow Layer */}
          <motion.div
            className="absolute inset-0 w-full h-full blur-[80px]"
            style={{ 
              opacity: isLight ? 0.04 : 0.08,
              color: isLight ? 'rgba(0,0,0,0.04)' : '#00FF88'
            }}
            animate={{ filter: ["brightness(1)", "brightness(1.1)", "brightness(1)"] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          >
            <LogoSVG className="w-full h-full" fill="currentColor" />
          </motion.div>

          {/* Layer 2: Main Blade Logo (Metallic Glass) */}
          <LogoSVG 
            className="absolute inset-0 w-full h-full drop-shadow-2xl" 
            style={{ opacity: isLight ? 0.02 : 0.05 }}
            fill={isLight ? "rgba(0,0,0,0.08)" : "url(#bladeGradient)"}
            stroke={isLight ? "rgba(0,0,0,0.1)" : "rgba(0, 255, 136, 0.2)"}
            strokeWidth="1.5"
          />

          {/* Center Glow Orb */}
          <div 
            className="absolute top-[60%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120px] h-[120px] rounded-full blur-[100px] z-[4]"
            style={{ 
              background: isLight ? 'rgba(0,0,0,0.04)' : '#00FF88',
              opacity: isLight ? 1 : 0.2 
            }}
          />

          {/* Pulsing Energy Dot */}
          <motion.div 
            className="absolute top-[60%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[5%] aspect-square rounded-full z-[5]"
            style={{
              background: isLight ? 'rgba(0,0,0,0.1)' : '#00FF88',
            }}
            animate={{ 
              boxShadow: isLight 
                ? ["0 0 20px rgba(0,0,0,0.05)", "0 0 40px rgba(0,0,0,0.1)", "0 0 20px rgba(0,0,0,0.05)"]
                : ["0 0 20px rgba(0,255,136,0.2)", "0 0 60px rgba(0,255,136,0.5)", "0 0 20px rgba(0,255,136,0.2)"],
              scale: [1, 1.05, 1]
            }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          >
            <div className="absolute inset-0 rounded-full bg-white opacity-20 blur-[1px]" />
          </motion.div>

        </motion.div>
      </motion.div>
      
      {/* Gradients defs for SVG */}
      <svg className="hidden">
        <defs>
          <linearGradient id="bladeGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#02120B" stopOpacity="0.9" />
            <stop offset="40%" stopColor="#0A2A1A" stopOpacity="0.8" />
            <stop offset="60%" stopColor="#00FF88" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#02120B" stopOpacity="0.95" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

function LogoSVG({ className, fill, stroke, strokeWidth, style }: { className?: string, fill?: string, stroke?: string, strokeWidth?: string, style?: React.CSSProperties }) {
  return (
    <svg 
      className={className} 
      viewBox="0 0 200 200" 
      xmlns="http://www.w3.org/2000/svg"
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      style={style}
    >
      <path d="M40 30 L95 130 L85 140 L25 35 Z" />
      <path d="M160 30 L105 135 L115 145 L175 35 Z" />
    </svg>
  );
}
