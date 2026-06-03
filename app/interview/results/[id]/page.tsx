"use client";
import { motion } from "framer-motion";
import { CheckCircle, ArrowRight } from "lucide-react";
import Link from "next/link";

export default function CandidateResults() {
  return (
    <div className="min-h-screen bg-brand-bg flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-lg glass-panel p-8 rounded-3xl text-center"
      >
        <div className="w-20 h-20 bg-accent-green/20 rounded-full flex items-center justify-center mx-auto mb-6 border border-accent-green/30 shadow-[0_0_20px_rgba(0,255,135,0.3)]">
          <CheckCircle size={40} className="text-accent-green" />
        </div>
        
        <h1 className="text-3xl font-bold text-brand-fg mb-4">Interview Complete</h1>
        <p className="text-brand-fg/70 mb-8 leading-relaxed">
          Thank you for completing the AI evaluation. Your results and telemetry data have been securely transmitted to the recruiting team.
        </p>
        
        <div className="p-4 bg-white/5 border border-white/10 rounded-2xl mb-8 text-left space-y-3">
          <h3 className="font-semibold text-brand-fg">What happens next?</h3>
          <ul className="text-sm text-brand-fg/60 space-y-2 list-disc pl-4">
            <li>The AI agents will reach a final consensus.</li>
            <li>An executive report will be generated.</li>
            <li>The recruiter will review your profile.</li>
          </ul>
        </div>

        <Link 
          href="/"
          className="inline-flex items-center justify-center gap-2 w-full bg-white/10 hover:bg-white/20 text-brand-fg font-medium py-3.5 rounded-xl transition-colors border border-white/10"
        >
          Return to Dashboard <ArrowRight size={18} />
        </Link>
      </motion.div>
    </div>
  );
}
