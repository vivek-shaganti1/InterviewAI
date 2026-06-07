"use client";

import React, { useRef, useEffect, useState } from "react";
import { motion, useScroll, useTransform, useSpring } from "framer-motion";

export default function BladeLogoBackground() {
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Mouse position state for reactive effects
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const [isHovering, setIsHovering] = useState(false);
  
  // Parallax scrolling
  const { scrollY } = useScroll();
  const yParallax = useTransform(scrollY, [0, 1000], [0, 300]);
  const opacityParallax = useTransform(scrollY, [0, 800], [1, 0.2]);

  // Smooth mouse tracking for the spotlight
  useEffect(() => {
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

  // Calculate 3D tilt based on mouse position relative to window center
  const [windowSize, setWindowSize] = useState({ w: 1000, h: 800 });
  useEffect(() => {
    setWindowSize({ w: window.innerWidth, h: window.innerHeight });
    const handleResize = () => setWindowSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Center-based mouse coords (-1 to 1)
  const normalizedX = (mousePosition.x / windowSize.w) * 2 - 1;
  const normalizedY = (mousePosition.y / windowSize.h) * 2 - 1;

  // Reactivity: rotateX ±3deg, rotateY ±5deg
  const rotateX = normalizedY * -3; 
  const rotateY = normalizedX * 5;
  
  // Translate ±20px
  const translateX = normalizedX * 20;
  const translateY = normalizedY * 20;

  return (
    <div 
      ref={containerRef}
      className="absolute top-0 left-0 w-full h-[150vh] overflow-hidden pointer-events-none z-0"
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
    >
      {/* 1. Background Enhancement: Faint Cyber Grid */}
      <div 
        className="absolute inset-0 z-0 opacity-[0.03]" 
        style={{
          backgroundImage: "linear-gradient(to right, #00FF88 1px, transparent 1px), linear-gradient(to bottom, #00FF88 1px, transparent 1px)",
          backgroundSize: "4rem 4rem"
        }}
      />

      {/* 2. Background Enhancement: Film Grain Texture */}
      <div 
        className="absolute inset-0 z-0 opacity-[0.02] mix-blend-overlay"
        style={{
          backgroundImage: "url('data:image/svg+xml,%3Csvg viewBox=\"0 0 200 200\" xmlns=\"http://www.w3.org/2000/svg\"%3E%3Cfilter id=\"noiseFilter\"%3E%3CfeTurbulence type=\"fractalNoise\" baseFrequency=\"0.65\" numOctaves=\"3\" stitchTiles=\"stitch\"/%3E%3C/filter%3E%3Crect width=\"100%25\" height=\"100%25\" filter=\"url(%23noiseFilter)\"/%3E%3C/svg%3E')"
        }}
      />

      {/* 3. Background Enhancement: Massive Radial Glow (static base) */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-[#00FF88] rounded-full blur-[120px] opacity-10 z-0" />

      {/* 4. Mouse Reactive Spotlight */}
      <motion.div 
        className="absolute inset-0 z-10 transition-opacity duration-500"
        style={{
          background: `radial-gradient(circle at ${mousePosition.x}px ${mousePosition.y}px, rgba(0,255,136,0.15), transparent 40%)`,
          opacity: 1 // Always visible spotlight, follows cursor
        }}
      />

      {/* 5. The Massive Blade Logo Structure */}
      <motion.div
        className="absolute top-[10vh] left-1/2 w-[80vw] max-w-[1200px] -translate-x-1/2 z-20 flex justify-center perspective-[1000px]"
        style={{ y: yParallax, opacity: opacityParallax }}
      >
        <motion.div
          className="relative w-full aspect-square flex items-center justify-center transform-style-3d"
          animate={{ 
            rotateX: rotateX, 
            rotateY: rotateY,
            x: translateX,
            y: translateY,
            scale: [1, 1.03, 1],
          }}
          transition={{
            rotateX: { type: "spring", stiffness: 50, damping: 20 },
            rotateY: { type: "spring", stiffness: 50, damping: 20 },
            x: { type: "spring", stiffness: 50, damping: 20 },
            y: { type: "spring", stiffness: 50, damping: 20 },
            scale: { duration: 8, repeat: Infinity, ease: "easeInOut" }
          }}
        >
          
          {/* Layer 1: Giant Silhouette */}
          <LogoSVG 
            className="absolute inset-0 w-full h-full text-black blur-[20px] opacity-5 scale-105 transform-gpu" 
            fill="currentColor"
          />

          {/* Layer 3: Glow Layer */}
          <motion.div
            className="absolute inset-0 w-full h-full blur-[60px] opacity-20 text-[#00FF88]"
            animate={{ filter: ["brightness(1)", "brightness(1.3)", "brightness(1)"] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          >
            <LogoSVG className="w-full h-full" fill="currentColor" />
          </motion.div>

          {/* Layer 2: Main Blade Logo */}
          <LogoSVG 
            className="absolute inset-0 w-full h-full opacity-[0.15] drop-shadow-2xl" 
            fill="url(#bladeGradient)"
            stroke="rgba(0, 255, 136, 0.4)"
            strokeWidth="2"
          />

          {/* Center Core Dot - Animated separately */}
          <motion.div 
            className="absolute bottom-[20%] left-1/2 -translate-x-1/2 w-[8%] aspect-square rounded-full bg-[#00FF88] shadow-[0_0_60px_rgba(0,255,136,0.8)] z-30"
            animate={{ 
              boxShadow: [
                "0 0 40px rgba(0,255,136,0.4)", 
                "0 0 100px rgba(0,255,136,0.9)", 
                "0 0 40px rgba(0,255,136,0.4)"
              ],
              scale: [1, 1.1, 1]
            }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          >
            <div className="absolute inset-0 rounded-full bg-white opacity-40 blur-[2px]" />
          </motion.div>

        </motion.div>
      </motion.div>
      
      {/* Gradients defs for SVG */}
      <svg className="hidden">
        <defs>
          <linearGradient id="bladeGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            {/* Glass-metal hybrid material, dark emerald tint */}
            <stop offset="0%" stopColor="#0a2a1a" stopOpacity="0.8" />
            <stop offset="50%" stopColor="#00FF88" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#02120b" stopOpacity="0.9" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

// Reusable SVG paths for the "V" blades, without the dot
function LogoSVG({ className, fill, stroke, strokeWidth }: { className?: string, fill?: string, stroke?: string, strokeWidth?: string }) {
  return (
    <svg 
      className={className} 
      viewBox="0 0 200 200" 
      xmlns="http://www.w3.org/2000/svg"
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
    >
      {/* Left Blade - razor sharp, slightly less aggressive */}
      <path d="M40 30 L95 130 L85 140 L25 35 Z" />
      {/* Right Blade - slightly different angle, more aggressive */}
      <path d="M160 30 L105 135 L115 145 L175 35 Z" />
    </svg>
  );
}
