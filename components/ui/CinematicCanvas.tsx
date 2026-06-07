"use client";

import React, { useEffect, useRef } from "react";

interface CinematicCanvasProps {
  phase: "empty" | "awakening" | "strokes" | "dot" | "lockup" | "finished" | "loading" | "transition";
  onPhaseComplete?: (phaseName: string) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  color: string;
  life: number;
  decay: number;
  angle?: number;
  radius?: number;
  speed?: number;
}

export function CinematicCanvas({ phase }: CinematicCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);

  // Particle sets
  const ambientParticles = useRef<Particle[]>([]);
  const trailParticles = useRef<Particle[]>([]);
  const compressionParticles = useRef<Particle[]>([]);
  const scatterParticles = useRef<Particle[]>([]);
  
  // Shockwave rings
  const shockwaves = useRef<{ radius: number; alpha: number; speed: number; width: number }[]>([]);
  
  // Screen flash opacity
  const flashOpacity = useRef(0);

  // Bezier curve calculations
  const getCubicBezier = (p0: number, p1: number, p2: number, p3: number, t: number) => {
    const term0 = Math.pow(1 - t, 3) * p0;
    const term1 = 3 * Math.pow(1 - t, 2) * t * p1;
    const term2 = 3 * (1 - t) * Math.pow(t, 2) * p2;
    const term3 = Math.pow(t, 3) * p3;
    return term0 + term1 + term2 + term3;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", handleResize);

    // Timeline durations in ms
    const DURATIONS = {
      empty: 800,
      awakening: 1000,
      strokes: 1500,
      dot: 800,
      lockup: 800,
      transition: 850
    };

    // Helper positions relative to viewport size
    const getLogoCenter = () => ({
      x: width / 2,
      y: height * 0.42,
    });

    const createParticle = (x: number, y: number, type: "ambient" | "trail" | "compress" | "scatter"): Particle => {
      const angle = Math.random() * Math.PI * 2;
      const size = Math.random() * 2 + 1;
      
      let color = "0, 255, 136"; // Neon green glow
      if (Math.random() > 0.65) {
        color = "182, 255, 0"; // Lime yellow accent
      } else if (Math.random() > 0.85) {
        color = "0, 229, 255"; // Cyan energy spark
      }

      if (type === "compress") {
        const radius = Math.random() * 300 + 150;
        return {
          x: x + Math.cos(angle) * radius,
          y: y + Math.sin(angle) * radius,
          vx: 0,
          vy: 0,
          size: Math.random() * 2 + 0.8,
          alpha: Math.random() * 0.8 + 0.2,
          life: 1,
          decay: Math.random() * 0.005 + 0.002,
          angle,
          radius,
          speed: Math.random() * 0.02 + 0.015,
          color,
        };
      }

      if (type === "scatter") {
        const speed = Math.random() * 8 + 4;
        return {
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: Math.random() * 3 + 1,
          alpha: 1,
          life: 1,
          decay: Math.random() * 0.03 + 0.015,
          color,
        };
      }

      if (type === "trail") {
        return {
          x,
          y,
          vx: (Math.random() - 0.5) * 1.5,
          vy: (Math.random() - 0.5) * 1.5,
          size: Math.random() * 2.5 + 1.2,
          alpha: 0.9,
          life: 1,
          decay: Math.random() * 0.04 + 0.02,
          color,
        };
      }

      // Ambient particles
      const speed = Math.random() * 0.6 + 0.1;
      return {
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.05, // Subtle upward drift
        size: Math.random() * 1.8 + 0.5,
        alpha: Math.random() * 0.4 + 0.05,
        life: 1,
        decay: Math.random() * 0.008 + 0.003,
        color,
      };
    };

    let localPhase = phase;
    let phaseProgress = 0;
    startTimeRef.current = performance.now();

    // Trigger shockwave & flashes on phase updates
    const triggerPhaseTransitionEffects = (p: string) => {
      const center = getLogoCenter();
      
      if (p === "lockup" || p === "transition") {
        // Screen flash ignition
        flashOpacity.current = 0.9;
        
        // Massive shockwave expansion
        shockwaves.current.push(
          { radius: 10, alpha: 1, speed: 10, width: 4 },
          { radius: 25, alpha: 0.6, speed: 7, width: 8 }
        );

        // Scatter explosion particles
        for (let i = 0; i < 90; i++) {
          scatterParticles.current.push(createParticle(center.x, center.y + 43, "scatter"));
        }
      }
    };

    // Main Canvas Render loop
    const tick = (now: number) => {
      if (!startTimeRef.current) startTimeRef.current = now;
      const elapsed = now - startTimeRef.current;

      // Track phase transition timing internally if running main sequence
      if (phase !== "loading" && phase !== "transition" && phase !== "finished") {
        const duration = DURATIONS[phase as keyof typeof DURATIONS] || 1000;
        phaseProgress = Math.min(1, elapsed / duration);
      }

      ctx.clearRect(0, 0, width, height);

      const logoCenter = getLogoCenter();

      // 1. Draw atmospheric green volumetric fog (Phase 1+)
      const fogGradient = ctx.createRadialGradient(
        logoCenter.x,
        logoCenter.y,
        50,
        logoCenter.x,
        logoCenter.y,
        width * 0.45
      );
      // Breathing fog opacity
      const fogPulse = 0.02 + Math.sin(now * 0.001) * 0.008;
      fogGradient.addColorStop(0, `rgba(0, 255, 136, ${fogPulse})`);
      fogGradient.addColorStop(0.6, `rgba(16, 185, 129, ${fogPulse * 0.3})`);
      fogGradient.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = fogGradient;
      ctx.fillRect(0, 0, width, height);

      // 2. Phase 2: Signal Sparks
      if (phase === "awakening") {
        const leftSpark = { x: 80, y: logoCenter.y };
        const rightSpark = { x: width - 80, y: logoCenter.y };
        
        // Render glowing sparks
        ctx.fillStyle = "rgba(0, 255, 136, 0.9)";
        ctx.shadowColor = "rgba(0, 255, 136, 0.8)";
        ctx.shadowBlur = 15;
        
        ctx.beginPath();
        ctx.arc(leftSpark.x + (Math.random() - 0.5) * 4, leftSpark.y + (Math.random() - 0.5) * 4, 3, 0, Math.PI * 2);
        ctx.arc(rightSpark.x + (Math.random() - 0.5) * 4, rightSpark.y + (Math.random() - 0.5) * 4, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0; // Reset

        // Ambient leakage around sparks
        if (Math.random() > 0.5) {
          ambientParticles.current.push(createParticle(leftSpark.x, leftSpark.y, "ambient"));
          ambientParticles.current.push(createParticle(rightSpark.x, rightSpark.y, "ambient"));
        }
      }

      // 3. Phase 3: The Hunt (Curved Bezier Comets)
      if (phase === "strokes") {
        const t = phaseProgress;

        // Path control points
        const leftP0 = { x: -150, y: logoCenter.y - 200 };
        const leftP1 = { x: width * 0.15, y: height * 0.85 };
        const leftP2 = { x: width * 0.35, y: height * 0.15 };
        const leftP3 = { x: logoCenter.x - 26, y: logoCenter.y - 16 }; // Lockup target endpoint

        const rightP0 = { x: width + 150, y: logoCenter.y - 200 };
        const rightP1 = { x: width * 0.85, y: height * 0.85 };
        const rightP2 = { x: width * 0.65, y: height * 0.15 };
        const rightP3 = { x: logoCenter.x + 26, y: logoCenter.y - 16 };

        const leftCometX = getCubicBezier(leftP0.x, leftP1.x, leftP2.x, leftP3.x, t);
        const leftCometY = getCubicBezier(leftP0.y, leftP1.y, leftP2.y, leftP3.y, t);

        const rightCometX = getCubicBezier(rightP0.x, rightP1.x, rightP2.x, rightP3.x, t);
        const rightCometY = getCubicBezier(rightP0.y, rightP1.y, rightP2.y, rightP3.y, t);

        // Draw comets with custom glowing lines
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.shadowBlur = 25;
        
        ctx.strokeStyle = "rgba(0, 255, 136, 0.95)";
        ctx.shadowColor = "rgba(0, 255, 136, 0.9)";
        
        // Left comet head drawing
        ctx.beginPath();
        ctx.arc(leftCometX, leftCometY, 4.5, 0, Math.PI * 2);
        ctx.stroke();

        // Right comet head drawing
        ctx.beginPath();
        ctx.arc(rightCometX, rightCometY, 4.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0; // Reset

        // Spawn trail particles along trajectories
        for (let i = 0; i < 3; i++) {
          trailParticles.current.push(createParticle(leftCometX, leftCometY, "trail"));
          trailParticles.current.push(createParticle(rightCometX, rightCometY, "trail"));
        }
      }

      // 4. Phase 4: Dot Birth (Gravitational Spiral compression)
      const dotTarget = { x: logoCenter.x, y: logoCenter.y + 43 };
      if (phase === "dot") {
        if (Math.random() > 0.05 && compressionParticles.current.length < 280) {
          compressionParticles.current.push(createParticle(dotTarget.x, dotTarget.y, "compress"));
        }

        // Draw a glowing gravitational field coordinate
        ctx.fillStyle = `rgba(182, 255, 0, ${phaseProgress * 0.15})`;
        ctx.beginPath();
        ctx.arc(dotTarget.x, dotTarget.y, 15 + (1 - phaseProgress) * 45, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Update Compressing particles
      compressionParticles.current.forEach((p, index) => {
        if (p.radius === undefined || p.angle === undefined || p.speed === undefined) return;
        
        // Gravitational inward pull
        p.radius -= 3.5 + (1 - p.radius / 450) * 4.5;
        p.angle += p.speed * 1.5;

        p.x = dotTarget.x + Math.cos(p.angle) * p.radius;
        p.y = dotTarget.y + Math.sin(p.angle) * p.radius;

        p.life -= p.decay;

        if (p.radius <= 6 || p.life <= 0) {
          compressionParticles.current.splice(index, 1);
          return;
        }

        ctx.fillStyle = `rgba(${p.color}, ${p.alpha * p.life})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      });

      // 6. Draw shockwave rings
      shockwaves.current.forEach((ring, idx) => {
        ring.radius += ring.speed;
        ring.alpha -= 0.02;

        if (ring.alpha <= 0) {
          shockwaves.current.splice(idx, 1);
          return;
        }

        ctx.strokeStyle = `rgba(0, 255, 136, ${ring.alpha})`;
        ctx.lineWidth = ring.width;
        ctx.beginPath();
        ctx.arc(dotTarget.x, dotTarget.y, ring.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(0, 229, 255, ${ring.alpha * 0.4})`;
        ctx.lineWidth = ring.width + 4;
        ctx.beginPath();
        ctx.arc(dotTarget.x, dotTarget.y, ring.radius + 12, 0, Math.PI * 2);
        ctx.stroke();
      });

      // 7. Update trail comets particles
      trailParticles.current.forEach((p, index) => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;

        if (p.life <= 0) {
          trailParticles.current.splice(index, 1);
          return;
        }

        ctx.fillStyle = `rgba(${p.color}, ${p.alpha * p.life})`;
        ctx.shadowColor = `rgba(${p.color}, 0.5)`;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      // 8. Update scatter explosion particles
      scatterParticles.current.forEach((p, index) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.98; // Friction deceleration
        p.vy *= 0.98;
        p.life -= p.decay;

        if (p.life <= 0) {
          scatterParticles.current.splice(index, 1);
          return;
        }

        ctx.fillStyle = `rgba(${p.color}, ${p.alpha * p.life})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      });

      // 9. Draw ambient sparkles
      if (Math.random() > 0.65 && ambientParticles.current.length < 120) {
        ambientParticles.current.push(createParticle(Math.random() * width, Math.random() * height, "ambient"));
      }

      ambientParticles.current.forEach((p, index) => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;

        if (p.life <= 0) {
          ambientParticles.current.splice(index, 1);
          return;
        }

        ctx.fillStyle = `rgba(${p.color}, ${p.alpha * p.life})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      });

      // 10. Draw Full-Screen Climax Ignition Flash
      if (flashOpacity.current > 0.01) {
        flashOpacity.current -= 0.045; // Smooth decay
        const flashGrad = ctx.createRadialGradient(
          logoCenter.x,
          logoCenter.y,
          50,
          logoCenter.x,
          logoCenter.y,
          width * 0.7
        );
        flashGrad.addColorStop(0, `rgba(255, 255, 255, ${flashOpacity.current * 0.95})`);
        flashGrad.addColorStop(0.3, `rgba(0, 255, 136, ${flashOpacity.current * 0.8})`);
        flashGrad.addColorStop(0.7, `rgba(16, 185, 129, ${flashOpacity.current * 0.2})`);
        flashGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        
        ctx.fillStyle = flashGrad;
        ctx.fillRect(0, 0, width, height);
      }

      requestRef.current = requestAnimationFrame(tick);
    };

    // Watch phase timing coordinates
    triggerPhaseTransitionEffects(phase);
    
    requestRef.current = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("resize", handleResize);
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [phase]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-40"
      style={{ mixBlendMode: "screen" }}
    />
  );
}
