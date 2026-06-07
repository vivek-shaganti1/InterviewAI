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
      className="relative z-[100] flex flex-col items-center px-6 -mt-20 pt-16 md:pt-24 text-center max-w-5xl mx-auto overflow-visible"
    >
      {/* Floating Animated Badge */}
      <motion.div
        variants={badgeVariants}
        className="mb-6 flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-1.5 text-xs md:text-sm text-[rgba(255,255,255,0.85)] backdrop-blur-xl shadow-sm cursor-default hover:border-white/20 transition-all duration-300 animate-float"
      >
        <Sparkles size={14} className="text-[rgba(255,255,255,0.65)]" />
        <span className="font-semibold tracking-wide">The Enterprise AI Hiring OS</span>
        <span className="flex h-1.5 w-1.5 rounded-full bg-white/40 animate-pulse" />
      </motion.div>

      {/* Infrastructure Monospace Tags (Premium Touch) */}
      <motion.div 
        variants={itemVariants} 
        className="text-[10px] font-mono tracking-widest text-[rgba(255,255,255,0.45)] uppercase mb-5 flex gap-3.5 items-center justify-center cursor-default select-none"
      >
        <span>/ VERCEL EDGE COMPATIBLE</span>
        <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
        <span>/ LPU INFERENCE READY</span>
      </motion.div>

      {/* Main Heading with Premium Typography */}
      <motion.h1
        variants={itemVariants}
        className="max-w-5xl text-5xl font-black leading-[1.12] tracking-[-0.03em] text-[#FFFFFF] md:text-7xl lg:text-8xl drop-shadow-sm"
      >
        Hire with
        <span className="block mt-3 font-extrabold tracking-tight">
          Unfair{" "}
          <span className="font-serif italic font-normal tracking-wide text-[#FFFFFF] drop-shadow-md">
            Intelligence
          </span>
        </span>
      </motion.h1>

      {/* Subheading / Subtitle */}
      <motion.p
        variants={itemVariants}
        className="mt-8 max-w-2xl text-base md:text-lg leading-relaxed text-[rgba(255,255,255,0.65)] font-medium"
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
                  className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-full py-4 pl-6 pr-32 text-white placeholder-[rgba(255,255,255,0.45)] focus:outline-none focus:border-[rgba(255,255,255,0.3)] backdrop-blur-md shadow-inner transition disabled:opacity-55"
              />
              <button 
                  type="submit"
                  disabled={loading}
                  className="absolute right-2 top-2 bottom-2 bg-white text-black font-semibold px-6 rounded-full shadow-[0_2px_10px_rgba(255,255,255,0.1)] hover:bg-[#f0f0f0] transition-colors flex items-center justify-center min-w-[110px]"
              >
                  {loading ? <Loader2 size={16} className="animate-spin text-black" /> : "Join Waitlist"}
              </button>
          </div>
          {waitlistCount !== null && (
            <p className="text-xs text-[rgba(255,255,255,0.45)] font-medium mt-1">
              Join {waitlistCount} recruiters already on the waitlist
            </p>
          )}
        </form>

        <div className="flex items-center gap-4 w-full">
            <div className="h-[1px] bg-[rgba(255,255,255,0.1)] flex-1" />
            <span className="text-xs text-[rgba(255,255,255,0.45)] uppercase tracking-widest font-mono">or</span>
            <div className="h-[1px] bg-[rgba(255,255,255,0.1)] flex-1" />
        </div>

        <Link href="/demo" className="w-full">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="group relative flex w-full justify-center items-center gap-3 rounded-full bg-white text-black px-8 py-4 text-base font-semibold shadow-[0_4px_20px_rgba(255,255,255,0.15)] hover:shadow-[0_6px_25px_rgba(255,255,255,0.2)] transition-all duration-300"
          >
            Launch Interactive Demo
            <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-all duration-300" />
          </motion.button>
        </Link>
        {/* Secondary CTA: Enterprise Waitlist/Demo */}
        <motion.button
          onClick={() => router.push("/enterprise/dashboard")}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="group flex items-center gap-2 rounded-full border border-[rgba(255,255,255,0.08)] bg-[rgba(255,255,255,0.03)] backdrop-blur-md px-8 py-4 text-base font-semibold text-[rgba(255,255,255,0.85)] hover:bg-[rgba(255,255,255,0.06)] hover:border-[rgba(255,255,255,0.15)] transition-all duration-300"
        >
          Recruiter Dashboard
        </motion.button>
      </motion.div>

    </motion.section>
  );
}