// ════════════════════════════════════════════════════════════════
// Gamification Engine — XP, levels, streaks (participation only)
// AI Interview Intelligence Platform
// ════════════════════════════════════════════════════════════════
//
// PRIVACY CONTRACT — read before changing anything in this file.
//
// Interview scores, hiring decisions and integrity flags from employer
// interviews belong to the hiring organization; the product deliberately
// hides them from candidates. Nothing here may take a score, a decision, an
// authenticity/integrity value or any other evaluation output as input —
// otherwise a candidate could reverse-engineer their confidential result from
// their XP, level or badges, and a public profile would leak it to everyone.
//
// Inputs are limited to *participation*: the dates on which the user
// completed interviews. Everything is a pure function of that list, so
// recomputing is idempotent and the stored copy can always be rebuilt.
//
// There is no practice mode producing a skill signal, so there is no skill
// rating (Elo). The tier table below is kept only because the generic
// database adapter maps a stored `elo_rank` to a tier name; the network pages
// do not display an Elo or tier.

// ─── Legacy tier mapping (used by lib/db/adapters/postgres.ts) ──

export const TIERS = [
  { name: 'Bronze',      minElo: 0 },
  { name: 'Silver',      minElo: 1100 },
  { name: 'Gold',        minElo: 1300 },
  { name: 'Platinum',    minElo: 1500 },
  { name: 'Diamond',     minElo: 1700 },
  { name: 'Master',      minElo: 1900 },
  { name: 'Grandmaster', minElo: 2100 },
  { name: 'AI Elite',    minElo: 2400 },
] as const;

export type TierName = typeof TIERS[number]['name'];

export function getTierForElo(elo: number): typeof TIERS[number] {
  for (let i = TIERS.length - 1; i >= 0; i--) {
    if (elo >= TIERS[i].minElo) return TIERS[i];
  }
  return TIERS[0];
}

// ─── Day keys ───────────────────────────────────────────────────

const DAY_MS = 24 * 60 * 60 * 1000;

/** Calendar day of a timestamp, in UTC, as `YYYY-MM-DD`. */
export function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function dayIndex(key: string): number {
  return Math.floor(Date.parse(`${key}T00:00:00.000Z`) / DAY_MS);
}

/** Distinct active days, sorted ascending. Invalid dates are ignored. */
export function activeDays(dates: Date[]): string[] {
  const set = new Set<string>();
  for (const d of dates) {
    if (d instanceof Date && !Number.isNaN(d.getTime())) set.add(dayKey(d));
  }
  return [...set].sort();
}

// ─── Streaks ────────────────────────────────────────────────────

export interface StreakStats {
  /** Consecutive active days ending today, or yesterday (today is not over yet). */
  currentStreak: number;
  /** Longest run of consecutive active days ever. */
  longestStreak: number;
  /** Most recent active day, or null when there is no activity. */
  lastActiveDay: string | null;
}

export function computeStreaks(dates: Date[], now: Date = new Date()): StreakStats {
  const days = activeDays(dates).map(dayIndex);
  if (days.length === 0) return { currentStreak: 0, longestStreak: 0, lastActiveDay: null };

  let longest = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    run = days[i] === days[i - 1] + 1 ? run + 1 : 1;
    if (run > longest) longest = run;
  }

  // `run` is now the length of the run ending at the most recent active day.
  const today = dayIndex(dayKey(now));
  const last = days[days.length - 1];
  const gap = today - last;
  const current = gap === 0 || gap === 1 ? run : 0;

  return {
    currentStreak: current,
    longestStreak: longest,
    lastActiveDay: new Date(last * DAY_MS).toISOString().slice(0, 10),
  };
}

/**
 * The day on which a run of consecutive active days first reached `length`,
 * or null if it never did. Used to date streak achievements.
 */
export function firstDayStreakReached(dates: Date[], length: number): string | null {
  const keys = activeDays(dates);
  if (length <= 0 || keys.length === 0) return null;
  let run = 0;
  let prev: number | null = null;
  for (const key of keys) {
    const idx = dayIndex(key);
    run = prev !== null && idx === prev + 1 ? run + 1 : 1;
    prev = idx;
    if (run >= length) return key;
  }
  return null;
}

// ─── XP ─────────────────────────────────────────────────────────

export const XP_RULES = {
  /** Every completed interview. */
  perCompletedInterview: 100,
  /** Every distinct day with at least one completed interview. */
  perActiveDay: 25,
  /** One-time bonuses for the longest streak ever reached. */
  streakMilestones: [
    { days: 3, xp: 50 },
    { days: 7, xp: 150 },
    { days: 30, xp: 500 },
  ],
} as const;

export interface XPBreakdown {
  completion: number;
  activeDays: number;
  streakBonus: number;
  total: number;
}

/**
 * XP from participation only. `completedAt` holds one date per completed
 * interview. Never pass scores, decisions or flags into this function.
 */
export function computeXP(completedAt: Date[]): XPBreakdown {
  const valid = completedAt.filter(d => d instanceof Date && !Number.isNaN(d.getTime()));
  const completion = valid.length * XP_RULES.perCompletedInterview;
  const days = activeDays(valid).length * XP_RULES.perActiveDay;
  const { longestStreak } = computeStreaks(valid);
  const streakBonus = XP_RULES.streakMilestones
    .filter(m => longestStreak >= m.days)
    .reduce((sum, m) => sum + m.xp, 0);
  return { completion, activeDays: days, streakBonus, total: completion + days + streakBonus };
}

// ─── Levels ─────────────────────────────────────────────────────

/** XP needed to reach `level` (level 1 starts at 0; level n at 100·(n−1)²). */
export function xpForLevel(level: number): number {
  const n = Math.max(1, Math.floor(level));
  return 100 * (n - 1) * (n - 1);
}

export function levelForXP(xp: number): { level: number; current: number; needed: number; percent: number } {
  const safe = Math.max(0, Math.floor(xp));
  const level = Math.floor(Math.sqrt(safe / 100)) + 1;
  const floor = xpForLevel(level);
  const ceil = xpForLevel(level + 1);
  const current = safe - floor;
  const needed = ceil - floor;
  return { level, current, needed, percent: Math.min(100, Math.round((current / needed) * 100)) };
}
