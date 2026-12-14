// ════════════════════════════════════════════════════════════════
// Achievements — awarded from real participation events only
// AI Interview Intelligence Platform
// ════════════════════════════════════════════════════════════════
//
// Same privacy contract as engine.ts: an achievement may only depend on
// *when* interviews were completed, never on how they were scored, what the
// hiring decision was, or whether anything was flagged. (The previous catalog
// had "Score 100%", "Clean Record" and "Authentic Voice" badges, which would
// have disclosed confidential employer results — those are gone.)
//
// Achievements are derived, not accumulated: given the same completion dates
// the same set comes out, each dated by the event that earned it. That makes
// awarding idempotent without needing a unique constraint in the database.

import { activeDays, firstDayStreakReached } from './engine';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic';

export interface AchievementDefinition {
  type: string;
  label: string;
  description: string;
  iconEmoji: string;
  rarity: Rarity;
  /** The UTC day the achievement was earned, or null if not (yet) earned. */
  earnedOn: (completedAt: Date[]) => string | null;
}

export interface EarnedAchievement {
  type: string;
  label: string;
  description: string;
  iconEmoji: string;
  rarity: Rarity;
  earnedOn: string;
}

/** Day on which the n-th completed interview happened (1-based), or null. */
function nthCompletionDay(completedAt: Date[], n: number): string | null {
  const sorted = completedAt
    .filter(d => d instanceof Date && !Number.isNaN(d.getTime()))
    .map(d => d.getTime())
    .sort((a, b) => a - b);
  if (sorted.length < n) return null;
  return new Date(sorted[n - 1]).toISOString().slice(0, 10);
}

function nthActiveDay(completedAt: Date[], n: number): string | null {
  const days = activeDays(completedAt);
  return days.length >= n ? days[n - 1] : null;
}

export const ACHIEVEMENT_CATALOG: AchievementDefinition[] = [
  {
    type: 'first_interview',
    label: 'First Step',
    description: 'Completed your first interview',
    iconEmoji: '🚀',
    rarity: 'common',
    earnedOn: c => nthCompletionDay(c, 1),
  },
  {
    type: 'interviews_3',
    label: 'Getting Started',
    description: 'Completed 3 interviews',
    iconEmoji: '🎯',
    rarity: 'common',
    earnedOn: c => nthCompletionDay(c, 3),
  },
  {
    type: 'interviews_10',
    label: 'Veteran',
    description: 'Completed 10 interviews',
    iconEmoji: '🎖️',
    rarity: 'uncommon',
    earnedOn: c => nthCompletionDay(c, 10),
  },
  {
    type: 'interviews_25',
    label: 'Seasoned',
    description: 'Completed 25 interviews',
    iconEmoji: '🏅',
    rarity: 'rare',
    earnedOn: c => nthCompletionDay(c, 25),
  },
  {
    type: 'active_days_5',
    label: 'Regular',
    description: 'Active on 5 different days',
    iconEmoji: '📅',
    rarity: 'uncommon',
    earnedOn: c => nthActiveDay(c, 5),
  },
  {
    type: 'streak_3',
    label: 'On Fire',
    description: 'Reached a 3-day streak',
    iconEmoji: '🔥',
    rarity: 'common',
    earnedOn: c => firstDayStreakReached(c, 3),
  },
  {
    type: 'streak_7',
    label: 'Unstoppable',
    description: 'Reached a 7-day streak',
    iconEmoji: '💪',
    rarity: 'rare',
    earnedOn: c => firstDayStreakReached(c, 7),
  },
  {
    type: 'streak_30',
    label: 'Iron Will',
    description: 'Reached a 30-day streak',
    iconEmoji: '🏆',
    rarity: 'epic',
    earnedOn: c => firstDayStreakReached(c, 30),
  },
];

/** Earned achievements, most recent first. */
export function deriveAchievements(completedAt: Date[]): EarnedAchievement[] {
  const earned: EarnedAchievement[] = [];
  for (const def of ACHIEVEMENT_CATALOG) {
    const day = def.earnedOn(completedAt);
    if (day) {
      earned.push({
        type: def.type,
        label: def.label,
        description: def.description,
        iconEmoji: def.iconEmoji,
        rarity: def.rarity,
        earnedOn: day,
      });
    }
  }
  return earned.sort((a, b) => (a.earnedOn < b.earnedOn ? 1 : a.earnedOn > b.earnedOn ? -1 : 0));
}

export const RARITY_COLORS = {
  common: { bg: 'bg-slate-500/10', text: 'text-slate-400', border: 'border-slate-500/20' },
  uncommon: { bg: 'bg-green-500/10', text: 'text-green-400', border: 'border-green-500/20' },
  rare: { bg: 'bg-blue-500/10', text: 'text-blue-400', border: 'border-blue-500/20' },
  epic: { bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/20' },
} as const;
