"use client";

import React from "react";
import { motion } from "framer-motion";
import { Check, X, ArrowRight, Zap } from "lucide-react";
import Navbar from "@/components/ui/Navbar";
import BackgroundEffects from "@/components/ui/BackgroundEffects";
import { useRouter } from "next/navigation";

export default function PricingPage() {
  const router = useRouter();

  const tiers = [
    {
      name: "Starter",
      desc: "For small teams hiring technical talent",
      price: "$299",
      period: "/month",
      features: [
        { name: "Up to 50 interviews/month", inc: true },
        { name: "Standard AI Evaluator", inc: true },
        { name: "Code Execution Sandbox", inc: true },
        { name: "Basic Replay Logs", inc: true },
        { name: "Multi-Agent Panel", inc: false },
        { name: "Behavioral & Fraud Telemetry", inc: false },
      ],
      cta: "Get Started",
      highlight: false
    },
    {
      name: "Enterprise",
      desc: "For hyper-growth startups & enterprises",
      price: "$999",
      period: "/month",
      features: [
        { name: "Unlimited interviews", inc: true },
        { name: "5-Agent Intelligence Panel", inc: true },
        { name: "Live Behavioral & Integrity Telemetry", inc: true },
        { name: "Executive PDF Reports", inc: true },
        { name: "Full Replay Video + Audit Trail", inc: true },
        { name: "Custom Job Description Fine-Tuning", inc: true },
      ],
      cta: "Request Beta Access",
      highlight: true
    }
  ];

  return (
    <main className="relative min-h-screen bg-brand-bg text-brand-fg overflow-hidden flex flex-col pb-20">
      <BackgroundEffects />
      <Navbar />

      <div className="relative z-10 max-w-5xl mx-auto px-6 pt-24 text-center w-full">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <h1 className="text-4xl md:text-6xl font-black tracking-tight mb-4">
            Predictable Pricing for <span className="bg-gradient-to-r from-accent-green to-emerald-400 bg-clip-text text-transparent italic font-serif">Unpredictable</span> Hiring.
          </h1>
          <p className="text-brand-fg/60 max-w-2xl mx-auto text-lg mb-16">
            Scale your engineering teams with AI infrastructure that actually tests, verifies, and audits candidate intelligence.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          {tiers.map((tier, i) => (
            <motion.div
              key={tier.name}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.1, duration: 0.6 }}
              className={`glass-panel p-8 rounded-[32px] border flex flex-col text-left relative overflow-hidden transition-all duration-300 hover:shadow-2xl hover:-translate-y-1 ${
                tier.highlight 
                  ? "border-accent-green/30 bg-accent-green/[0.02]" 
                  : "border-brand-fg/5 bg-brand-bg/60"
              }`}
            >
              {tier.highlight && (
                <div className="absolute top-0 right-0 p-4">
                  <div className="bg-accent-green/20 text-accent-green text-[10px] uppercase tracking-widest font-bold px-3 py-1 rounded-full border border-accent-green/30 flex items-center gap-1">
                    <Zap size={12} fill="currentColor" /> Most Popular
                  </div>
                </div>
              )}
              
              <h3 className="text-2xl font-black">{tier.name}</h3>
              <p className="text-sm text-brand-fg/60 mt-2 mb-6">{tier.desc}</p>
              
              <div className="mb-8">
                <span className="text-5xl font-black">{tier.price}</span>
                <span className="text-brand-fg/50 font-medium ml-1">{tier.period}</span>
              </div>
              
              <ul className="space-y-4 mb-10 flex-1">
                {tier.features.map((f, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm font-medium">
                    {f.inc ? (
                      <div className="w-5 h-5 rounded-full bg-accent-green/20 flex items-center justify-center shrink-0 mt-0.5">
                        <Check size={12} className="text-accent-green" />
                      </div>
                    ) : (
                      <div className="w-5 h-5 rounded-full bg-brand-fg/5 flex items-center justify-center shrink-0 mt-0.5">
                        <X size={12} className="text-brand-fg/30" />
                      </div>
                    )}
                    <span className={f.inc ? "text-brand-fg/90" : "text-brand-fg/40 line-through"}>{f.name}</span>
                  </li>
                ))}
              </ul>
              
              <button
                onClick={() => router.push(tier.highlight ? "/waitlist" : "/onboarding")}
                className={`w-full rounded-2xl py-4 flex items-center justify-center gap-2 text-sm font-bold transition-all ${
                  tier.highlight 
                    ? "bg-brand-fg text-brand-bg hover:shadow-[0_0_20px_rgba(0,255,135,0.3)]" 
                    : "bg-brand-fg/5 text-brand-fg border border-brand-fg/10 hover:bg-brand-fg/10"
                }`}
              >
                {tier.cta} <ArrowRight size={16} />
              </button>
            </motion.div>
          ))}
        </div>
      </div>
    </main>
  );
}
