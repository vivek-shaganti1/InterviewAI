"use client";

import React from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Navbar from "@/components/ui/Navbar";
import Footer from "@/components/ui/Footer";
import BackgroundEffects from "@/components/ui/BackgroundEffects";

import AgentNetwork from "@/components/features-showcase/AgentNetwork";
import ExpandableModules from "@/components/features-showcase/ExpandableModules";
import LiveTelemetryDemo from "@/components/features-showcase/LiveTelemetryDemo";
import ReplayTimeline from "@/components/features-showcase/ReplayTimeline";
import PipelineJourney from "@/components/features-showcase/PipelineJourney";
import RecruiterDashboardMock from "@/components/features-showcase/RecruiterDashboardMock";
import ImpactMetrics from "@/components/features-showcase/ImpactMetrics";

const FadeInScroll = ({ children, delay = 0, className = "" }: { children: React.ReactNode, delay?: number, className?: string }) => (
  <motion.div
    initial={{ opacity: 0, y: 40 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: "-100px" }}
    transition={{ duration: 0.7, delay, ease: [0.21, 0.47, 0.32, 0.98] }}
    className={className}
  >
    {children}
  </motion.div>
);

export default function FeaturesPage() {
  return (
    <main className="relative min-h-screen bg-brand-bg text-brand-fg overflow-x-hidden flex flex-col pb-32">
      <BackgroundEffects />
      <Navbar />

      <div className="relative z-10 max-w-7xl mx-auto px-6 pt-32 w-full space-y-40">
        
        {/* HERO SECTION */}
        <section className="text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-accent-green/20 bg-accent-green/10 px-4 py-1.5 text-xs text-accent-green shadow-[0_0_15px_rgba(0,255,135,0.15)] mb-8">
              <span className="font-mono font-bold tracking-widest uppercase">AI-led technical interviews</span>
            </div>
            
            <h1 className="text-5xl md:text-7xl font-black tracking-tighter mb-6 leading-[1.1]">
              A <span className="bg-gradient-to-r from-accent-green via-emerald-300 to-teal-400 bg-clip-text text-transparent italic font-serif pr-2">Multi-Agent</span> Interview Panel.
            </h1>
            <p className="text-brand-fg/60 max-w-2xl mx-auto text-lg md:text-xl mb-16 leading-relaxed">
              Several AI agents ask, score and cross-check each answer. A person on your team reads the result and decides.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, delay: 0.2 }}
          >
            <AgentNetwork />
          </motion.div>
        </section>

        {/* IMPACT METRICS */}
        <section>
          <ImpactMetrics />
        </section>

        {/* PIPELINE JOURNEY */}
        <section>
          <FadeInScroll>
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-5xl font-black mb-4">From invitation to decision</h2>
              <p className="text-brand-fg/60 max-w-2xl mx-auto">The AI runs the interview and writes a recommendation. A person makes the hiring decision.</p>
            </div>
            <PipelineJourney />
          </FadeInScroll>
        </section>

        {/* EXPANDABLE MODULES */}
        <section>
          <FadeInScroll>
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-5xl font-black mb-4">What is inside</h2>
              <p className="text-brand-fg/60 max-w-2xl mx-auto">The main parts of the product and what each one does.</p>
            </div>
            <ExpandableModules />
          </FadeInScroll>
        </section>

        {/* SPLIT SECTION: TELEMETRY & REPLAY */}
        <section className="grid lg:grid-cols-2 gap-12 items-center">
          <FadeInScroll>
            <div className="mb-10 lg:mb-0 pr-0 lg:pr-10">
              <h2 className="text-3xl md:text-5xl font-black mb-6">Integrity signals</h2>
              <p className="text-brand-fg/60 text-lg leading-relaxed mb-8">
                Software in the candidate&apos;s browser estimates where they are looking and notes tab switches, fullscreen exits and paste attempts. Flags are signals to review, not proof of cheating.
              </p>
            </div>
          </FadeInScroll>
          <FadeInScroll delay={0.2}>
            <LiveTelemetryDemo />
          </FadeInScroll>
        </section>

        <section className="grid lg:grid-cols-2 gap-12 items-center">
          <FadeInScroll className="order-2 lg:order-1">
            <ReplayTimeline />
          </FadeInScroll>
          <FadeInScroll delay={0.2} className="order-1 lg:order-2">
            <div className="mb-10 lg:mb-0 pl-0 lg:pl-10">
              <h2 className="text-3xl md:text-5xl font-black mb-6">Interview replay</h2>
              <p className="text-brand-fg/60 text-lg leading-relaxed mb-8">
                Each score comes with the agents&apos; written comments. The replay timeline shows when events such as a tab switch happened during the interview.
              </p>
            </div>
          </FadeInScroll>
        </section>

        {/* RECRUITER OS PREVIEW */}
        <section>
          <FadeInScroll>
            <div className="text-center mb-16">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-4 py-1.5 text-xs text-blue-400 mb-6">
                <span className="font-mono font-bold tracking-widest uppercase">Recruiter dashboard</span>
              </div>
              <h2 className="text-3xl md:text-5xl font-black mb-4">One place for your team</h2>
              <p className="text-brand-fg/60 max-w-2xl mx-auto">Create rooms, invite candidates, compare results and record decisions.</p>
            </div>
            <RecruiterDashboardMock />
          </FadeInScroll>
        </section>

        {/* CTA */}
        <section className="relative text-center pt-32 pb-24 border-t dark:border-white/5 border-black/5 overflow-hidden">
          {/* Animated Glowing Particles Background */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom,_var(--tw-gradient-stops))] from-accent-green/20 via-brand-bg to-brand-bg dark:opacity-100 opacity-20 pointer-events-none -z-10" />
          <motion.div 
            animate={{ 
              opacity: [0.3, 0.6, 0.3],
              scale: [1, 1.1, 1],
            }}
            transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
            className="absolute bottom-0 left-1/2 -translate-x-1/2 w-3/4 h-64 bg-accent-green/30 blur-[120px] rounded-full pointer-events-none -z-10"
          />

          <FadeInScroll>
            <div className="inline-flex items-center gap-2 rounded-full border border-accent-green/20 bg-accent-green/10 px-4 py-1.5 text-xs text-accent-green mb-8">
              <span className="font-mono font-bold tracking-widest uppercase">Get started</span>
            </div>
            
            <h2 className="text-5xl md:text-7xl font-black mb-6 tracking-tight">
              Build the Future of <br className="hidden md:block" />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent-green to-accent-emerald">Hiring.</span>
            </h2>
            
            <p className="text-xl md:text-2xl text-brand-fg/60 max-w-3xl mx-auto mb-12 leading-relaxed">
              Try the demo with sample data, or ask us to show you around.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
              <Link href="/contact">
                <button className="px-10 py-5 bg-accent-green text-black font-bold rounded-full hover:bg-accent-emerald hover:scale-105 transition-all duration-300 shadow-[0_0_40px_-10px_rgba(0,255,135,0.6)] flex items-center gap-2">
                  Ask for a demo
                  <ArrowRight size={20} />
                </button>
              </Link>
              <Link href="/docs">
                <button className="px-10 py-5 bg-transparent border dark:border-white/20 border-black/20 dark:text-white text-black font-bold rounded-full dark:hover:bg-white/5 hover:bg-black/5 dark:hover:border-white/40 hover:border-black/40 transition-all duration-300">
                  Read Documentation
                </button>
              </Link>
            </div>
          </FadeInScroll>
        </section>

      </div>
      <Footer />
    </main>
  );
}
