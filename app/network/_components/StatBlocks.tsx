import type { ReactNode } from "react";
import { ACHIEVEMENT_CATALOG, RARITY_COLORS, type EarnedAchievement } from "@/lib/gamification/badges";

export const panel = "glass-panel rounded-3xl border border-brand-fg/5 dark:border-white/5";

export function StatCard({
  label,
  icon,
  value,
  caption,
  children,
}: {
  label: string;
  icon: ReactNode;
  value: ReactNode;
  caption?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={`${panel} p-6 h-full`}>
      <div className="flex items-center justify-between mb-4">
        <span className="text-xs font-bold uppercase tracking-wider text-brand-fg/40">{label}</span>
        {icon}
      </div>
      <div className="text-4xl font-black tracking-tight">{value}</div>
      {caption && <div className="mt-1 text-xs font-medium text-brand-fg/40">{caption}</div>}
      {children}
    </div>
  );
}

export function formatDay(day: string | Date): string {
  const d = typeof day === "string" ? new Date(`${day}T00:00:00.000Z`) : day;
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

/** Earned badges first, then the locked ones so users can see what is possible. */
export function AchievementGrid({ earned, showLocked = true }: { earned: EarnedAchievement[]; showLocked?: boolean }) {
  const earnedTypes = new Set(earned.map(a => a.type));
  const locked = showLocked ? ACHIEVEMENT_CATALOG.filter(a => !earnedTypes.has(a.type)) : [];

  if (earned.length === 0 && locked.length === 0) {
    return <p className="text-sm text-brand-fg/40">No badges yet.</p>;
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {earned.map(a => {
        const c = RARITY_COLORS[a.rarity];
        return (
          <li key={a.type} className={`flex items-center gap-3 rounded-2xl border ${c.border} ${c.bg} p-3`}>
            <span className="text-2xl" aria-hidden>{a.iconEmoji}</span>
            <div className="min-w-0">
              <div className="text-sm font-bold">{a.label}</div>
              <div className="text-xs text-brand-fg/50">{a.description}</div>
              <div className={`mt-0.5 text-[10px] font-bold uppercase tracking-widest ${c.text}`}>
                {a.rarity} · {formatDay(a.earnedOn)}
              </div>
            </div>
          </li>
        );
      })}
      {locked.map(a => (
        <li
          key={a.type}
          className="flex items-center gap-3 rounded-2xl border border-brand-fg/5 dark:border-white/5 p-3 opacity-40"
        >
          <span className="text-2xl grayscale" aria-hidden>🔒</span>
          <div className="min-w-0">
            <div className="text-sm font-bold">{a.label}</div>
            <div className="text-xs text-brand-fg/50">{a.description}</div>
          </div>
        </li>
      ))}
    </ul>
  );
}
