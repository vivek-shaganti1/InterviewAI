"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Lock, Mail, BrainCircuit, User, Building, CheckCircle2 } from "lucide-react";
import { useRouter } from "next/navigation";
import BackgroundEffects from "@/components/ui/BackgroundEffects";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { createClient } from '@/utils/supabase/client';
import { safeNextPath, shouldSetManagerRoleHint, isCandidateJoinPath, isTeamInvitePath, withNext } from '@/lib/enterprise/safe-next';

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<'candidate' | 'manager'>('candidate');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [nextUrl, setNextUrl] = useState<string | null>(null);
  const router = useRouter();

  const [legacyInvite, setLegacyInvite] = useState(false);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // Only same-origin relative paths are honoured (open-redirect guard).
    const queryNext = safeNextPath(params.get("next"), null);
    if (queryNext) setNextUrl(queryNext);
    // Team invites pre-fill the invited address; the account must use it.
    const queryEmail = params.get("email");
    if (queryEmail) setEmail(queryEmail.slice(0, 320));
    if (isCandidateJoinPath(queryNext)) setRole('candidate');
    if (isTeamInvitePath(queryNext)) setRole('manager');
    // Links from the old invite email (/signup?org=...&email=...) carry no
    // token and cannot be accepted; point the user at a fresh invite.
    if (params.get("org") && !queryNext) {
      setLegacyInvite(true);
      setRole('manager');
    }
  }, []);

  const lockedRole = isCandidateJoinPath(nextUrl) || isTeamInvitePath(nextUrl);

  const supabase = createClient();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : (process.env.NEXT_PUBLIC_APP_URL || '');
      const signupCallbackUrl = nextUrl
        ? `${origin}/auth/callback?next=${encodeURIComponent(nextUrl)}`
        : `${origin}/auth/callback`;
      const { data, error: signupError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role: role
          },
          emailRedirectTo: signupCallbackUrl,
        }
      });
      if (signupError) throw signupError;
      
      setSuccess(true);
    } catch (err: any) {
      setError(err.message || "Failed to create account. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleOAuthSignup = async (provider: 'google' | 'github') => {
    setLoading(true);
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : (process.env.NEXT_PUBLIC_APP_URL || '');
      const oauthCallbackUrl = nextUrl
        ? `${origin}/auth/callback?next=${encodeURIComponent(nextUrl)}`
        : `${origin}/auth/callback`;
      // `queryParams` are forwarded to the OAuth provider, not to Supabase, so
      // the selected role never reached `user_metadata` — every Google sign-up
      // landed as a candidate and could never reach a recruiter dashboard.
      // There is no way to set user_metadata through an OAuth redirect, so hand
      // the intended role to our own callback via a short-lived, same-site
      // cookie. The callback applies it on INSERT only, so it cannot be used to
      // re-promote an existing account.
      // Never a role hint for room links or team invites: the callback
      // ignores it there anyway, and the invite assigns the role.
      if (shouldSetManagerRoleHint(nextUrl)) {
        document.cookie = [
          `iv_pending_role=${encodeURIComponent(role)}`,
          "path=/",
          "max-age=600",
          "samesite=lax",
          window.location.protocol === "https:" ? "secure" : "",
        ].filter(Boolean).join("; ");
      } else {
        document.cookie = "iv_pending_role=; path=/; max-age=0";
      }

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: oauthCallbackUrl,
        }
      });
      if (oauthError) throw oauthError;
    } catch (err: any) {
      setError(err.message || `Failed to authenticate with ${provider}.`);
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen flex items-center justify-center bg-brand-bg text-brand-fg overflow-hidden px-6 py-12">
      <BackgroundEffects />
      
      {/* Decorative Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-accent-green/20 blur-[120px] rounded-full pointer-events-none -z-10" />

      <Link href="/" className="absolute top-8 left-8 flex items-center gap-2 group z-20 transition-transform hover:scale-105">
        <Logo variant="lockup" size={28} />
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="glass-panel w-full max-w-md p-8 md:p-10 rounded-[32px] border-brand-fg/5 dark:border-white/5 shadow-2xl relative z-10 backdrop-blur-3xl"
      >
        <AnimatePresence mode="wait">
          {!success ? (
            <motion.div key="signup-form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="flex flex-col items-center mb-8 text-center">
                <div className="w-14 h-14 bg-brand-fg/5 dark:bg-white/5 border border-brand-fg/10 dark:border-white/10 rounded-2xl flex items-center justify-center mb-6 shadow-inner">
                  <BrainCircuit className="w-7 h-7 text-accent-green" />
                </div>
                <h2 className="text-2xl font-black tracking-tight text-brand-fg">Join the Network</h2>
                <p className="text-sm text-brand-fg/60 font-medium mt-2">Create your account to start interviewing</p>
              </div>

              {legacyInvite && (
                <div className="text-xs font-semibold text-orange-400 bg-orange-400/10 border border-orange-400/20 rounded-lg p-3 text-center mb-6">
                  This invitation link format is no longer supported. Ask your administrator to resend the invite, then use the link in the new email.
                </div>
              )}
              {isTeamInvitePath(nextUrl) && (
                <div className="text-xs font-semibold text-accent-green bg-accent-green/10 border border-accent-green/20 rounded-lg p-3 text-center mb-6">
                  Create your account with the invited email address. You will return to the invitation to accept it.
                </div>
              )}

              {/* Role Selector */}
              {!lockedRole && (
              <div className="flex bg-brand-fg/[0.02] dark:bg-white/[0.02] border border-brand-fg/10 dark:border-white/10 rounded-xl p-1 mb-6">
                <button
                  type="button"
                  onClick={() => setRole('candidate')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all duration-300 ${
                    role === 'candidate' 
                      ? 'bg-brand-fg text-brand-bg shadow-md' 
                      : 'text-brand-fg/50 hover:text-brand-fg'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  Candidate
                </button>
                <button
                  type="button"
                  onClick={() => setRole('manager')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all duration-300 ${
                    role === 'manager' 
                      ? 'bg-brand-fg text-brand-bg shadow-md' 
                      : 'text-brand-fg/50 hover:text-brand-fg'
                  }`}
                >
                  <Building className="w-3.5 h-3.5" />
                  Enterprise
                </button>
              </div>
              )}

              <form onSubmit={handleSignup} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-widest text-brand-fg/50 ml-1">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-fg/40" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Jane Doe"
                      required
                      className="w-full bg-brand-fg/[0.02] dark:bg-white/[0.02] border border-brand-fg/10 dark:border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-sm font-medium text-brand-fg placeholder:text-brand-fg/30 focus:outline-none focus:border-accent-green/50 focus:bg-accent-green/5 transition-all duration-300"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-widest text-brand-fg/50 ml-1">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-fg/40" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={role === 'manager' ? "manager@enterprise.com" : "candidate@gmail.com"}
                      required
                      className="w-full bg-brand-fg/[0.02] dark:bg-white/[0.02] border border-brand-fg/10 dark:border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-sm font-medium text-brand-fg placeholder:text-brand-fg/30 focus:outline-none focus:border-accent-green/50 focus:bg-accent-green/5 transition-all duration-300"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-widest text-brand-fg/50 ml-1">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-fg/40" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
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
                  className="group relative w-full flex justify-center items-center gap-2 rounded-xl bg-brand-fg text-brand-bg py-4 text-sm font-semibold shadow-md overflow-hidden disabled:opacity-70 disabled:cursor-not-allowed transition-all duration-300 mt-2"
                >
                  <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-accent-green via-accent-emerald to-accent-green bg-[size:200%] opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  <span className="relative z-10 group-hover:text-white transition-colors">{loading ? "Creating Account..." : "Create Account"}</span>
                  {!loading && <ArrowRight className="relative z-10 w-4 h-4 group-hover:text-white group-hover:translate-x-1 transition-all" />}
                </motion.button>
              </form>

              <div className="mt-8 relative flex items-center justify-center">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-brand-fg/10 dark:border-white/10"></div></div>
                <span className="relative bg-brand-bg/80 dark:bg-[#0a0a0a]/80 backdrop-blur-sm px-4 text-[10px] font-bold uppercase tracking-widest text-brand-fg/40">Or register with</span>
              </div>

              <div className="mt-6 flex flex-col gap-3">
                <button onClick={() => handleOAuthSignup('google')} className="w-full flex items-center justify-center gap-3 bg-brand-fg/[0.02] dark:bg-white/[0.02] hover:bg-brand-fg/[0.04] dark:hover:bg-white/[0.04] border border-brand-fg/10 dark:border-white/10 py-3.5 rounded-xl text-sm font-medium transition-colors">
                  Google
                </button>
                <button onClick={() => handleOAuthSignup('github')} className="w-full flex items-center justify-center gap-3 bg-brand-fg/[0.02] dark:bg-white/[0.02] hover:bg-brand-fg/[0.04] dark:hover:bg-white/[0.04] border border-brand-fg/10 dark:border-white/10 py-3.5 rounded-xl text-sm font-medium transition-colors">
                  GitHub
                </button>
              </div>

              <div className="mt-8 text-center space-y-3">
                <p className="text-xs text-brand-fg/60">
                  By creating an account you agree to the <Link href="/terms" className="underline hover:text-brand-fg">terms</Link>. Read how we use data on the <Link href="/privacy" className="underline hover:text-brand-fg">privacy page</Link>.
                </p>
                <p className="text-xs text-brand-fg/60">
                  Already have an account? <Link href={withNext("/login", nextUrl)} className="font-bold text-accent-green hover:underline">Sign In</Link>
                </p>
              </div>
            </motion.div>
          ) : (
            <motion.div key="success-state" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center text-center py-8">
              <div className="w-20 h-20 bg-accent-green/10 border border-accent-green/20 rounded-full flex items-center justify-center mb-6 shadow-[0_0_40px_rgba(34,197,94,0.2)]">
                <CheckCircle2 className="w-10 h-10 text-accent-green" />
              </div>
              <h2 className="text-2xl font-black tracking-tight text-brand-fg mb-3">Check your inbox</h2>
              <p className="text-sm text-brand-fg/60 font-medium mb-8 max-w-[280px]">
                We've sent a verification link to <span className="text-brand-fg font-bold">{email}</span>. Please click the link to activate your account.
              </p>
              <button onClick={() => router.push(withNext('/login', nextUrl))} className="w-full bg-brand-fg/[0.04] dark:bg-white/[0.04] hover:bg-brand-fg/[0.08] dark:hover:bg-white/[0.08] border border-brand-fg/10 dark:border-white/10 py-4 rounded-xl text-sm font-bold transition-all">
                Return to Login
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </main>
  );
}
