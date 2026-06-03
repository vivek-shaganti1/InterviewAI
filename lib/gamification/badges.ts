// ════════════════════════════════════════════════════════════════
// Badge & Achievement System
// AI Interview Intelligence Platform
// ════════════════════════════════════════════════════════════════

export interface BadgeDefinition {
  type: string;
  label: string;
  description: string;
  iconEmoji: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
  condition: (stats: CandidateStats) => boolean;
}

export interface CandidateStats {
  totalInterviews: number;
  currentStreak: number;
  longestStreak: number;
  averageScore: number;
  highestScore: number;
  averageAuthenticity: number;
  codingAccuracy: number;
  eloRank: number;
  percentileRank: number;
  tier: string;
  perfectScoreCount: number;
  totalXp: number;
}

// ─── Badge Catalog ──────────────────────────────────────────────

export const BADGE_CATALOG: BadgeDefinition[] = [
  // Completion Milestones
  {
    type: 'first_blood',
    label: 'First Blood',
    description: 'Complete your first interview',
    iconEmoji: '🩸',
    rarity: 'common',
    condition: (s) => s.totalInterviews >= 1,
  },
  {
    type: 'ten_sessions',
    label: 'Veteran',
    description: 'Complete 10 interviews',
    iconEmoji: '🎖️',
    rarity: 'uncommon',
    condition: (s) => s.totalInterviews >= 10,
  },
  {
    type: 'fifty_sessions',
    label: 'Centurion',
    description: 'Complete 50 interviews',
    iconEmoji: '⚔️',
    rarity: 'rare',
    condition: (s) => s.totalInterviews >= 50,
  },
  {
    type: 'hundred_sessions',
    label: 'Interview Machine',
    description: 'Complete 100 interviews',
    iconEmoji: '🤖',
    rarity: 'epic',
    condition: (s) => s.totalInterviews >= 100,
  },

  // Streak Milestones
  {
    type: 'streak_3',
    label: 'On Fire',
    description: 'Achieve a 3-day streak',
    iconEmoji: '🔥',
    rarity: 'common',
    condition: (s) => s.longestStreak >= 3,
  },
  {
    type: 'streak_7',
    label: 'Unstoppable',
    description: 'Achieve a 7-day streak',
    iconEmoji: '💪',
    rarity: 'uncommon',
    condition: (s) => s.longestStreak >= 7,
  },
  {
    type: 'streak_30',
    label: 'Iron Will',
    description: 'Achieve a 30-day streak',
    iconEmoji: '🏆',
    rarity: 'epic',
    condition: (s) => s.longestStreak >= 30,
  },
  {
    type: 'streak_100',
    label: 'Legendary Discipline',
    description: 'Achieve a 100-day streak',
    iconEmoji: '👑',
    rarity: 'legendary',
    condition: (s) => s.longestStreak >= 100,
  },

  // Performance
  {
    type: 'perfect_score',
    label: 'Flawless Victory',
    description: 'Score 100% on an interview',
    iconEmoji: '💯',
    rarity: 'rare',
    condition: (s) => s.highestScore >= 100,
  },
  {
    type: 'high_avg',
    label: 'Consistently Excellent',
    description: 'Maintain an average score above 85%',
    iconEmoji: '⭐',
    rarity: 'uncommon',
    condition: (s) => s.averageScore >= 85 && s.totalInterviews >= 5,
  },
  {
    type: 'coding_master',
    label: 'Code Warrior',
    description: 'Achieve 90%+ coding accuracy across 5+ interviews',
    iconEmoji: '💻',
    rarity: 'rare',
    condition: (s) => s.codingAccuracy >= 90 && s.totalInterviews >= 5,
  },

  // Authenticity
  {
    type: 'genuine_speaker',
    label: 'Authentic Voice',
    description: 'Maintain 95%+ authenticity across 5+ interviews',
    iconEmoji: '🎭',
    rarity: 'uncommon',
    condition: (s) => s.averageAuthenticity >= 95 && s.totalInterviews >= 5,
  },
  {
    type: 'no_cheating',
    label: 'Clean Record',
    description: 'Zero cheating flags across 10+ interviews',
    iconEmoji: '🛡️',
    rarity: 'rare',
    condition: (s) => s.averageAuthenticity >= 90 && s.totalInterviews >= 10,
  },

  // Rank
  {
    type: 'top_10',
    label: 'Elite Percentile',
    description: 'Reach the top 10% globally',
    iconEmoji: '🌟',
    rarity: 'epic',
    condition: (s) => s.percentileRank >= 90,
  },
  {
    type: 'top_1',
    label: 'Apex Candidate',
    description: 'Reach the top 1% globally',
    iconEmoji: '⚡',
    rarity: 'legendary',
    condition: (s) => s.percentileRank >= 99,
  },

  // Tier
  {
    type: 'reach_gold',
    label: 'Golden Era',
    description: 'Reach Gold tier',
    iconEmoji: '🥇',
    rarity: 'uncommon',
    condition: (s) => s.eloRank >= 1300,
  },
  {
    type: 'reach_diamond',
    label: 'Diamond Hands',
    description: 'Reach Diamond tier',
    iconEmoji: '💠',
    rarity: 'rare',
    condition: (s) => s.eloRank >= 1700,
  },
  {
    type: 'reach_master',
    label: 'Master Mind',
    description: 'Reach Master tier',
    iconEmoji: '🧠',
    rarity: 'epic',
    condition: (s) => s.eloRank >= 1900,
  },
  {
    type: 'reach_elite',
    label: 'AI Elite',
    description: 'Reach AI Elite tier — the pinnacle',
    iconEmoji: '🏅',
    rarity: 'legendary',
    condition: (s) => s.eloRank >= 2400,
  },

  // XP Milestones
  {
    type: 'xp_1000',
    label: 'Rising Star',
    description: 'Earn 1,000 total XP',
    iconEmoji: '✨',
    rarity: 'common',
    condition: (s) => s.totalXp >= 1000,
  },
  {
    type: 'xp_10000',
    label: 'Knowledge Titan',
    description: 'Earn 10,000 total XP',
    iconEmoji: '🗿',
    rarity: 'rare',
    condition: (s) => s.totalXp >= 10000,
  },
  {
    type: 'xp_50000',
    label: 'Transcendent',
    description: 'Earn 50,000 total XP',
    iconEmoji: '🌌',
    rarity: 'legendary',
    condition: (s) => s.totalXp >= 50000,
  },
];

// ─── Badge Checker ──────────────────────────────────────────────

export function checkNewBadges(stats: CandidateStats, existingBadgeTypes: string[]): BadgeDefinition[] {
  return BADGE_CATALOG.filter(
    badge => !existingBadgeTypes.includes(badge.type) && badge.condition(stats)
  );
}

export function getBadgeByType(type: string): BadgeDefinition | undefined {
  return BADGE_CATALOG.find(b => b.type === type);
}

export const RARITY_COLORS = {
  common: { bg: 'bg-slate-500/10', text: 'text-slate-400', border: 'border-slate-500/20' },
  uncommon: { bg: 'bg-green-500/10', text: 'text-green-400', border: 'border-green-500/20' },
  rare: { bg: 'bg-blue-500/10', text: 'text-blue-400', border: 'border-blue-500/20' },
  epic: { bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/20' },
  legendary: { bg: 'bg-amber-500/10', text: 'text-amber-400', border: 'border-amber-500/20' },
} as const;
