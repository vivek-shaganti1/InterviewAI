"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles, Mail } from "lucide-react";
import Navbar from "@/components/ui/Navbar";
import BackgroundEffects from "@/components/ui/BackgroundEffects";
import { joinWaitlistAction } from "@/app/actions/waitlist";

export default function WaitlistPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "success">("idle");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("loading");
    setError(null);
    try {
      const result = await joinWaitlistAction(email, "waitlist_page");
      if (result.success) {
        setStatus("success");
        return;
      }
    } catch {
      // Same message as a failed result below.
    }
    setError("We could not add you to the waitlist. Please try again later.");
    setStatus("idle");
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
              <span className="font-semibold tracking-wide uppercase">Early Access</span>
            </motion.div>
            <h1 className="text-4xl md:text-5xl font-black tracking-tight mb-4 text-brand-fg">
              Join the future of <span className="bg-gradient-to-r from-accent-green to-accent-emerald bg-clip-text text-transparent italic font-serif">Hiring</span>.
            </h1>
            <p className="text-brand-fg/60 font-medium leading-relaxed text-sm md:text-base">
              InterviewAI runs AI-led technical interviews for hiring teams. Leave your email and we will write to you about access.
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
                  We will email you about access.
                </p>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                
                {/* Email */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-brand-fg/50 ml-1">Work Email</label>
                  <div className="relative flex items-center">
                    <Mail size={16} className="absolute left-4 text-brand-fg/30" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-brand-fg/[0.03] dark:bg-white/[0.02] border border-brand-fg/10 dark:border-white/10 rounded-2xl py-3.5 pl-11 pr-4 text-sm font-medium text-brand-fg placeholder:text-brand-fg/30 focus:outline-none focus:border-accent-green/50 focus:bg-accent-green/[0.02] transition-all"
                      placeholder="jane@company.com"
                    />
                  </div>
                </div>

                {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={status === "loading"}
                  className="w-full mt-4 group relative flex items-center justify-center gap-2 rounded-2xl bg-brand-fg text-brand-bg px-6 py-4 text-sm font-bold shadow-[0_10px_20px_-10px_rgba(9,14,24,0.3)] hover:shadow-[0_0_25px_rgba(0,255,135,0.3)] transition-all duration-300 disabled:opacity-70 disabled:cursor-not-allowed overflow-hidden"
                >
                  <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-accent-green via-accent-emerald to-accent-green bg-[size:200%] opacity-0 group-hover:opacity-100 transition-opacity duration-500 animate-glow-border -z-10" />
                  
                  <span className="group-hover:text-white transition-colors">
                    {status === "loading" ? "Joining..." : "Join the waitlist"}
                  </span>
                  
                  {status === "idle" && (
                    <ArrowRight size={16} className="group-hover:text-white transition-colors" />
                  )}
                </button>

              </form>
            )}
          </motion.div>

        </motion.div>
      </div>
    </main>
  );
}
