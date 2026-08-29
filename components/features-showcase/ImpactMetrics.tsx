"use client";

import React, { useRef, useState, useEffect } from "react";
import { motion, useInView } from "framer-motion";

function AnimatedNumber({ value, suffix = "", duration = 2, decimals = 0 }: { value: number, suffix?: string, duration?: number, decimals?: number }) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (!isInView) return;

    // The frame handle was never retained, so nothing could cancel the chain.
    // Each re-run of this effect started an ADDITIONAL rAF loop, and every loop
    // called setCurrent on every frame — so the render load compounded instead
    // of being replaced.
    let frame = 0;
    let startTime: number | undefined;

    const animate = (timestamp: number) => {
      if (startTime === undefined) startTime = timestamp;
      const progress = timestamp - startTime;
      const percentage = Math.min(progress / (duration * 1000), 1);

      const easeOutQuart = 1 - Math.pow(1 - percentage, 4);
      setCurrent(value * easeOutQuart);

      if (percentage < 1) {
        frame = requestAnimationFrame(animate);
      } else {
        setCurrent(value);
      }
    };

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [isInView, value, duration]);

  return (
    <span ref={ref}>
      {current.toFixed(decimals)}{suffix}
    </span>
  );
}

export default function ImpactMetrics() {
  const metrics = [
    { label: "Evaluation Consistency", value: 98.2, suffix: "%", decimals: 1, color: "text-[#00ff87]" },
    { label: "Bias Reduction", value: 63, suffix: "%", decimals: 0, color: "text-emerald-400" },
    { label: "Consensus Time", value: 12, suffix: "ms", decimals: 0, color: "text-teal-400" },
    { label: "Concurrent Interviews", value: 10000, suffix: "+", decimals: 0, color: "text-blue-400" },
    { label: "Specialized AI Agents", value: 5, suffix: "", decimals: 0, color: "text-purple-400" }
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-8 py-12 border-y dark:border-white/5 border-black/5 relative bg-gradient-to-b from-transparent via-white/[0.02] to-transparent">
      {metrics.map((metric, i) => (
        <motion.div 
          key={i}
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{ delay: i * 0.1, duration: 0.5 }}
          className="text-center"
        >
          <div className={`text-4xl md:text-5xl font-black mb-2 font-mono ${metric.color}`}>
            <AnimatedNumber 
              value={metric.value} 
              suffix={metric.suffix} 
              decimals={metric.decimals}
              duration={2 + i * 0.2}
            />
          </div>
          <div className="text-xs uppercase tracking-widest text-brand-fg/50 font-bold max-w-[120px] mx-auto leading-relaxed">
            {metric.label}
          </div>
        </motion.div>
      ))}
    </div>
  );
}
