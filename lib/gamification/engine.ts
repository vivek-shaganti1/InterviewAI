// ════════════════════════════════════════════════════════════════
// Gamification Engine — ELO, XP, Tiers, Streaks
// AI Interview Intelligence Platform
// ════════════════════════════════════════════════════════════════

// ─── Tier Definitions ───────────────────────────────────────────

export const TIERS = [
  { name: 'Bronze',      minElo: 0,    color: '#CD7F32', emoji: '🥉', gradient: 'from-amber-700 to-amber-500' },
  { name: 'Silver',      minElo: 1100, color: '#C0C0C0', emoji: '🥈', gradient: 'from-slate-400 to-slate-300' },
  { name: 'Gold',        minElo: 1300, color: '#FFD700', emoji: '🥇', gradient: 'from-yellow-500 to-amber-400' },
  { name: 'Platinum',    minElo: 1500, color: '#E5E4E2', emoji: '💎', gradient: 'from-cyan-300 to-blue-300' },
  { name: 'Diamond',     minElo: 1700, color: '#B9F2FF', emoji: '💠', gradient: 'from-sky-400 to-cyan-300' },
  { name: 'Master',      minElo: 1900, color: '#9B59B6', emoji: '👑', gradient: 'from-purple-500 to-violet-400' },
  { name: 'Grandmaster', minElo: 2100, color: '#E74C3C', emoji: '🔥', gradient: 'from-red-500 to-orange-400' },
  { name: 'AI Elite',    minElo: 2400, color: '#00FF87', emoji: '⚡', gradient: 'from-emerald-400 to-green-300' },
] as const;

export type TierName = typeof TIERS[number]['name'];

export function getTierForElo(elo: number): typeof TIERS[number] {
  for (let i = TIERS.length - 1; i >= 0; i--) {
    if (elo >= TIERS[i].minElo) return TIERS[i];
  }
  return TIERS[0];
}

export function getNextTier(currentTier: TierName): typeof TIERS[number] | null {
  const index = TIERS.findIndex(t => t.name === currentTier);
  if (index < 0 || index >= TIERS.length - 1) return null;
  return TIERS[index + 1];
}

export function getEloProgressInTier(elo: number): { current: number; max: number; percent: number } {
  const tier = getTierForElo(elo);
  const next = getNextTier(tier.name);
  if (!next) return { current: elo - tier.minElo, max: 300, percent: 100 };
  const range = next.minElo - tier.minElo;
  const progress = elo - tier.minElo;
  return { current: progress, max: range, percent: Math.min(100, Math.round((progress / range) * 100)) };
}

// ─── ELO Calculation ────────────────────────────────────────────

const K_FACTOR = 32;

/**
 * Calculate new ELO after an interview performance.
 * `performanceScore` is 0-100 representing interview quality.
 * We treat it as a match against a "benchmark opponent" at ELO 1200.
 */
export function calculateNewElo(currentElo: number, performanceScore: number): number {
  const benchmarkElo = 1200;
  // Expected score based on ELO difference
  const expected = 1 / (1 + Math.pow(10, (benchmarkElo - currentElo) / 400));
  // Actual score: normalize performance to 0-1
  const actual = performanceScore / 100;
  // ELO change
  const delta = Math.round(K_FACTOR * (actual - expected));
  return Math.max(0, currentElo + delta);
}

// ─── XP System ──────────────────────────────────────────────────

export interface XPReward {
  source: string;
  amount: number;
  description: string;
}

export function calculateInterviewXP(params: {
  overallScore: number;
  authenticityScore: number;
  streakMultiplier: number;
  isFirstOfDay: boolean;
}): XPReward[] {
  const rewards: XPReward[] = [];

  // Base XP for completing an interview
  rewards.push({ source: 'completion', amount: 50, description: 'Interview completed' });

  // Performance bonus (0-100 score → 0-100 XP)
  const perfXP = Math.round(params.overallScore * 1.0);
  rewards.push({ source: 'performance', amount: perfXP, description: `Score: ${params.overallScore}%` });

  // Authenticity bonus
  if (params.authenticityScore >= 90) {
    rewards.push({ source: 'authenticity', amount: 30, description: 'High authenticity detected' });
  }

  // Streak multiplier
  if (params.streakMultiplier > 1) {
    const streakBonus = Math.round(perfXP * (params.streakMultiplier - 1) * 0.5);
    rewards.push({ source: 'streak', amount: streakBonus, description: `${params.streakMultiplier}x streak bonus` });
  }

  // Daily first interview bonus
  if (params.isFirstOfDay) {
    rewards.push({ source: 'daily', amount: 25, description: 'First interview of the day' });
  }

  return rewards;
}

export function totalXP(rewards: XPReward[]): number {
  return rewards.reduce((sum, r) => sum + r.amount, 0);
}

// ─── Streak System ──────────────────────────────────────────────

/**
 * Calculate streak state after a new interview.
 * Returns updated streak values.
 */
export function updateStreak(params: {
  currentStreak: number;
  longestStreak: number;
  lastInterviewDate: Date | null;
}): { currentStreak: number; longestStreak: number; streakMultiplier: number } {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (!params.lastInterviewDate) {
    return { currentStreak: 1, longestStreak: Math.max(1, params.longestStreak), streakMultiplier: 1 };
  }

  const lastDate = new Date(params.lastInterviewDate);
  const lastDay = new Date(lastDate.getFullYear(), lastDate.getMonth(), lastDate.getDate());
  const diffDays = Math.floor((today.getTime() - lastDay.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    // Same day — streak stays the same
    return {
      currentStreak: params.currentStreak,
      longestStreak: params.longestStreak,
      streakMultiplier: getStreakMultiplier(params.currentStreak),
    };
  } else if (diffDays === 1) {
    // Consecutive day — increment streak
    const newStreak = params.currentStreak + 1;
    return {
      currentStreak: newStreak,
      longestStreak: Math.max(newStreak, params.longestStreak),
      streakMultiplier: getStreakMultiplier(newStreak),
    };
  } else {
    // Streak broken
    return { currentStreak: 1, longestStreak: params.longestStreak, streakMultiplier: 1 };
  }
}

function getStreakMultiplier(streak: number): number {
  if (streak >= 30) return 3.0;
  if (streak >= 14) return 2.5;
  if (streak >= 7) return 2.0;
  if (streak >= 3) return 1.5;
  return 1.0;
}

// ─── Percentile Calculation ─────────────────────────────────────

export function calculatePercentile(userElo: number, allElos: number[]): number {
  if (allElos.length === 0) return 100;
  const below = allElos.filter(e => e < userElo).length;
  return Math.round((below / allElos.length) * 100);
}
