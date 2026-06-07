"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Lock, KeyRound, CheckCircle2 } from "lucide-react";
import { useRouter } from "next/navigation";
import BackgroundEffects from "@/components/ui/BackgroundEffects";
import { createBrowserClient } from "@supabase/ssr";

export default function UpdatePasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: password,
      });

      if (updateError) throw updateError;
      setSuccess(true);
    } catch (err: any) {
      setError(err.message || "Failed to update password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen flex items-center justify-center bg-brand-bg text-brand-fg overflow-hidden px-6">
      <BackgroundEffects />
      
      {/* Decorative Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-accent-green/20 blur-[120px] rounded-full pointer-events-none -z-10" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="glass-panel w-full max-w-md p-8 md:p-10 rounded-[32px] border-brand-fg/5 dark:border-white/5 shadow-2xl relative z-10 backdrop-blur-3xl"
      >
        {!success ? (
          <div>
            <div className="flex flex-col items-center mb-8 text-center">
              <div className="w-14 h-14 bg-brand-fg/5 dark:bg-white/5 border border-brand-fg/10 dark:border-white/10 rounded-2xl flex items-center justify-center mb-6 shadow-inner">
                <KeyRound className="w-7 h-7 text-accent-green" />
              </div>
              <h2 className="text-2xl font-black tracking-tight text-brand-fg">Update Password</h2>
              <p className="text-sm text-brand-fg/60 font-medium mt-2">Enter your new secure password</p>
            </div>

            <form onSubmit={handleUpdatePassword} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-widest text-brand-fg/50 ml-1">New Password</label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-fg/40" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    minLength={6}
                    className="w-full bg-brand-fg/[0.02] dark:bg-white/[0.02] border border-brand-fg/10 dark:border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-sm font-medium text-brand-fg placeholder:text-brand-fg/30 focus:outline-none focus:border-accent-green/50 focus:bg-accent-green/5 transition-all duration-300"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-widest text-brand-fg/50 ml-1">Confirm Password</label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-fg/40" />
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    minLength={6}
                    className="w-full bg-brand-fg/[0.02] dark:bg-white/[0.02] border border-brand-fg/10 dark:border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-sm font-medium text-brand-fg placeholder:text-brand-fg/30 focus:outline-none focus:border-accent-green/50 focus:bg-accent-green/5 transition-all duration-300"
                  />
                </div>
              </div>

              {error && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-xs font-semibold text-red-400 bg-red-400/10 border border-red-400/20 rounded-lg p-3 text-center">
                  {error}
                </motion.div>
              )}

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                disabled={loading}
                type="submit"
                className="group relative w-full flex justify-center items-center gap-2 rounded-xl bg-brand-fg text-brand-bg py-4 text-sm font-semibold shadow-md overflow-hidden disabled:opacity-70 disabled:cursor-not-allowed transition-all duration-300"
              >
                <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-accent-green via-accent-emerald to-accent-green bg-[size:200%] opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                <span className="relative z-10 group-hover:text-white transition-colors">{loading ? "Updating..." : "Update Password"}</span>
                {!loading && <ArrowRight className="relative z-10 w-4 h-4 group-hover:text-white group-hover:translate-x-1 transition-all" />}
              </motion.button>
            </form>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center py-8">
            <div className="w-20 h-20 bg-accent-green/10 border border-accent-green/20 rounded-full flex items-center justify-center mb-6 shadow-[0_0_40px_rgba(34,197,94,0.2)]">
              <CheckCircle2 className="w-10 h-10 text-accent-green" />
            </div>
            <h2 className="text-2xl font-black tracking-tight text-brand-fg mb-3">Password Updated</h2>
            <p className="text-sm text-brand-fg/60 font-medium mb-8 max-w-[280px]">
              Your password has been successfully updated. You can now log in using your new credentials.
            </p>
            <button
              onClick={() => router.push("/login")}
              className="w-full bg-brand-fg text-brand-bg hover:opacity-90 py-4 rounded-xl text-sm font-bold transition-all"
            >
              Go to Sign In
            </button>
          </div>
        )}
      </motion.div>
    </main>
  );
}
