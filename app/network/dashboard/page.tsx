"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import {
  Flame,
  Zap,
  Target,
  Trophy,
  TrendingUp,
  Calendar,
  Star,
  ArrowRight,
  Swords,
  Clock,
  Award,
} from "lucide-react";
import { generateSeedData } from "@/lib/db/seed-local";
import { getTierForElo, getEloProgressInTier, getNextTier } from "@/lib/gamification/engine";
import type { TierName } from "@/lib/gamification/engine";

// Use seed data for demo mode
const seedData = generateSeedData();
const currentUser = seedData.profiles[3]; // Pick a mid-tier user for demo
const userAchievements = seedData.achievements.filter(a => a.userId === currentUser.id);

const tier = getTierForElo(currentUser.eloRank);
const eloProgress = getEloProgressInTier(currentUser.eloRank);
const nextTier = getNextTier(tier.name as TierName);

export default function NetworkDashboard() {
  const [animatedXP, setAnimatedXP] = useState(0);
  const [animatedElo, setAnimatedElo] = useState(0);

  useEffect(() => {
    const xpInterval = setInterval(() => {
      setAnimatedXP((prev) => {
        if (prev >= currentUser.xp) return currentUser.xp;
        return prev + Math.ceil(currentUser.xp / 60);
      });
    }, 16);

    const eloInterval = setInterval(() => {
      setAnimatedElo((prev) => {
        if (prev >= currentUser.eloRank) return currentUser.eloRank;
        return prev + Math.ceil(currentUser.eloRank / 60);
      });
    }, 16);

    return () => {
      clearInterval(xpInterval);
      clearInterval(eloInterval);
    };
  }, []);

  const recentInterviews = [
    { role: "Senior AI Engineer", score: 92, date: "2 hours ago", status: "passed" },
    { role: "ML Platform Lead", score: 78, date: "Yesterday", status: "review" },
    { role: "Backend Engineer", score: 95, date: "3 days ago", status: "passed" },
    { role: "System Design", score: 64, date: "5 days ago", status: "failed" },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <h1 className="text-3xl font-black tracking-tight">
          Welcome back, <span className="text-accent-green">{currentUser.username}</span>
        </h1>
        <p className="mt-1 text-sm text-brand-fg/50">
          Keep your streak alive — you&apos;re on day <span className="font-bold text-accent-green">{currentUser.currentStreak}</span>
        </p>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* ELO Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass-panel rounded-3xl p-6 border border-brand-fg/5 dark:border-white/5"
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-fg/40">ELO Rating</span>
            <span className="text-2xl">{tier.emoji}</span>
          </div>
          <div className="text-4xl font-black tracking-tight">{animatedElo.toLocaleString()}</div>
          <div className={`mt-1 text-xs font-black uppercase tracking-widest bg-gradient-to-r ${tier.gradient} bg-clip-text text-transparent`}>
            {tier.name}
          </div>
          {nextTier && (
            <div className="mt-4 space-y-1.5">
              <div className="flex justify-between text-[10px] font-bold text-brand-fg/40">
                <span>{eloProgress.current} / {eloProgress.max}</span>
                <span>→ {nextTier.name}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-brand-fg/5 dark:bg-white/5 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${eloProgress.percent}%` }}
                  transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                  className={`h-full rounded-full bg-gradient-to-r ${tier.gradient}`}
                />
              </div>
            </div>
          )}
        </motion.div>

        {/* XP Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="glass-panel rounded-3xl p-6 border border-brand-fg/5 dark:border-white/5"
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-fg/40">Total XP</span>
            <Zap size={16} className="text-yellow-500" />
          </div>
          <div className="text-4xl font-black tracking-tight">{animatedXP.toLocaleString()}</div>
          <div className="mt-1 text-xs font-medium text-brand-fg/40">Experience Points</div>
          <div className="mt-4 text-[10px] font-bold text-green-500 bg-green-500/10 px-2 py-1 rounded-full w-fit">
            +{Math.round(currentUser.xp * 0.08)} this week
          </div>
        </motion.div>

        {/* Streak Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="glass-panel rounded-3xl p-6 border border-brand-fg/5 dark:border-white/5"
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-fg/40">Streak</span>
            <Flame size={16} className="text-orange-500" />
          </div>
          <div className="text-4xl font-black tracking-tight">{currentUser.currentStreak}</div>
          <div className="mt-1 text-xs font-medium text-brand-fg/40">Days in a row</div>
          <div className="mt-4 flex gap-1">
            {Array.from({ length: 7 }, (_, i) => (
              <div
                key={i}
                className={`h-2 flex-1 rounded-full ${
                  i < Math.min(currentUser.currentStreak, 7)
                    ? "bg-gradient-to-r from-orange-500 to-amber-400"
                    : "bg-brand-fg/5 dark:bg-white/5"
                }`}
              />
            ))}
          </div>
          <div className="mt-2 text-[10px] font-bold text-brand-fg/30">
            Best: {currentUser.longestStreak} days
          </div>
        </motion.div>

        {/* Rank Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="glass-panel rounded-3xl p-6 border border-brand-fg/5 dark:border-white/5"
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-fg/40">Percentile</span>
            <TrendingUp size={16} className="text-accent-green" />
          </div>
          <div className="text-4xl font-black tracking-tight">
            Top {100 - currentUser.percentileRank}%
          </div>
          <div className="mt-1 text-xs font-medium text-brand-fg/40">Global Ranking</div>
          <div className="mt-4 text-[10px] font-bold text-brand-fg/30">
            {currentUser.totalInterviews} interviews completed
          </div>
        </motion.div>
      </div>

      {/* Two-Column Layout */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Daily Challenge CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="lg:col-span-2"
        >
          <div className="relative overflow-hidden rounded-3xl glass-panel border border-brand-fg/5 dark:border-white/5 p-8">
            {/* Glow */}
            <div className="absolute -top-20 -right-20 h-40 w-40 rounded-full bg-accent-green/20 blur-[60px]" />

            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-3">
                <Swords size={18} className="text-accent-green" />
                <span className="text-xs font-black uppercase tracking-widest text-accent-green">
                  Daily Challenge
                </span>
              </div>

              <h2 className="text-2xl font-black tracking-tight mb-2">
                System Design: Distributed Cache
              </h2>
              <p className="text-sm text-brand-fg/50 mb-6 max-w-lg">
                Design a globally distributed caching system that handles 1M+ requests per second with sub-10ms
                latency. Includes live coding and architecture diagram.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/interview"
                  className="inline-flex items-center gap-2 rounded-2xl bg-accent-green px-6 py-3 text-sm font-black text-brand-bg hover:brightness-110 transition-all duration-300"
                >
                  Start Challenge <ArrowRight size={16} />
                </Link>

                <div className="flex items-center gap-4 text-xs text-brand-fg/40">
                  <span className="flex items-center gap-1">
                    <Clock size={12} /> 45 min
                  </span>
                  <span className="flex items-center gap-1">
                    <Star size={12} /> +150 XP
                  </span>
                  <span className="flex items-center gap-1">
                    <Target size={12} /> Hard
                  </span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Achievement Showcase */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="glass-panel rounded-3xl p-6 border border-brand-fg/5 dark:border-white/5"
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-fg/40">Badges</span>
            <Award size={16} className="text-purple-400" />
          </div>

          <div className="grid grid-cols-4 gap-2">
            {userAchievements.slice(0, 8).map((ach) => (
              <div
                key={ach.id}
                className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-fg/5 dark:bg-white/5 text-xl hover:scale-110 transition-transform cursor-default"
                title={`${ach.badgeLabel}: ${ach.description}`}
              >
                {ach.iconEmoji}
              </div>
            ))}
            {Array.from({ length: Math.max(0, 8 - userAchievements.length) }, (_, i) => (
              <div
                key={`empty-${i}`}
                className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-fg/5 dark:bg-white/5 text-xl opacity-20"
              >
                🔒
              </div>
            ))}
          </div>

          <Link
            href={`/u/${currentUser.username}`}
            className="mt-4 flex items-center justify-center gap-1 text-xs font-bold text-accent-green hover:underline"
          >
            View all badges <ArrowRight size={12} />
          </Link>
        </motion.div>
      </div>

      {/* Recent Interviews */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-black tracking-tight">Recent Interviews</h2>
          <Link
            href={`/u/${currentUser.username}`}
            className="text-xs font-bold text-accent-green hover:underline"
          >
            View all
          </Link>
        </div>

        <div className="space-y-3">
          {recentInterviews.map((interview, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.45 + idx * 0.05 }}
              className="glass-panel rounded-2xl p-4 border border-brand-fg/5 dark:border-white/5 flex items-center justify-between hover:border-accent-green/20 transition-colors duration-300"
            >
              <div className="flex items-center gap-4">
                <div
                  className={`h-10 w-10 rounded-xl flex items-center justify-center text-sm font-black ${
                    interview.status === "passed"
                      ? "bg-green-500/10 text-green-500"
                      : interview.status === "failed"
                      ? "bg-red-500/10 text-red-500"
                      : "bg-yellow-500/10 text-yellow-500"
                  }`}
                >
                  {interview.score}
                </div>
                <div>
                  <div className="text-sm font-bold">{interview.role}</div>
                  <div className="text-xs text-brand-fg/40">{interview.date}</div>
                </div>
              </div>

              <div
                className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border ${
                  interview.status === "passed"
                    ? "border-green-500/20 bg-green-500/5 text-green-500"
                    : interview.status === "failed"
                    ? "border-red-500/20 bg-red-500/5 text-red-500"
                    : "border-yellow-500/20 bg-yellow-500/5 text-yellow-500"
                }`}
              >
                {interview.status}
              </div>
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* Strongest Domains */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
      >
        <h2 className="text-lg font-black tracking-tight mb-4">Strongest Domains</h2>
        <div className="flex flex-wrap gap-2">
          {currentUser.strongestDomains.map((domain) => (
            <span
              key={domain}
              className="rounded-xl bg-accent-green/10 border border-accent-green/20 px-4 py-2 text-xs font-bold text-accent-green"
            >
              {domain}
            </span>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
