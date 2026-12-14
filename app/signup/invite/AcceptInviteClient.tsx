"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { Building, CheckCircle2, ShieldAlert, UserPlus } from "lucide-react";
import BackgroundEffects from "@/components/ui/BackgroundEffects";
import { Logo } from "@/components/ui/Logo";
import { createClient } from "@/utils/supabase/client";
import type { PreviewResult } from "@/lib/enterprise/team-invite-service";
import { TEAM_INVITE_PATH } from "@/lib/enterprise/safe-next";
import { acceptTeamInviteAction } from "./actions";

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  manager: "Recruiter",
  recruiter: "Recruiter",
  hiring_manager: "Hiring Manager",
  observer: "Observer",
};

const REASONS: Record<string, string> = {
  invalid: "This invitation link is not valid. It may have been replaced by a newer invite; check your inbox for the latest one.",
  revoked: "This invitation was revoked by an administrator.",
  "already-accepted": "This invitation has already been accepted.",
  expired: "This invitation has expired. Ask an administrator to resend it.",
};

export default function AcceptInviteClient({
  token,
  preview,
  signedInEmail,
}: {
  token: string;
  preview: PreviewResult;
  signedInEmail: string | null;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [switching, setSwitching] = useState(false);

  const invitePath = `${TEAM_INVITE_PATH}?token=${encodeURIComponent(token)}`;
  const nextParam = encodeURIComponent(invitePath);
  const invite = preview.invite;
  const emailMatches =
    !!signedInEmail && !!invite && signedInEmail.trim().toLowerCase() === invite.email.trim().toLowerCase();

  const accept = () => {
    setError(null);
    startTransition(async () => {
      const res = await acceptTeamInviteAction(token);
      // On success the action redirects; anything returned is an error.
      if (res?.error) setError(res.error);
    });
  };

  const switchAccount = async () => {
    setSwitching(true);
    try {
      await createClient().auth.signOut();
    } finally {
      window.location.href = `/login?next=${nextParam}`;
    }
  };

  return (
    <main className="relative min-h-screen flex items-center justify-center bg-brand-bg text-brand-fg overflow-hidden px-6 py-12">
      <BackgroundEffects />
      <Link href="/" className="absolute top-8 left-8 flex items-center gap-2 z-20">
        <Logo variant="lockup" size={28} />
      </Link>

      <div className="glass-panel w-full max-w-md p-8 md:p-10 rounded-[32px] border-brand-fg/5 dark:border-white/5 shadow-2xl relative z-10 backdrop-blur-3xl">
        <div className="flex flex-col items-center mb-6 text-center">
          <div className="w-14 h-14 bg-brand-fg/5 dark:bg-white/5 border border-brand-fg/10 dark:border-white/10 rounded-2xl flex items-center justify-center mb-6">
            {preview.ok ? <UserPlus className="w-7 h-7 text-accent-green" /> : <ShieldAlert className="w-7 h-7 text-orange-400" />}
          </div>
          <h1 className="text-2xl font-black tracking-tight">
            {preview.ok ? "Join your team" : "Invitation unavailable"}
          </h1>
        </div>

        {invite && (
          <div className="rounded-2xl border border-brand-fg/10 bg-brand-fg/[0.02] p-5 mb-6 space-y-3 text-sm">
            <div className="flex items-center gap-2">
              <Building className="w-4 h-4 text-accent-green" />
              <span className="font-bold">{invite.organizationName}</span>
            </div>
            <div className="flex justify-between"><span className="text-brand-fg/50">Role</span><span className="font-semibold">{ROLE_LABELS[invite.role] ?? invite.role}</span></div>
            {invite.inviterName && (
              <div className="flex justify-between"><span className="text-brand-fg/50">Invited by</span><span className="font-semibold">{invite.inviterName}</span></div>
            )}
            <div className="flex justify-between"><span className="text-brand-fg/50">For</span><span className="font-semibold">{invite.email}</span></div>
            {preview.ok && (
              <div className="flex justify-between"><span className="text-brand-fg/50">Expires</span><span className="font-semibold">{new Date(invite.expiresAt).toLocaleDateString()}</span></div>
            )}
          </div>
        )}

        {!preview.ok ? (
          <div className="space-y-4 text-center">
            <p className="text-sm text-brand-fg/70">{REASONS[preview.reason] ?? REASONS.invalid}</p>
            {preview.reason === "already-accepted" && signedInEmail ? (
              <Link href="/enterprise/dashboard" className="block w-full rounded-xl bg-brand-fg text-brand-bg py-3.5 text-sm font-semibold">
                Go to dashboard
              </Link>
            ) : (
              <Link href="/login" className="block w-full rounded-xl border border-brand-fg/10 py-3.5 text-sm font-semibold">
                Back to sign in
              </Link>
            )}
          </div>
        ) : !signedInEmail ? (
          <div className="space-y-3">
            <p className="text-sm text-brand-fg/60 text-center mb-2">
              Sign in or create an account as <span className="font-bold text-brand-fg">{invite!.email}</span> to accept.
            </p>
            <Link href={`/login?next=${nextParam}`} className="block text-center w-full rounded-xl bg-brand-fg text-brand-bg py-3.5 text-sm font-semibold">
              I have an account: sign in
            </Link>
            <Link
              href={`/signup?next=${nextParam}&email=${encodeURIComponent(invite!.email)}`}
              className="block text-center w-full rounded-xl border border-brand-fg/10 py-3.5 text-sm font-semibold"
            >
              Create an account
            </Link>
          </div>
        ) : emailMatches ? (
          <div className="space-y-3">
            <p className="text-sm text-brand-fg/60 text-center">Signed in as <span className="font-bold text-brand-fg">{signedInEmail}</span></p>
            {error && <div className="text-xs font-semibold text-red-400 bg-red-400/10 border border-red-400/20 rounded-lg p-3 text-center">{error}</div>}
            <button
              onClick={accept}
              disabled={isPending}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-accent-green text-black py-3.5 text-sm font-bold disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4" />
              {isPending ? "Accepting..." : "Accept invitation"}
            </button>
          </div>
        ) : (
          <div className="space-y-3 text-center">
            <p className="text-sm text-brand-fg/70">
              You are signed in as <span className="font-bold">{signedInEmail}</span>, but this invitation is for{" "}
              <span className="font-bold">{invite!.email}</span>.
            </p>
            <button
              onClick={switchAccount}
              disabled={switching}
              className="w-full rounded-xl bg-brand-fg text-brand-bg py-3.5 text-sm font-semibold disabled:opacity-60"
            >
              {switching ? "Signing out..." : "Sign in with the invited email"}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
