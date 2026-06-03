"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles, Building, Mail, User } from "lucide-react";
import Navbar from "@/components/ui/Navbar";
import BackgroundEffects from "@/components/ui/BackgroundEffects";

export default function WaitlistPage() {
  const [formData, setFormData] = useState({ name: "", email: "", company: "" });
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("loading");
    // Simulate API call to Supabase or waitlist service
    setTimeout(() => {
      setStatus("success");
    }, 1500);
  };

  return (
    <main className="relative min-h-screen bg-brand-bg text-brand-fg overflow-hidden flex flex-col">
      <BackgroundEffects />
      <Navbar />

      <div className="flex-1 flex items-center justify-center relative z-10 px-6 py-20">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-lg"
        >
          {/* Header */}
          <div className="text-center mb-10">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.5 }}
              className="mb-6 inline-flex items-center gap-2 rounded-full border border-accent-green/20 bg-accent-green/10 px-4 py-1.5 text-xs text-accent-green shadow-[0_0_15px_rgba(0,255,135,0.15)]"
            >
              <Sparkles size={14} />
              <span className="font-semibold tracking-wide uppercase">Early Access Beta</span>
            </motion.div>
            <h1 className="text-4xl md:text-5xl font-black tracking-tight mb-4 text-brand-fg">
              Join the future of <span className="bg-gradient-to-r from-accent-green to-accent-emerald bg-clip-text text-transparent italic font-serif">Hiring</span>.
            </h1>
            <p className="text-brand-fg/60 font-medium leading-relaxed text-sm md:text-base">
              Get exclusive access to the distributed Multi-Agent intelligence platform before our public launch. Spots are strictly limited to select enterprise partners.
            </p>
          </div>

          {/* Form Panel */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.6 }}
            className="glass-panel p-8 md:p-10 rounded-[32px] border border-brand-fg/5 dark:border-white/5 shadow-2xl relative overflow-hidden"
          >
            {/* Subtle Inner Glow */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-32 bg-accent-green/10 blur-[50px] pointer-events-none -z-10" />

            {status === "success" ? (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center justify-center text-center py-10"
              >
                <div className="w-16 h-16 rounded-full bg-accent-green/20 flex items-center justify-center mb-6 border border-accent-green/30">
                  <Sparkles className="text-accent-green w-8 h-8" />
                </div>
                <h3 className="text-2xl font-black mb-2 text-brand-fg">You're on the list!</h3>
                <p className="text-brand-fg/60 text-sm">
                  We'll review your application and reach out when an enterprise beta slot opens up.
                </p>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                
                {/* Name */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-brand-fg/50 ml-1">Full Name</label>
                  <div className="relative flex items-center">
                    <User size={16} className="absolute left-4 text-brand-fg/30" />
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full bg-brand-fg/[0.03] dark:bg-white/[0.02] border border-brand-fg/10 dark:border-white/10 rounded-2xl py-3.5 pl-11 pr-4 text-sm font-medium text-brand-fg placeholder:text-brand-fg/30 focus:outline-none focus:border-accent-green/50 focus:bg-accent-green/[0.02] transition-all"
                      placeholder="Jane Doe"
                    />
                  </div>
                </div>

                {/* Email */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-brand-fg/50 ml-1">Work Email</label>
                  <div className="relative flex items-center">
                    <Mail size={16} className="absolute left-4 text-brand-fg/30" />
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full bg-brand-fg/[0.03] dark:bg-white/[0.02] border border-brand-fg/10 dark:border-white/10 rounded-2xl py-3.5 pl-11 pr-4 text-sm font-medium text-brand-fg placeholder:text-brand-fg/30 focus:outline-none focus:border-accent-green/50 focus:bg-accent-green/[0.02] transition-all"
                      placeholder="jane@company.com"
                    />
                  </div>
                </div>

                {/* Company */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-brand-fg/50 ml-1">Company</label>
                  <div className="relative flex items-center">
                    <Building size={16} className="absolute left-4 text-brand-fg/30" />
                    <input
                      type="text"
                      required
                      value={formData.company}
                      onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                      className="w-full bg-brand-fg/[0.03] dark:bg-white/[0.02] border border-brand-fg/10 dark:border-white/10 rounded-2xl py-3.5 pl-11 pr-4 text-sm font-medium text-brand-fg placeholder:text-brand-fg/30 focus:outline-none focus:border-accent-green/50 focus:bg-accent-green/[0.02] transition-all"
                      placeholder="Acme Corp"
                    />
                  </div>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={status === "loading"}
                  className="w-full mt-4 group relative flex items-center justify-center gap-2 rounded-2xl bg-brand-fg text-brand-bg px-6 py-4 text-sm font-bold shadow-[0_10px_20px_-10px_rgba(9,14,24,0.3)] hover:shadow-[0_0_25px_rgba(0,255,135,0.3)] transition-all duration-300 disabled:opacity-70 disabled:cursor-not-allowed overflow-hidden"
                >
                  <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-accent-green via-accent-emerald to-accent-green bg-[size:200%] opacity-0 group-hover:opacity-100 transition-opacity duration-500 animate-glow-border -z-10" />
                  
                  <span className="group-hover:text-white transition-colors">
                    {status === "loading" ? "Securing Spot..." : "Request Access"}
                  </span>
                  
                  {!status && (
                    <ArrowRight size={16} className="group-hover:text-white transition-colors" />
                  )}
                </button>

              </form>
            )}
          </motion.div>
          
          <div className="mt-8 flex items-center justify-center gap-6 opacity-40 grayscale">
            <span className="text-[10px] font-black uppercase tracking-widest text-brand-fg">Trusted By Innovators</span>
          </div>

        </motion.div>
      </div>
    </main>
  );
}
