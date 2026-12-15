"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Lock, Mail, BrainCircuit } from "lucide-react";
import { useRouter } from "next/navigation";
import BackgroundEffects from "@/components/ui/BackgroundEffects";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { createBrowserClient } from "@supabase/ssr";
import { login } from "./actions";
import { safeNextPath, shouldSetManagerRoleHint, isCandidateJoinPath, withNext } from "@/lib/enterprise/safe-next";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nextUrl, setNextUrl] = useState<string | null>(null);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const queryError = params.get("error");
    // Only same-origin relative paths are honoured (open-redirect guard).
    const queryNext = safeNextPath(params.get("next"), null);
    if (queryNext) setNextUrl(queryNext);
    if (queryError === "unauthorized") {
      setError("Please sign in to access enterprise resources.");
    } else if (queryError === "unauthorized-role") {
      setError("Access Denied: Candidate accounts cannot access recruiter dashboards.");
    } else if (queryError === "candidate-login-restricted") {
      setError("This is the recruiter sign-in. Candidate accounts join interviews through the invitation link emailed to them, or with a room code at /join.");
    } else if (queryError === "oauth-provider") {
      // Surfaced by /auth/callback when the provider itself rejects the request
      // — most often a redirect URI that is not registered for this domain.
      const detail = params.get("detail");
      setError(
        detail === "access_denied"
          ? "Sign-in was cancelled at the provider."
          : `Google sign-in failed${detail ? ` (${detail})` : ""}. If this persists, the site's redirect URL may not be registered for this domain.`
      );
    } else if (queryError === "auth-callback-failed") {
      setError("We could not complete sign-in. The link may have already been used or expired — please try again.");
    }
  }, []);

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData(e.target as HTMLFormElement);
    
    try {
      const result = await login(formData);

      if (result?.error) {
        throw new Error(result.error);
      }
      
      if (result?.redirect) {
        if (result.redirect.includes("/login")) {
          window.location.href = result.redirect;
          return;
        }
        router.push(result.redirect);
        router.refresh();
        return;
      }
      
      router.push(nextUrl || "/enterprise/dashboard");
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Failed to authenticate.");
    } finally {
      setLoading(false);
    }
  };

  const handleOAuthLogin = async (provider: 'google' | 'github') => {
    setLoading(true);
    try {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      if (!url || url.includes('placeholder')) {
        throw new Error('Supabase authentication is not configured. Please add NEXT_PUBLIC_SUPABASE_URL to your environment.');
      }
      
      const origin = typeof window !== 'undefined' ? window.location.origin : (process.env.NEXT_PUBLIC_APP_URL || '');
      const defaultTarget = nextUrl || '/enterprise/dashboard';
      const callbackUrl = `${origin}/auth/callback?next=${encodeURIComponent(defaultTarget)}`;

      // Hand the recruiter role to our auth callback for OAuth flows, but
      // never for a candidate returning to a /join/... room link or for a team
      // invite: that hint used to turn candidates into managers and send them
      // to /onboarding instead of their interview.
      if (shouldSetManagerRoleHint(nextUrl)) {
        document.cookie = [
          `iv_pending_role=manager`,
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
          redirectTo: callbackUrl,
        }
      });
      if (oauthError) throw oauthError;
    } catch (err: any) {
      setError(err.message || `Failed to authenticate with ${provider}.`);
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen flex items-center justify-center bg-brand-bg text-brand-fg overflow-hidden px-6">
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
        <div className="flex flex-col items-center mb-8 text-center">
          <div className="w-14 h-14 bg-brand-fg/5 dark:bg-white/5 border border-brand-fg/10 dark:border-white/10 rounded-2xl flex items-center justify-center mb-6 shadow-inner">
            <BrainCircuit className="w-7 h-7 text-accent-green" />
          </div>
          <h2 className="text-2xl font-black tracking-tight text-brand-fg">Welcome Back</h2>
          <p className="text-sm text-brand-fg/60 font-medium mt-2">
            {isCandidateJoinPath(nextUrl)
              ? "Sign in to continue to your interview"
              : "Sign in to access your intelligence dashboard"}
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          {nextUrl && <input type="hidden" name="next" value={nextUrl} />}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-widest text-brand-fg/50 ml-1">Work Email</label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-fg/40" />
              <input
                type="email"
                name="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="recruiter@enterprise.com"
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
                name="password"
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
            className="group relative w-full flex justify-center items-center gap-2 rounded-xl bg-brand-fg text-brand-bg py-4 text-sm font-semibold shadow-md overflow-hidden disabled:opacity-70 disabled:cursor-not-allowed transition-all duration-300"
          >
            <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-accent-green via-accent-emerald to-accent-green bg-[size:200%] opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            <span className="relative z-10 group-hover:text-white transition-colors">{loading ? "Authenticating..." : "Sign In to Dashboard"}</span>
            {!loading && <ArrowRight className="relative z-10 w-4 h-4 group-hover:text-white group-hover:translate-x-1 transition-all" />}
          </motion.button>
        </form>

        <div className="mt-8 relative flex items-center justify-center">
          <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-brand-fg/10 dark:border-white/10"></div></div>
          <span className="relative bg-brand-bg/80 dark:bg-[#0a0a0a]/80 backdrop-blur-sm px-4 text-[10px] font-bold uppercase tracking-widest text-brand-fg/40">Or sign in with</span>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          <button onClick={() => handleOAuthLogin('google')} className="w-full flex items-center justify-center gap-3 bg-brand-fg/[0.02] dark:bg-white/[0.02] hover:bg-brand-fg/[0.04] dark:hover:bg-white/[0.04] border border-brand-fg/10 dark:border-white/10 py-3.5 rounded-xl text-sm font-medium transition-colors">
            Continue with Google
          </button>
          <button onClick={() => handleOAuthLogin('github')} className="w-full flex items-center justify-center gap-3 bg-brand-fg/[0.02] dark:bg-white/[0.02] hover:bg-brand-fg/[0.04] dark:hover:bg-white/[0.04] border border-brand-fg/10 dark:border-white/10 py-3.5 rounded-xl text-sm font-medium transition-colors">
            Continue with GitHub
          </button>
        </div>

        <div className="mt-8 flex flex-col items-center gap-3">
          <Link href="/reset-password" className="text-xs font-medium text-brand-fg/60 hover:text-accent-green hover:underline transition-colors">
            Forgot your password?
          </Link>
          <p className="text-xs text-brand-fg/60">
            Don't have an account? <Link href={withNext("/signup", nextUrl)} className="font-bold text-accent-green hover:underline">Sign Up</Link>
          </p>
        </div>
      </motion.div>
    </main>
  );
}
