"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { MessageSquare, Building2, ShieldCheck, ArrowRight, CheckCircle } from "lucide-react";
import Link from "next/link";
import Navbar from "@/components/ui/Navbar";
import { sendContactMessage } from "./actions";

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);

  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setSending(true);
    setError(null);
    try {
      const result = await sendContactMessage(formData);
      if (result.ok) setSubmitted(true);
      else setError(result.error);
    } catch {
      setError("Your message could not be sent. Please try again later.");
    } finally {
      setSending(false);
    }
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
              <span className="font-mono font-bold tracking-widest uppercase">Contact</span>
            </div>
            <h1 className="text-5xl md:text-6xl font-black mb-6 leading-tight">
              Talk to us about <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#00ff87] to-[#34d399]">AI interviews</span>.
            </h1>
            <p className="text-xl text-white/60 mb-10 leading-relaxed max-w-lg">
              Ask for a demo, ask what it costs, or send a question about your account or your data.
            </p>

            <div className="space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                  <Building2 className="text-[#00ff87]" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">Hiring teams</h3>
                  <p className="text-sm text-white/50">Tell us about the roles you hire for and how you interview today.</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                  <MessageSquare className="text-[#00ff87]" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">Candidates</h3>
                  <p className="text-sm text-white/50">For questions about an interview, contact the company that invited you first. They control the interview data.</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                  <ShieldCheck className="text-[#00ff87]" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">Privacy requests</h3>
                  <p className="text-sm text-white/50">If you cannot reach the hiring company, use this form and say which interview it is about.</p>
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
                <h3 className="text-2xl font-bold mb-2">Message sent</h3>
                <p className="text-white/60 mb-8">We will reply to the email address you gave.</p>
                <button 
                  onClick={() => setSubmitted(false)}
                  className="px-6 py-3 bg-white/10 border border-white/20 rounded-full text-sm font-bold hover:bg-white/20 transition-colors"
                >
                  Send another message
                </button>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6 relative z-10">
                <h3 className="text-2xl font-bold mb-6">Send a message</h3>
                
                <div className="space-y-2">
                  <label htmlFor="contact-name" className="text-xs font-mono uppercase tracking-wider text-white/50">Name</label>
                  <input id="contact-name" name="name" required maxLength={120} autoComplete="name" type="text" className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#00ff87]/50 focus:ring-1 focus:ring-[#00ff87]/50 transition-all" />
                </div>

                <div className="space-y-2">
                  <label htmlFor="contact-email" className="text-xs font-mono uppercase tracking-wider text-white/50">Email</label>
                  <input id="contact-email" name="email" required maxLength={320} autoComplete="email" type="email" className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#00ff87]/50 focus:ring-1 focus:ring-[#00ff87]/50 transition-all" placeholder="john@company.com" />
                </div>

                <div className="space-y-2">
                  <label htmlFor="contact-size" className="text-xs font-mono uppercase tracking-wider text-white/50">Company Size</label>
                  <select id="contact-size" name="companySize" className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#00ff87]/50 focus:ring-1 focus:ring-[#00ff87]/50 transition-all appearance-none">
                    <option value="">Not a company / prefer not to say</option>
                    <option>1-50 employees</option>
                    <option>51-200 employees</option>
                    <option>201-1000 employees</option>
                    <option>1000+ employees</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label htmlFor="contact-message" className="text-xs font-mono uppercase tracking-wider text-white/50">How can we help?</label>
                  <textarea id="contact-message" name="message" required maxLength={4000} rows={4} className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#00ff87]/50 focus:ring-1 focus:ring-[#00ff87]/50 transition-all resize-none" placeholder="Your question or request"></textarea>
                </div>

                <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

                {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

                <button type="submit" disabled={sending} className="w-full disabled:opacity-60 py-4 bg-[#00ff87] text-black font-bold rounded-xl hover:bg-[#34d399] transition-all flex items-center justify-center gap-2 group">
                  {sending ? "Sending..." : "Send message"}
                  <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                </button>
                <p className="text-xs text-white/40 text-center">
                  Your message is sent to us by email. See our <Link href="/privacy" className="underline hover:text-white">privacy page</Link> and <Link href="/terms" className="underline hover:text-white">terms</Link>.
                </p>
              </form>
            )}
          </motion.div>
        </div>
      </section>
    </main>
  );
}
