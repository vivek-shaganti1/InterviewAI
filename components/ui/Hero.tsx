"use client";

import { motion } from "framer-motion";
import { ArrowRight, Sparkles, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { joinWaitlistAction, getWaitlistCountAction } from "@/app/actions/waitlist";

export default function Hero() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [waitlistCount, setWaitlistCount] = useState<number | null>(null);

  useEffect(() => {
    async function fetchCount() {
      const res = await getWaitlistCountAction();
      if (res.success && typeof res.count === "number") {
        setWaitlistCount(res.count);
      }
    }
    fetchCount();
  }, []);

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast.error("Please enter your email.");
      return;
    }
    setLoading(true);
    try {
      const res = await joinWaitlistAction(email, "landing_page");
      if (res.success) {
        toast.success(res.message || "Successfully joined waitlist!");
        setEmail("");
        if (typeof res.signupCount === "number") {
          setWaitlistCount(res.signupCount);
        }
      } else {
        toast.error(res.error || "Failed to join waitlist.");
      }
    } catch (err) {
      toast.error("An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  const containerVariants: any = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.2,
        delayChildren: 0.1,
      },
    },
  };

  const itemVariants: any = {
    hidden: { y: 25, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] as const },
    },
  };

  const badgeVariants: any = {
    hidden: { scale: 0.9, opacity: 0 },
    visible: {
      scale: 1,
      opacity: 1,
      transition: { duration: 0.6, ease: "easeOut" },
    },
  };

  return (
    <motion.section
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="relative z-[100] flex flex-col items-center px-6 pt-16 md:pt-24 text-center max-w-5xl mx-auto overflow-visible"
    >
      {/* Floating Animated Badge */}
      <motion.div
        variants={badgeVariants}
        className="mb-6 flex items-center gap-2 rounded-full border border-brand-fg/10 dark:border-white/10 bg-brand-fg/[0.04] dark:bg-white/[0.04] px-4 py-1.5 text-xs md:text-sm text-brand-fg/80 backdrop-blur-xl shadow-sm cursor-default hover:border-accent-green/30 transition-all duration-300 animate-float"
      >
        <Sparkles size={14} className="text-accent-green" />
        <span className="font-semibold tracking-wide">The Enterprise AI Hiring OS</span>
        <span className="flex h-1.5 w-1.5 rounded-full bg-accent-green animate-pulse" />
      </motion.div>

      {/* Infrastructure Monospace Tags (Premium Touch) */}
      <motion.div 
        variants={itemVariants} 
        className="text-[10px] font-mono tracking-widest text-brand-fg/40 uppercase mb-5 flex gap-3.5 items-center justify-center cursor-default select-none"
      >
        <span>/ VERCEL EDGE COMPATIBLE</span>
        <span className="h-1.5 w-1.5 rounded-full bg-accent-green/30" />
        <span>/ LPU INFERENCE READY</span>
      </motion.div>

      {/* Main Heading with Premium Typography (Pairing Bold Sans & Editorial Serif Italic) */}
      <motion.h1
        variants={itemVariants}
        className="max-w-5xl text-5xl font-black leading-[1.12] tracking-[-0.03em] text-brand-fg md:text-7xl lg:text-8xl"
      >
        Hire with
        <span className="block mt-3 font-extrabold tracking-tight">
          Unfair{" "}
          <span className="font-serif italic font-normal tracking-wide bg-gradient-to-r from-accent-green via-emerald-400 to-accent-emerald bg-clip-text text-transparent drop-shadow-[0_2px_15px_rgba(0,255,135,0.2)]">
            Intelligence
          </span>
        </span>
      </motion.h1>

      {/* Subheading / Subtitle */}
      <motion.p
        variants={itemVariants}
        className="mt-8 max-w-2xl text-base md:text-lg leading-relaxed text-brand-fg/60 font-medium"
      >
        Deploy a distributed Multi-Agent hiring panel that conducts adaptive technical interviews, catches cheating, and generates executive recruiter reports in real-time.
      </motion.p>

      {/* Action Buttons (Double-layered Premium CTAs) & Waitlist */}
      <motion.div variants={itemVariants} className="mt-10 flex flex-col items-center gap-6 w-full max-w-md">
        
        {/* Waitlist Capture Form */}
        <form onSubmit={handleWaitlistSubmit} className="flex flex-col w-full gap-2">
          <div className="flex w-full relative">
              <input 
                  type="email" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter work email for early access" 
                  disabled={loading}
                  className="w-full bg-brand-fg/[0.05] border border-brand-fg/10 rounded-full py-4 pl-6 pr-32 text-brand-fg placeholder-brand-fg/40 focus:outline-none focus:border-accent-green/50 transition disabled:opacity-55"
              />
              <button 
                  type="submit"
                  disabled={loading}
                  className="absolute right-2 top-2 bottom-2 bg-brand-fg text-brand-bg font-bold px-6 rounded-full hover:opacity-90 transition text-sm flex items-center justify-center min-w-[110px]"
              >
                  {loading ? <Loader2 size={16} className="animate-spin text-brand-bg" /> : "Join Waitlist"}
              </button>
          </div>
          {waitlistCount !== null && (
            <p className="text-xs text-brand-fg/50 font-medium mt-1">
              Join {waitlistCount} recruiters already on the waitlist
            </p>
          )}
        </form>

        <div className="flex items-center gap-4 w-full">
            <div className="h-[1px] bg-brand-fg/10 flex-1" />
            <span className="text-xs text-brand-fg/40 uppercase tracking-widest font-mono">or</span>
            <div className="h-[1px] bg-brand-fg/10 flex-1" />
        </div>

        <Link href="/demo" className="w-full">
          <motion.button
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.98 }}
            className="group relative flex w-full justify-center items-center gap-3 rounded-full bg-brand-fg text-brand-bg px-8 py-4 text-base font-semibold shadow-[0_15px_30px_-10px_rgba(9,14,24,0.3)] dark:shadow-[0_20px_40px_-15px_rgba(0,0,0,0.6)] cursor-pointer hover:shadow-[0_0_30px_rgba(0,255,135,0.35)] transition-all duration-300"
          >
            {/* Animated Glow Backdrop */}
            <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-accent-green via-accent-emerald to-accent-green bg-[size:200%] opacity-0 group-hover:opacity-100 transition-all duration-500 rounded-full animate-glow-border -z-10" />
            
            <span className="group-hover:text-white transition-colors duration-300">
              Launch Interactive Demo
            </span>
            <ArrowRight className="h-5 w-5 group-hover:translate-x-1 group-hover:text-white transition-all duration-300" />
          </motion.button>
        </Link>
        {/* Secondary CTA: Enterprise Waitlist/Demo */}
        <motion.button
          onClick={() => router.push("/enterprise/dashboard")}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.98 }}
          className="group flex items-center gap-2 rounded-full border border-brand-fg/10 dark:border-white/10 bg-brand-fg/[0.02] dark:bg-white/[0.02] px-8 py-4 text-base font-semibold text-brand-fg hover:border-brand-fg/20 hover:bg-brand-fg/5 transition-all duration-300"
        >
          Recruiter Dashboard
        </motion.button>
      </motion.div>

    </motion.section>
  );
}