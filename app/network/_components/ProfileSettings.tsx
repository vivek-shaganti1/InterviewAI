"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { updateUsername, updateVisibility, type RenameState } from "../actions";

function VisibilityButton({ isPublic }: { isPublic: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-black transition-all duration-300 disabled:opacity-60 ${
        isPublic
          ? "border border-brand-fg/10 text-brand-fg/70 hover:bg-brand-fg/5"
          : "bg-accent-green text-brand-bg hover:brightness-110"
      }`}
    >
      {pending ? <Loader2 size={14} className="animate-spin" /> : isPublic ? <EyeOff size={14} /> : <Eye size={14} />}
      {isPublic ? "Make private" : "Make public"}
    </button>
  );
}

function RenameButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-xl border border-brand-fg/10 px-4 py-2 text-xs font-bold text-brand-fg/70 hover:bg-brand-fg/5 disabled:opacity-60"
    >
      {pending ? "Saving…" : "Save"}
    </button>
  );
}

export function ProfileSettings({ username, isPublic }: { username: string; isPublic: boolean }) {
  const [state, renameAction] = useActionState<RenameState, FormData>(updateUsername, null);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 text-sm font-bold">
          {isPublic ? (
            <>
              <Eye size={14} className="text-accent-green" /> Your profile is public
            </>
          ) : (
            <>
              <EyeOff size={14} className="text-brand-fg/50" /> Your profile is private
            </>
          )}
        </div>
        <p className="mt-1 text-xs text-brand-fg/50 max-w-md">
          {isPublic
            ? "Anyone can see your username, level, XP, streaks, interview count and badges, and you appear on the leaderboard."
            : "Only you can see this page. Going public shows your username, level, XP, streaks, interview count and badges on the leaderboard and at your profile link."}{" "}
          Your name, email, employers, scores and results are never shown.
        </p>
        <form action={updateVisibility} className="mt-3">
          <input type="hidden" name="public" value={isPublic ? "false" : "true"} />
          <VisibilityButton isPublic={isPublic} />
        </form>
      </div>

      <form action={renameAction} className="space-y-2">
        <label htmlFor="network-username" className="text-xs font-bold uppercase tracking-wider text-brand-fg/40">
          Username
        </label>
        <div className="flex gap-2">
          <input
            id="network-username"
            name="username"
            defaultValue={username}
            minLength={3}
            maxLength={24}
            pattern="[a-z0-9][a-z0-9_\-]{1,22}[a-z0-9]"
            autoComplete="off"
            spellCheck={false}
            className="w-full max-w-xs rounded-xl border border-brand-fg/10 bg-transparent px-3 py-2 text-sm font-mono focus:outline-none focus:border-accent-green/50"
          />
          <RenameButton />
        </div>
        <p className="text-[11px] text-brand-fg/40">
          It was generated from your name or email. Change it before going public if you would rather stay anonymous.
        </p>
        {state?.error && <p className="text-xs font-bold text-red-500">{state.error}</p>}
        {state?.success && <p className="text-xs font-bold text-accent-green">{state.success}</p>}
      </form>
    </div>
  );
}
