import { Award, CalendarCheck, Flame, Trophy, Zap } from "lucide-react";
import type { PublicProfileView } from "@/lib/network/data";
import { ProgressBar, Reveal } from "./Reveal";
import { AchievementGrid, StatCard, formatDay, panel } from "./StatBlocks";

/**
 * Public view of a profile. Shows only the username and participation stats:
 * no real name, email, employers, roles, scores, decisions or flags.
 */
export function PublicProfile({ view }: { view: PublicProfileView }) {
  const { stats } = view;
  const initials = view.username.replace(/[^a-z0-9]/gi, "").slice(0, 2).toUpperCase() || "?";

  return (
    <div className="space-y-8">
      <Reveal>
        <div className={`${panel} p-8 flex flex-col sm:flex-row gap-6 items-start sm:items-center relative overflow-hidden`}>
          <div className="absolute -top-20 -right-20 h-40 w-40 rounded-full bg-accent-green/20 blur-[60px]" aria-hidden />
          <div className="relative h-20 w-20 shrink-0 rounded-full bg-gradient-to-br from-emerald-400 to-accent-green flex items-center justify-center text-brand-bg font-black text-2xl">
            {initials}
          </div>
          <div className="relative flex-1 min-w-0">
            <h1 className="text-3xl font-black tracking-tight truncate">@{view.username}</h1>
            <p className="mt-1 text-sm text-brand-fg/50">
              Level {stats.level.level} · Member since {formatDay(view.memberSince)}
            </p>
          </div>
          {view.rank && (
            <div className="relative text-right">
              <div className="text-xs font-bold uppercase tracking-wider text-brand-fg/40">Rank</div>
              <div className="text-3xl font-black text-accent-green">#{view.rank}</div>
              <div className="text-[10px] text-brand-fg/40">of {view.totalPublic} public</div>
            </div>
          )}
        </div>
      </Reveal>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Reveal delay={0.05}>
          <StatCard label="XP" icon={<Zap size={16} className="text-yellow-500" />} value={stats.xp.toLocaleString()} caption={`Level ${stats.level.level}`}>
            <ProgressBar percent={stats.level.percent} className="mt-4" />
          </StatCard>
        </Reveal>
        <Reveal delay={0.1}>
          <StatCard
            label="Interviews"
            icon={<CalendarCheck size={16} className="text-accent-green" />}
            value={stats.interviewsCompleted}
            caption="Completed"
          />
        </Reveal>
        <Reveal delay={0.15}>
          <StatCard
            label="Current streak"
            icon={<Flame size={16} className="text-orange-500" />}
            value={stats.currentStreak}
            caption="Days in a row"
          />
        </Reveal>
        <Reveal delay={0.2}>
          <StatCard
            label="Best streak"
            icon={<Trophy size={16} className="text-amber-500" />}
            value={stats.longestStreak}
            caption="Days"
          />
        </Reveal>
      </div>

      <Reveal delay={0.25}>
        <div className={`${panel} p-6`}>
          <h2 className="flex items-center gap-2 text-lg font-black tracking-tight mb-4">
            <Award size={18} className="text-purple-400" /> Badges
            <span className="text-xs font-bold text-brand-fg/40">({stats.achievements.length})</span>
          </h2>
          {stats.achievements.length > 0 ? (
            <AchievementGrid earned={stats.achievements} showLocked={false} />
          ) : (
            <p className="text-sm text-brand-fg/40">No badges earned yet.</p>
          )}
        </div>
      </Reveal>
    </div>
  );
}
