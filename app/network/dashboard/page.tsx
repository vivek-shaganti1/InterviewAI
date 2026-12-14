import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  ArrowRight,
  Award,
  Briefcase,
  CalendarCheck,
  Flame,
  Gauge,
  Settings2,
  Zap,
} from "lucide-react";
import {
  computeParticipationStats,
  getCompletedInterviews,
  getOrCreateProfile,
  getViewer,
  syncProfileStats,
} from "@/lib/network/data";
import { XP_RULES } from "@/lib/gamification/engine";
import { ProgressBar, Reveal } from "../_components/Reveal";
import { ProfileSettings } from "../_components/ProfileSettings";
import { AchievementGrid, StatCard, formatDay, panel } from "../_components/StatBlocks";

// Per-user page: reads the session cookie, so it is rendered on every request
// and never cached or shared between users.
export const dynamic = "force-dynamic";

export const metadata = { title: "Your network dashboard" };

const LOGIN_URL = `/login?next=${encodeURIComponent("/network/dashboard")}`;

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <div className={`${panel} p-10 text-center max-w-xl mx-auto`}>
      <h1 className="text-2xl font-black tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-brand-fg/50">{body}</p>
    </div>
  );
}

export default async function NetworkDashboard() {
  const viewer = await getViewer();
  if (!viewer) redirect(LOGIN_URL);

  if (!viewer.emailConfirmed) {
    return (
      <Notice
        title="Confirm your email first"
        body="Your interviews are linked to your account by email address, so we need it verified before showing your activity. Check your inbox for the confirmation link, then come back."
      />
    );
  }

  const profile = await getOrCreateProfile(viewer);
  if (!profile) {
    return (
      <Notice
        title="Your account is still being set up"
        body="Sign out and sign in again to finish setting up your account, then return to this page."
      />
    );
  }

  const interviews = await getCompletedInterviews(viewer.email);
  const stats = computeParticipationStats(interviews.map(i => i.completedAt));
  try {
    await syncProfileStats(profile.id, stats);
  } catch (err) {
    // The page is computed from source records; a failed cache write is not fatal.
    console.error("[network] failed to sync profile stats", err);
  }

  const recent = interviews.slice(0, 10);
  const hasActivity = interviews.length > 0;

  return (
    <div className="space-y-8">
      <Reveal>
        <h1 className="text-3xl font-black tracking-tight">
          Welcome, <span className="text-accent-green">{profile.username}</span>
        </h1>
        <p className="mt-1 text-sm text-brand-fg/50">
          {!hasActivity
            ? "Your activity will show up here once you complete an interview."
            : stats.currentStreak > 0
              ? `You're on a ${stats.currentStreak}-day streak. Complete an interview today to keep it going.`
              : `Last active ${stats.lastActiveDay ? formatDay(stats.lastActiveDay) : "—"}.`}
        </p>
      </Reveal>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Reveal delay={0.05}>
          <StatCard
            label="Level"
            icon={<Zap size={16} className="text-yellow-500" />}
            value={stats.level.level}
            caption={`${stats.xp.toLocaleString()} XP total`}
          >
            <div className="mt-4 space-y-1.5">
              <div className="flex justify-between text-[10px] font-bold text-brand-fg/40">
                <span>
                  {stats.level.current} / {stats.level.needed} XP
                </span>
                <span>→ Level {stats.level.level + 1}</span>
              </div>
              <ProgressBar percent={stats.level.percent} />
            </div>
          </StatCard>
        </Reveal>

        <Reveal delay={0.1}>
          <StatCard
            label="Interviews completed"
            icon={<CalendarCheck size={16} className="text-accent-green" />}
            value={stats.interviewsCompleted}
            caption={`Across ${stats.activeDays} active ${stats.activeDays === 1 ? "day" : "days"}`}
          />
        </Reveal>

        <Reveal delay={0.15}>
          <StatCard
            label="Streak"
            icon={<Flame size={16} className="text-orange-500" />}
            value={stats.currentStreak}
            caption="Days in a row"
          >
            <div className="mt-4 flex gap-1" aria-hidden>
              {Array.from({ length: 7 }, (_, i) => (
                <div
                  key={i}
                  className={`h-2 flex-1 rounded-full ${
                    i < Math.min(stats.currentStreak, 7)
                      ? "bg-gradient-to-r from-orange-500 to-amber-400"
                      : "bg-brand-fg/5 dark:bg-white/5"
                  }`}
                />
              ))}
            </div>
            <div className="mt-2 text-[10px] font-bold text-brand-fg/30">
              Best: {stats.longestStreak} {stats.longestStreak === 1 ? "day" : "days"}
            </div>
          </StatCard>
        </Reveal>

        <Reveal delay={0.2}>
          <StatCard
            label="Skill rating"
            icon={<Gauge size={16} className="text-brand-fg/30" />}
            value={<span className="text-brand-fg/30">—</span>}
            caption="Coming soon"
          >
            <p className="mt-4 text-[11px] leading-relaxed text-brand-fg/40">
              A skill rating needs practice rounds. Employer interview results stay with the employer,
              so they are never used here.
            </p>
          </StatCard>
        </Reveal>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent activity */}
        <Reveal delay={0.25} className="lg:col-span-2">
          <div className={`${panel} p-6`}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="flex items-center gap-2 text-lg font-black tracking-tight">
                <Activity size={18} className="text-accent-green" /> Recent activity
              </h2>
              {interviews.length > recent.length && (
                <span className="text-xs text-brand-fg/40">
                  Showing {recent.length} of {interviews.length}
                </span>
              )}
            </div>

            {hasActivity ? (
              <ul className="space-y-3">
                {recent.map(i => (
                  <li
                    key={i.sessionId}
                    className="rounded-2xl p-4 border border-brand-fg/5 dark:border-white/5 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="h-10 w-10 shrink-0 rounded-xl flex items-center justify-center bg-accent-green/10 text-accent-green">
                        <Briefcase size={16} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold truncate">{i.role}</div>
                        <div className="text-xs text-brand-fg/40 truncate">
                          {i.roomName ? `${i.roomName} · ` : ""}
                          {formatDay(i.completedAt)}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border border-brand-fg/10 text-brand-fg/50">
                      Completed
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-2xl border border-dashed border-brand-fg/10 p-8 text-center">
                <p className="text-sm font-bold">No completed interviews yet</p>
                <p className="mt-1 text-xs text-brand-fg/50">
                  When an employer invites you, you&apos;ll get a link or a room code. Each interview you complete
                  earns {XP_RULES.perCompletedInterview} XP.
                </p>
                <Link
                  href="/interview"
                  className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-accent-green px-5 py-2.5 text-sm font-black text-brand-bg hover:brightness-110 transition-all"
                >
                  Join with a room code <ArrowRight size={14} />
                </Link>
              </div>
            )}
            <p className="mt-4 text-[11px] text-brand-fg/40">
              Scores and hiring outcomes belong to the employer and aren&apos;t shown here.
            </p>
          </div>
        </Reveal>

        {/* Profile settings */}
        <Reveal delay={0.3}>
          <div className={`${panel} p-6 h-full`}>
            <h2 className="flex items-center gap-2 text-lg font-black tracking-tight mb-4">
              <Settings2 size={18} className="text-accent-green" /> Profile
            </h2>
            <ProfileSettings username={profile.username} isPublic={profile.public} />
            {profile.public && (
              <Link
                href={`/u/${profile.username}`}
                className="mt-6 inline-flex items-center gap-1 text-xs font-bold text-accent-green hover:underline"
              >
                View your public profile <ArrowRight size={12} />
              </Link>
            )}
          </div>
        </Reveal>
      </div>

      {/* Achievements */}
      <Reveal delay={0.35}>
        <div className={`${panel} p-6`}>
          <h2 className="flex items-center gap-2 text-lg font-black tracking-tight mb-4">
            <Award size={18} className="text-purple-400" /> Badges
            <span className="text-xs font-bold text-brand-fg/40">({stats.achievements.length})</span>
          </h2>
          <AchievementGrid earned={stats.achievements} />
        </div>
      </Reveal>

      {/* How XP works */}
      <Reveal delay={0.4}>
        <div className="text-xs text-brand-fg/40 space-y-1">
          <p className="font-bold uppercase tracking-wider">How XP works</p>
          <p>
            {XP_RULES.perCompletedInterview} XP per completed interview · {XP_RULES.perActiveDay} XP per active day ·
            streak bonuses at {XP_RULES.streakMilestones.map(m => `${m.days} days (+${m.xp})`).join(", ")}. XP
            reflects participation only, never how an interview was scored.
          </p>
        </div>
      </Reveal>
    </div>
  );
}
