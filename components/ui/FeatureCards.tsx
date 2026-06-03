"use client";

import React, { useRef, useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { Mic, BrainCircuit, Activity, Trophy, LucideIcon } from "lucide-react";

interface Feature {
  title: string;
  description: string;
  icon: LucideIcon;
  color: string;
  shadow: string;
}

const FEATURES: Feature[] = [
  {
    title: "Multi-Agent Panel",
    description: "Deploy technical, behavioral, and authenticity agents that simultaneously evaluate candidates in real-time.",
    icon: Mic,
    color: "from-green-400 to-emerald-500",
    shadow: "rgba(16, 185, 129, 0.15)",
  },
  {
    title: "Semantic Reasoning",
    description: "Move beyond keyword matching. Our AI understands deep architectural reasoning and logic structures.",
    icon: BrainCircuit,
    color: "from-emerald-400 to-teal-500",
    shadow: "rgba(20, 184, 166, 0.15)",
  },
  {
    title: "Live Telemetry",
    description: "Track candidate stress levels, focus drift, and cheating risks via browser-side edge analytics.",
    icon: Activity,
    color: "from-teal-400 to-cyan-500",
    shadow: "rgba(6, 182, 212, 0.15)",
  },
  {
    title: "Executive Reports",
    description: "Generate comprehensive, bias-free hiring recommendations with exact transcript replay and audit logs.",
    icon: Trophy,
    color: "from-emerald-500 to-green-600",
    shadow: "rgba(5, 150, 105, 0.15)",
  },
];

export default function FeatureCards() {
  const containerVariants: any = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: 0.1,
      },
    },
  };

  return (
    <motion.section
      id="features"
      variants={containerVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-100px" }}
      className="relative z-10 mx-auto mt-32 grid max-w-6xl gap-6 px-6 sm:grid-cols-2 lg:grid-cols-4"
    >
      {FEATURES.map((feat) => (
        <Card3D key={feat.title} feature={feat} />
      ))}
    </motion.section>
  );
}

function Card3D({ feature }: { feature: Feature }) {
  const ref = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);

  // Motion Values for cursor tracking
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  // Smooth springs for natural lag effect
  const rotateX = useSpring(useTransform(y, [-0.5, 0.5], [15, -15]), {
    stiffness: 150,
    damping: 15,
  });
  const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-15, 15]), {
    stiffness: 150,
    damping: 15,
  });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    const mouseX = e.clientX - rect.left - width / 2;
    const mouseY = e.clientY - rect.top - height / 2;

    x.set(mouseX / width);
    y.set(mouseY / height);
  };

  const handleMouseLeave = () => {
    setHovered(false);
    x.set(0);
    y.set(0);
  };

  const IconComponent = feature.icon;

  const cardVariants: any = {
    hidden: { y: 30, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] as const },
    },
  };

  return (
    <motion.div
      ref={ref}
      variants={cardVariants}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={handleMouseLeave}
      style={{
        rotateX: rotateX,
        rotateY: rotateY,
        transformStyle: "preserve-3d",
      }}
      className="relative h-[250px] w-full rounded-[30px] p-[1.5px] cursor-pointer"
    >
      {/* Dynamic Colored Border Glow (revealed on hover) */}
      <div
        className="absolute inset-0 rounded-[30px] opacity-0 transition-opacity duration-500 bg-gradient-to-br from-accent-green via-emerald-500 to-accent-emerald"
        style={{
          opacity: hovered ? 1 : 0,
          filter: hovered ? `drop-shadow(0 0 15px ${feature.shadow})` : "none",
        }}
      />

      {/* Glass Card Surface */}
      <div
        style={{ transform: "translateZ(30px)" }}
        className="glass-panel w-full h-full rounded-[28.5px] p-6 flex flex-col justify-between border-brand-fg/5 dark:border-white/5 overflow-hidden transition-all duration-300 bg-brand-bg/90"
      >
        {/* Subtle Background Radial Gradient following card color */}
        <div
          className={`absolute -top-12 -left-12 h-36 w-36 rounded-full bg-gradient-to-br ${feature.color} opacity-10 blur-2xl transition-all duration-500`}
          style={{ transform: hovered ? "scale(1.5)" : "scale(1)" }}
        />

        {/* Feature Icon Panel */}
        <div className="flex items-center justify-between">
          <div className={`p-3 rounded-2xl bg-gradient-to-br ${feature.color} text-white shadow-md shadow-black/5`}>
            <IconComponent size={20} />
          </div>
          <span className="text-[10px] uppercase tracking-widest font-black text-brand-fg/30">System v4</span>
        </div>

        {/* Card Header & Text content */}
        <div>
          <h3 
            style={{ transform: "translateZ(10px)" }}
            className="text-lg font-bold text-brand-fg tracking-tight transition duration-300"
          >
            {feature.title}
          </h3>

          <p 
            style={{ transform: "translateZ(5px)" }}
            className="mt-2.5 text-xs leading-relaxed text-brand-fg/60 font-semibold"
          >
            {feature.description}
          </p>
        </div>
      </div>
    </motion.div>
  );
}