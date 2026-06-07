"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Sparkles,
  Mic,
  BrainCircuit,
  TrendingUp,
  User,
  MessageSquareCode,
  Check,
  ChevronRight
} from "lucide-react";
import Navbar from "@/components/ui/Navbar";
import Hero from "@/components/ui/Hero";
import BackgroundEffects from "@/components/ui/BackgroundEffects";
import FeatureCards from "@/components/ui/FeatureCards";
import Footer from "@/components/ui/Footer";
import BladeLogoBackground from "@/components/ui/BladeLogoBackground";

export default function Home() {
  const [activeChartBar, setActiveChartBar] = useState<number | null>(null);

  // Mock weekly score data
  const WEEKLY_DATA = [
    { day: "Mon", score: 65, height: "40%" },
    { day: "Tue", score: 75, height: "60%" },
    { day: "Wed", score: 92, height: "80%" },
    { day: "Thu", score: 80, height: "55%" },
    { day: "Fri", score: 95, height: "90%" },
  ];

  return (
    <main className="relative min-h-screen bg-[#000000] text-brand-fg overflow-x-hidden">
      {/* Luxury Radial Dark Background */}
      <div 
        className="fixed inset-0 pointer-events-none z-0 dark:block hidden"
        style={{
          background: "radial-gradient(circle at center, #07120c 0%, #030705 40%, #000000 100%)"
        }}
      />
      
      {/* Luxury Vignette */}
      <div 
        className="fixed inset-0 pointer-events-none z-50"
        style={{
          boxShadow: "inset 0 0 300px rgba(0,0,0,0.8)"
        }}
      />

      {/* Premium Background Effects */}
      <BackgroundEffects />
      
      {/* Giant Parallax Blade Logo */}
      <BladeLogoBackground />

      {/* Glass Capsule Floating Navbar */}
      <Navbar />

      {/* Premium Hero Section */}
      <Hero />

      {/* Cosmic Glass Dashboard Showcase */}
      <section className="relative z-10 mx-auto mt-20 max-w-5xl px-6 pb-24">

        {/* Massive Warm Mint/Emerald Glow core directly behind the dashboard panel */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[350px] w-[500px] md:h-[450px] md:w-[650px] rounded-full bg-gradient-to-r from-accent-green via-accent-emerald to-teal-600 blur-[80px] md:blur-[115px] opacity-[0.06] dark:opacity-[0.07] animate-glow-breath -z-10" />

        {/* Dashboard Main Wrapper */}
        <motion.div
          initial={{ y: 50, opacity: 0 }}
          whileInView={{ y: 0, opacity: 1 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
          className="glass-panel w-full rounded-[40px] p-6 md:p-10 border-brand-fg/5 dark:border-white/5 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.15)] dark:shadow-[0_40px_100px_-30px_rgba(0,0,0,0.7)] backdrop-blur-3xl overflow-hidden"
        >
          {/* Dashboard Header Bar */}
          <div className="flex items-center justify-between pb-8 mb-8 border-b border-brand-fg/5 dark:border-white/5">
            <div className="flex items-center gap-3">
              <div className="flex h-3 w-3 rounded-full bg-red-400" />
              <div className="flex h-3 w-3 rounded-full bg-yellow-400" />
              <div className="flex h-3 w-3 rounded-full bg-green-400" />
              <span className="text-xs font-black text-brand-fg/40 ml-2 tracking-widest uppercase">AI_Analysis_Preview.log</span>
            </div>

            <div className="flex items-center gap-2 rounded-full bg-brand-fg/5 dark:bg-white/5 border border-brand-fg/5 dark:border-white/5 px-4 py-1.5 text-[10px] font-black tracking-widest text-accent-green uppercase">
              ✦ Session #422
            </div>
          </div>

          <div className="grid gap-8 md:grid-cols-3">

            {/* Column 1: Interview Score Radial Wheel */}
            <motion.div
              whileHover={{ y: -4 }}
              className="glass-panel bg-brand-bg/40 rounded-3xl p-6 border-brand-fg/5 dark:border-white/5 flex flex-col items-center justify-between h-[340px] shadow-sm hover:shadow-md transition-all duration-300"
            >
              <div className="w-full flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-fg/50">Interview Score</span>
                <span className="text-[10px] font-black text-green-500 bg-green-500/10 px-2 py-0.5 rounded-full">Passed</span>
              </div>

              {/* Radial Circle Indicator */}
              <div className="relative flex items-center justify-center my-4">
                <svg className="w-40 h-40 transform -rotate-90">
                  {/* Background Track Circle */}
                  <circle
                    cx="80"
                    cy="80"
                    r="64"
                    className="stroke-brand-fg/15 dark:stroke-white/15"
                    strokeWidth="10"
                    fill="transparent"
                  />
                  {/* Glowing Accent Path Circle */}
                  <motion.circle
                    cx="80"
                    cy="80"
                    r="64"
                    className="stroke-accent-green"
                    strokeWidth="10"
                    fill="transparent"
                    strokeDasharray="402"
                    initial={{ strokeDashoffset: 402 }}
                    whileInView={{ strokeDashoffset: 402 - (402 * 92) / 100 }}
                    viewport={{ once: true }}
                    transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1] as const, delay: 0.3 }}
                    strokeLinecap="round"
                  />
                </svg>

                {/* Glow Backdrop Circle */}
                <div className="absolute inset-0 m-auto w-32 h-32 rounded-full bg-accent-green/10 blur-xl -z-10" />

                {/* Score Number Text */}
                <div className="absolute flex flex-col items-center justify-center">
                  <span className="text-4xl font-black tracking-tight text-brand-fg">92%</span>
                  <span className="text-[10px] font-bold text-brand-fg/40 uppercase tracking-widest mt-0.5">Overall</span>
                </div>
              </div>

              {/* Score Subtitle Analytics */}
              <div className="w-full space-y-1.5">
                <div className="flex justify-between text-xs font-medium">
                  <span className="text-brand-fg/60">Technical Skill</span>
                  <span className="text-brand-fg font-bold">94%</span>
                </div>
                <div className="flex justify-between text-xs font-medium">
                  <span className="text-brand-fg/60">Communication</span>
                  <span className="text-brand-fg font-bold">90%</span>
                </div>
              </div>
            </motion.div>


            {/* Column 2: AI Dialog Feedback Stream */}
            <motion.div
              whileHover={{ y: -4 }}
              className="glass-panel bg-brand-bg/40 rounded-3xl p-6 border-brand-fg/5 dark:border-white/5 flex flex-col justify-between h-[340px] shadow-sm hover:shadow-md transition-all duration-300"
            >
              <div className="w-full flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-fg/50">AI Evaluation</span>
                <BrainCircuit size={14} className="text-accent-emerald" />
              </div>

              {/* Conversation Log Stream */}
              <div className="flex-1 my-5 space-y-3.5 overflow-y-auto pr-1">
                {/* Message 1 */}
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.4 }}
                  className="rounded-2xl bg-brand-fg/[0.03] dark:bg-white/[0.02] border border-brand-fg/5 dark:border-white/5 p-3 flex gap-2.5 items-start"
                >
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-green text-white">
                    <Check size={10} />
                  </div>
                  <div className="text-xs font-medium leading-relaxed text-brand-fg/80">
                    <span className="font-bold text-accent-green block mb-0.5">Strong Technical Logic</span>
                    Excellent description of spatial complexities and database design models.
                  </div>
                </motion.div>

                {/* Message 2 */}
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.6 }}
                  className="rounded-2xl bg-brand-fg/[0.03] dark:bg-white/[0.02] border border-brand-fg/5 dark:border-white/5 p-3 flex gap-2.5 items-start"
                >
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-emerald text-white">
                    <Sparkles size={10} />
                  </div>
                  <div className="text-xs font-medium leading-relaxed text-brand-fg/80">
                    <span className="font-bold text-accent-emerald block mb-0.5">Delivery Pace</span>
                    Increase presentation clarity by maintaining confidence while speaking.
                  </div>
                </motion.div>
              </div>

              {/* Status Tags */}
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md border border-green-500/20 bg-green-500/5 text-green-500">Clarity: High</span>
                <span className="text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md border border-green-500/20 bg-green-500/5 text-accent-green">Logic: Perfect</span>
              </div>
            </motion.div>


            {/* Column 3: Performance Insights Progress Bars */}
            <motion.div
              whileHover={{ y: -4 }}
              className="glass-panel bg-brand-bg/40 rounded-3xl p-6 border-brand-fg/5 dark:border-white/5 flex flex-col justify-between h-[340px] shadow-sm hover:shadow-md transition-all duration-300"
            >
              <div className="w-full flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-fg/50">Weekly Analysis</span>
                <TrendingUp size={14} className="text-accent-green" />
              </div>

              {/* Dynamic Interactive Column Bars */}
              <div className="relative flex-1 flex items-end justify-between px-2 h-[150px] my-6">

                {/* Horizontal grid guide lines */}
                <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-20 border-b border-brand-fg/10">
                  <div className="w-full border-t border-dashed border-brand-fg/10" />
                  <div className="w-full border-t border-dashed border-brand-fg/10" />
                  <div className="w-full border-t border-dashed border-brand-fg/10" />
                </div>

                {WEEKLY_DATA.map((item, idx) => (
                  <div
                    key={item.day}
                    className="relative flex flex-col items-center w-8 group cursor-default"
                    onMouseEnter={() => setActiveChartBar(idx)}
                    onMouseLeave={() => setActiveChartBar(null)}
                  >
                    {/* Tooltip on Active Hover */}
                    <div
                      className={`absolute -top-9 bg-brand-fg text-brand-bg text-[10px] font-black py-1 px-2 rounded-md shadow-md transition-all duration-300 ${activeChartBar === idx ? "opacity-100 scale-100 -translate-y-1" : "opacity-0 scale-90 translate-y-0"
                        }`}
                    >
                      {item.score}%
                    </div>

                    {/* Animated vertical gradient column bar */}
                    <div className="relative w-full h-[150px] flex items-end rounded-t-2xl overflow-hidden bg-brand-fg/5 dark:bg-white/5">
                      <motion.div
                        initial={{ height: 0 }}
                        whileInView={{ height: item.height }}
                        viewport={{ once: true }}
                        transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] as const, delay: 0.2 + idx * 0.1 }}
                        className={`w-full rounded-t-2xl bg-gradient-to-t ${idx === 2 ? "from-accent-green to-accent-emerald" : "from-brand-fg/10 to-brand-fg/20 dark:from-white/10 dark:to-white/20"
                          } transition-all duration-300 ${activeChartBar === idx ? "brightness-125" : ""}`}
                        style={{
                          boxShadow: idx === 2 ? "0 0 15px rgba(0, 255, 135, 0.2)" : "none",
                        }}
                      />
                    </div>

                    {/* Day label */}
                    <span className="text-[10px] font-black uppercase tracking-wider text-brand-fg/40 mt-3">{item.day}</span>
                  </div>
                ))}
              </div>

              {/* Weekly Insight Summary */}
              <div className="w-full rounded-2xl bg-brand-fg/[0.02] dark:bg-white/[0.02] border border-brand-fg/5 dark:border-white/5 p-3.5 flex items-center justify-between text-xs font-semibold">
                <span className="text-brand-fg/60">Weekly Growth</span>
                <span className="text-green-500 font-bold flex items-center gap-0.5">
                  +12.4% <ChevronRight size={12} />
                </span>
              </div>
            </motion.div>

          </div>

        </motion.div>

      </section>

      {/* Interactive 3D Feature Cards */}
      <div className="pb-20">
        <FeatureCards />
      </div>

      {/* Premium Footer with Company Details */}
      <Footer />
    </main>
  );
}