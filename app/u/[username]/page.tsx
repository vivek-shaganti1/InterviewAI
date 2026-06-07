"use client";

import React from "react";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import Link from "next/link";
import {
  ArrowLeft,
  Trophy,
  Flame,
  Zap,
  TrendingUp,
  Calendar,
  Code,
  Share2,
  ExternalLink,
  Award,
  Target,
} from "lucide-react";
import { generateSeedData } from "@/lib/db/seed-local";
import { getTierForElo, getEloProgressInTier, getNextTier } from "@/lib/gamification/engine";
import { RARITY_COLORS } from "@/lib/gamification/badges";
import type { TierName } from "@/lib/gamification/engine";

const seedData = generateSeedData();

export default function PublicProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = React.use(params);

  const profile = seedData.profiles.find((p) => p.username === username);
  const achievements = seedData.achievements.filter((a) => a.userId === profile?.id);

  if (!profile) {
    return (
      <div className="min-h-screen bg-brand-bg text-brand-fg flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-4xl font-black mb-2">404</h1>
          <p className="text-brand-fg/50">Player &quot;{username}&quot; not found</p>
          <Link href="/network/leaderboard" className="mt-4 inline-block text-accent-green text-sm font-bold hover:underline">
            ← Back to Leaderboard
          </Link>
        </div>
      </div>
    );
  }

  const tier = getTierForElo(profile.eloRank);
  const eloProgress = getEloProgressInTier(profile.eloRank);
  const nextTier = getNextTier(tier.name as TierName);
  const rank = seedData.leaderboard.findIndex((e) => e.userId === profile.id) + 1;

  // Mock interview history
  const mockHistory = [
    { role: "Senior AI Engineer", score: 92, date: "Jun 1, 2026", xp: 185 },
    { role: "System Design Lead", score: 88, date: "May 30, 2026", xp: 160 },
    { role: "ML Platform Architect", score: 76, date: "May 28, 2026", xp: 130 },
    { role: "Backend Engineer", score: 95, date: "May 26, 2026", xp: 195 },
    { role: "Data Structures", score: 82, date: "May 24, 2026", xp: 145 },
  ];

  // Mock domain scores for radar
  const domainScores = [
    { name: "Algorithms", score: 85 },
    { name: "System Design", score: 90 },
    { name: "Communication", score: 78 },
    { name: "Coding", score: 92 },
    { name: "Architecture", score: 88 },
    { name: "Authenticity", score: 95 },
  ];

  return (
    <div className="min-h-screen bg-brand-bg text-brand-fg">
      {/* Top Bar */}
      <div className="sticky top-0 z-50 glass-panel border-b border-brand-fg/5 dark:border-white/5">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 flex items-center justify-between h-14">
          <Link
            href="/network/leaderboard"
            className="flex items-center gap-2 text-xs font-bold text-brand-fg/50 hover:text-brand-fg transition-colors"
          >
            <ArrowLeft size={14} />
            Leaderboard
          </Link>
          <button className="flex items-center gap-1.5 rounded-xl bg-brand-fg/5 dark:bg-white/5 border border-brand-fg/5 dark:border-white/5 px-3 py-1.5 text-xs font-bold text-brand-fg/50 hover:text-brand-fg transition-colors">
            <Share2 size={12} />
            Share
          </button>
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Profile Header Card */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden glass-panel rounded-[32px] border border-brand-fg/5 dark:border-white/5 p-8"
        >
          {/* Tier glow */}
          <div
            className="absolute -top-32 -right-32 h-64 w-64 rounded-full blur-[80px] opacity-20"
            style={{ background: tier.color }}
          />

          <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center gap-6">
            {/* Avatar */}
            <div className={`h-20 w-20 rounded-3xl bg-gradient-to-br ${tier.gradient} flex items-center justify-center text-3xl font-black text-white shadow-lg`}>
              {profile.username.charAt(0).toUpperCase()}
            </div>

            {/* Info */}
            <div className="flex-1">
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-black tracking-tight">{profile.username}</h1>
                <span className={`text-xs font-black uppercase tracking-widest px-3 py-1 rounded-full bg-gradient-to-r ${tier.gradient} text-white`}>
                  {tier.emoji} {tier.name}
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-brand-fg/50">
                <span className="flex items-center gap-1 font-bold">
                  <Trophy size={12} className="text-accent-green" />
                  Rank #{rank}
                </span>
                <span className="flex items-center gap-1 font-bold">
                  <Zap size={12} className="text-yellow-500" />
                  {profile.xp.toLocaleString()} XP
                </span>
                <span className="flex items-center gap-1 font-bold">
                  <Flame size={12} className="text-orange-500" />
                  {profile.currentStreak} day streak
                </span>
                <span className="flex items-center gap-1 font-bold">
                  <Calendar size={12} />
                  {profile.totalInterviews} interviews
                </span>
              </div>
            </div>

            {/* ELO Display */}
            <div className="text-right">
              <div className="text-4xl font-black">{profile.eloRank.toLocaleString()}</div>
              <div className="text-xs font-bold text-brand-fg/30">ELO Rating</div>
            </div>
          </div>

          {/* ELO Progress Bar */}
          {nextTier && (
            <div className="mt-6 space-y-1.5">
              <div className="flex justify-between text-[10px] font-bold text-brand-fg/30">
                <span>{tier.emoji} {tier.name} • {eloProgress.current} / {eloProgress.max}</span>
                <span>Next: {nextTier.emoji} {nextTier.name}</span>
              </div>
              <div className="h-2 w-full rounded-full bg-brand-fg/5 dark:bg-white/5 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${eloProgress.percent}%` }}
                  transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1] }}
                  className={`h-full rounded-full bg-gradient-to-r ${tier.gradient}`}
                />
              </div>
            </div>
          )}
        </motion.div>

        {/* Stats Row */}
        <div className="grid gap-4 sm:grid-cols-4">
          <StatCard label="Percentile" value={`Top ${100 - profile.percentileRank}%`} icon={<TrendingUp size={14} />} color="text-accent-green" delay={0.1} />
          <StatCard label="Longest Streak" value={`${profile.longestStreak} days`} icon={<Flame size={14} />} color="text-orange-500" delay={0.15} />
          <StatCard label="Total XP" value={profile.xp.toLocaleString()} icon={<Zap size={14} />} color="text-yellow-500" delay={0.2} />
          <StatCard label="Interviews" value={profile.totalInterviews.toString()} icon={<Target size={14} />} color="text-blue-400" delay={0.25} />
        </div>

        {/* Two Column: Domains + Badges */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Domain Radar */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="glass-panel rounded-3xl p-6 border border-brand-fg/5 dark:border-white/5"
          >
            <div className="flex items-center justify-between mb-6">
              <span className="text-xs font-black uppercase tracking-widest text-brand-fg/40">
                Domain Strength
              </span>
              <Code size={14} className="text-accent-green" />
            </div>

            <div className="space-y-3">
              {domainScores.map((domain, idx) => (
                <div key={domain.name} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-brand-fg/60">{domain.name}</span>
                    <span className="font-bold">{domain.score}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-brand-fg/5 dark:bg-white/5 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${domain.score}%` }}
                      transition={{ duration: 1, delay: 0.35 + idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
                      className="h-full rounded-full bg-gradient-to-r from-accent-green to-accent-emerald"
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Strongest Domains Tags */}
            <div className="mt-6 flex flex-wrap gap-2">
              {profile.strongestDomains.map((domain) => (
                <span
                  key={domain}
                  className="rounded-xl bg-accent-green/10 border border-accent-green/20 px-3 py-1 text-[10px] font-bold text-accent-green"
                >
                  {domain}
                </span>
              ))}
            </div>
          </motion.div>

          {/* Badges Collection */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            className="glass-panel rounded-3xl p-6 border border-brand-fg/5 dark:border-white/5"
          >
            <div className="flex items-center justify-between mb-6">
              <span className="text-xs font-black uppercase tracking-widest text-brand-fg/40">
                Achievements ({achievements.length})
              </span>
              <Award size={14} className="text-purple-400" />
            </div>

            {achievements.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {achievements.map((ach) => {
                  const colors = RARITY_COLORS[ach.rarity];
                  return (
                    <motion.div
                      key={ach.id}
                      whileHover={{ scale: 1.02 }}
                      className={`rounded-2xl ${colors.bg} border ${colors.border} p-3 flex items-center gap-3`}
                    >
                      <span className="text-2xl">{ach.iconEmoji}</span>
                      <div>
                        <div className={`text-xs font-bold ${colors.text}`}>{ach.badgeLabel}</div>
                        <div className="text-[10px] text-brand-fg/40">{ach.description}</div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8 text-brand-fg/30 text-sm">
                No badges earned yet
              </div>
            )}
          </motion.div>
        </div>

        {/* Interview History */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <h2 className="text-lg font-black tracking-tight mb-4 flex items-center gap-2">
            <Calendar size={18} className="text-brand-fg/40" />
            Interview History
          </h2>

          <div className="space-y-3">
            {mockHistory.map((interview, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.45 + idx * 0.05 }}
                className="glass-panel rounded-2xl p-4 border border-brand-fg/5 dark:border-white/5 flex items-center justify-between"
              >
                <div className="flex items-center gap-4">
                  <div
                    className={`h-10 w-10 rounded-xl flex items-center justify-center text-sm font-black ${
                      interview.score >= 85
                        ? "bg-green-500/10 text-green-500"
                        : interview.score >= 70
                        ? "bg-yellow-500/10 text-yellow-500"
                        : "bg-red-500/10 text-red-500"
                    }`}
                  >
                    {interview.score}
                  </div>
                  <div>
                    <div className="text-sm font-bold">{interview.role}</div>
                    <div className="text-xs text-brand-fg/40">{interview.date}</div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-yellow-500 flex items-center gap-1">
                    <Zap size={10} /> +{interview.xp} XP
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}

// ─── Stat Card Component ────────────────────────────────────────

function StatCard({
  label,
  value,
  icon,
  color,
  delay,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  color: string;
  delay: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="glass-panel rounded-2xl p-4 border border-brand-fg/5 dark:border-white/5"
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-bold uppercase tracking-widest text-brand-fg/30">{label}</span>
        <span className={color}>{icon}</span>
      </div>
      <div className="text-xl font-black">{value}</div>
    </motion.div>
  );
}
