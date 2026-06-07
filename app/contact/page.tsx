"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Mail, MessageSquare, Building2, Globe, ArrowRight, CheckCircle } from "lucide-react";
import Link from "next/link";
import Navbar from "@/components/ui/Navbar";

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <main className="min-h-screen bg-[#050505] text-white selection:bg-[#00ff87]/30 flex flex-col font-sans">
      <Navbar />

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 px-6 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#00ff87]/10 via-[#050505] to-[#050505] pointer-events-none" />
        
        <div className="max-w-6xl mx-auto relative z-10 grid lg:grid-cols-2 gap-16">
          
          {/* Left Column - Copy */}
          <motion.div 
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="flex flex-col justify-center"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00ff87]/20 bg-[#00ff87]/10 px-4 py-1.5 text-xs text-[#00ff87] mb-6 w-fit">
              <span className="font-mono font-bold tracking-widest uppercase">Enterprise Sales</span>
            </div>
            <h1 className="text-5xl md:text-6xl font-black mb-6 leading-tight">
              Scale your hiring with <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#00ff87] to-[#34d399]">autonomous AI</span>.
            </h1>
            <p className="text-xl text-white/60 mb-10 leading-relaxed max-w-lg">
              Book a live demo, request custom pricing, or speak to our enterprise architects about deploying InterviewAI on your infrastructure.
            </p>

            <div className="space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                  <Building2 className="text-[#00ff87]" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">Custom Deployments</h3>
                  <p className="text-sm text-white/50">VPC peering, SAML SSO, and custom agent fine-tuning.</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                  <MessageSquare className="text-[#00ff87]" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">Priority Support</h3>
                  <p className="text-sm text-white/50">Dedicated account manager and 24/7 technical support.</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                  <Globe className="text-[#00ff87]" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">Global Scale</h3>
                  <p className="text-sm text-white/50">Evaluate 100,000+ candidates simultaneously with zero latency.</p>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right Column - Form */}
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="bg-white/5 border border-white/10 p-8 rounded-3xl backdrop-blur-xl relative shadow-2xl"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent rounded-3xl pointer-events-none" />
            
            {submitted ? (
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="h-full flex flex-col items-center justify-center text-center py-20"
              >
                <CheckCircle className="text-[#00ff87] w-20 h-20 mb-6" />
                <h3 className="text-2xl font-bold mb-2">Request Received</h3>
                <p className="text-white/60 mb-8">Our enterprise team will contact you within 24 hours to schedule your demo.</p>
                <button 
                  onClick={() => setSubmitted(false)}
                  className="px-6 py-3 bg-white/10 border border-white/20 rounded-full text-sm font-bold hover:bg-white/20 transition-colors"
                >
                  Submit Another Request
                </button>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6 relative z-10">
                <h3 className="text-2xl font-bold mb-6">Contact Sales</h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-mono uppercase tracking-wider text-white/50">First Name</label>
                    <input required type="text" className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#00ff87]/50 focus:ring-1 focus:ring-[#00ff87]/50 transition-all" placeholder="John" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-mono uppercase tracking-wider text-white/50">Last Name</label>
                    <input required type="text" className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#00ff87]/50 focus:ring-1 focus:ring-[#00ff87]/50 transition-all" placeholder="Doe" />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-mono uppercase tracking-wider text-white/50">Work Email</label>
                  <input required type="email" className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#00ff87]/50 focus:ring-1 focus:ring-[#00ff87]/50 transition-all" placeholder="john@company.com" />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-mono uppercase tracking-wider text-white/50">Company Size</label>
                  <select className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#00ff87]/50 focus:ring-1 focus:ring-[#00ff87]/50 transition-all appearance-none">
                    <option>1-50 employees</option>
                    <option>51-200 employees</option>
                    <option>201-1000 employees</option>
                    <option>1000+ employees</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-mono uppercase tracking-wider text-white/50">How can we help?</label>
                  <textarea required rows={4} className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#00ff87]/50 focus:ring-1 focus:ring-[#00ff87]/50 transition-all resize-none" placeholder="Tell us about your hiring challenges..."></textarea>
                </div>

                <button type="submit" className="w-full py-4 bg-[#00ff87] text-black font-bold rounded-xl hover:bg-[#34d399] transition-all flex items-center justify-center gap-2 group">
                  Request Demo
                  <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                </button>
                <p className="text-xs text-white/40 text-center">
                  By submitting this form, you agree to our <Link href="/privacy" className="underline hover:text-white">Privacy Policy</Link>.
                </p>
              </form>
            )}
          </motion.div>
        </div>
      </section>
    </main>
  );
}
