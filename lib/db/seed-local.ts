// ════════════════════════════════════════════════════════════════
// Local Development Seed — Gamification + Enterprise Mock Data
// Populates the memory adapter with realistic demo data
//
// SAFETY: everything in this file is PURE. `generateSeedData()` builds plain
// JavaScript objects and never opens a database connection or writes a row, so
// it cannot contaminate production data. It is therefore deliberately not
// wrapped in the NODE_ENV/ALLOW_DEMO_SEED guard used by `lib/db/seed.ts`
// (`assertDemoSeedAllowed`) — several server components call it at module scope
// and throwing here would break the build.
//
// If a database-writing seeder is ever added to this file, it MUST call
// `assertDemoSeedAllowed()` from `lib/db/seed.ts` first and flag every
// organization it creates with `isDemo: true`.
// ════════════════════════════════════════════════════════════════

import { getTierForElo } from '@/lib/gamification/engine';
import { DEFAULT_ROOM_CONFIG, generateRoomCode } from '@/lib/enterprise/room-config';
import type { RoomConfig } from '@/lib/enterprise/room-config';

// ─── Types ──────────────────────────────────────────────────────

interface SeedProfile {
  id: string; username: string; xp: number; eloRank: number;
  currentStreak: number; longestStreak: number; totalInterviews: number;
  tier: string; percentileRank: number; strongestDomains: string[]; public: boolean;
}
interface SeedLeaderboardEntry {
  id: string; userId: string; username: string; avatarUrl: string | null;
  xp: number; eloRank: number; tier: string; currentStreak: number;
  totalInterviews: number; rankPosition: number; season: string;
}
interface SeedAchievement {
  id: string; userId: string; badgeType: string; badgeLabel: string;
  description: string; iconEmoji: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'; earnedAt: Date;
}

// Enterprise types
interface SeedOrganization {
  id: string; name: string; domain: string | null; logoUrl: string | null;
  plan: string; maxSeats: number; createdAt: Date;
}
interface SeedRecruiterMember {
  id: string; organizationId: string; userId: string; role: string;
  permissions: Record<string, boolean> | null; invitedBy: string | null;
  joinedAt: Date; userName?: string; userEmail?: string;
}
interface SeedRoom {
  id: string; organizationId: string; createdBy: string; name: string;
  roomCode: string; status: string; templateId: string | null;
  roomConfig: RoomConfig | null; maxCandidates: number;
  expiresAt: Date | null; createdAt: Date; updatedAt: Date;
  candidateCount?: number; creatorName?: string;
}
interface SeedRoomCandidate {
  id: string; roomId: string; candidateEmail: string; candidateName: string | null;
  status: string; sessionId: string | null; overallScore: number | null;
  joinedAt: Date | null; completedAt: Date | null; createdAt: Date;
}

// ─── Mock Candidates ────────────────────────────────────────────

const MOCK_CANDIDATES = [
  { name: 'Sarah Chen', username: 'sarahchen', domains: ['System Design', 'Machine Learning'] },
  { name: 'Alex Rivera', username: 'alexrivera', domains: ['Algorithms', 'Data Structures'] },
  { name: 'Priya Sharma', username: 'priyasharma', domains: ['Machine Learning', 'NLP'] },
  { name: 'Marcus Johnson', username: 'marcusj', domains: ['Backend', 'Distributed Systems'] },
  { name: 'Yuki Tanaka', username: 'yukitanaka', domains: ['Frontend', 'React'] },
  { name: 'Olivia Williams', username: 'oliviaw', domains: ['Full Stack', 'DevOps'] },
  { name: 'Raj Patel', username: 'rajpatel', domains: ['Algorithms', 'Competitive Programming'] },
  { name: 'Emma Thompson', username: 'emmat', domains: ['Data Engineering', 'SQL'] },
  { name: 'Carlos Garcia', username: 'carlosg', domains: ['Mobile', 'iOS'] },
  { name: 'Aisha Mohammed', username: 'aisham', domains: ['Security', 'Cryptography'] },
  { name: 'James Park', username: 'jamespark', domains: ['Cloud', 'AWS'] },
  { name: 'Fatima Al-Said', username: 'fatimas', domains: ['Machine Learning', 'Computer Vision'] },
  { name: 'David Kim', username: 'davidkim', domains: ['Backend', 'Microservices'] },
  { name: 'Lena Müller', username: 'lenamuller', domains: ['Frontend', 'TypeScript'] },
  { name: 'Omar Hassan', username: 'omarh', domains: ['System Design', 'Scalability'] },
  { name: 'Sophie Dubois', username: 'sophied', domains: ['Data Science', 'Python'] },
  { name: 'Hiroshi Yamamoto', username: 'hiroshiy', domains: ['Algorithms', 'Graph Theory'] },
  { name: 'Isabella Rossi', username: 'isabellar', domains: ['UX Engineering', 'Accessibility'] },
  { name: 'Wei Zhang', username: 'weizhang', domains: ['Machine Learning', 'Deep Learning'] },
  { name: 'Ana Popov', username: 'anapopov', domains: ['Backend', 'Rust'] },
  { name: 'Michael Brown', username: 'michaelb', domains: ['Full Stack', 'Node.js'] },
  { name: 'Nadia Volkov', username: 'nadiav', domains: ['Data Engineering', 'Spark'] },
  { name: 'Daniel Lee', username: 'daniellee', domains: ['Algorithms', 'Dynamic Programming'] },
  { name: 'Zara Khan', username: 'zarakhan', domains: ['Product Engineering', 'React'] },
  { name: 'Lucas Martin', username: 'lucasm', domains: ['DevOps', 'Kubernetes'] },
];

let _seed = 12345;
function pseudoRandom() {
  const x = Math.sin(_seed++) * 10000;
  return x - Math.floor(x);
}
const BASE_DATE = 1717320000000; // deterministic fixed date

function generateElo(index: number, total: number): number {
  const position = index / total;
  if (position < 0.04) return 2400 + Math.floor(pseudoRandom() * 200);
  if (position < 0.08) return 2100 + Math.floor(pseudoRandom() * 300);
  if (position < 0.15) return 1900 + Math.floor(pseudoRandom() * 200);
  if (position < 0.25) return 1700 + Math.floor(pseudoRandom() * 200);
  if (position < 0.40) return 1500 + Math.floor(pseudoRandom() * 200);
  if (position < 0.60) return 1300 + Math.floor(pseudoRandom() * 200);
  if (position < 0.80) return 1100 + Math.floor(pseudoRandom() * 200);
  return 800 + Math.floor(pseudoRandom() * 300);
}

// ─── Enterprise Seed Data ───────────────────────────────────────

const DEMO_ORG_ID = 'org-interviewai-demo';
const DEMO_RECRUITERS = [
  { id: 'rec-demo', name: 'Demo User', email: 'demo@test.com', role: 'owner' },
  { id: 'rec-david', name: 'David Chen', email: 'david@acmeai.com', role: 'hiring_manager' },
  { id: 'rec-sarah', name: 'Sarah Kim', email: 'sarah@acmeai.com', role: 'senior_recruiter' },
  { id: 'rec-alex', name: 'Alex Rivera', email: 'alex@acmeai.com', role: 'recruiter' },
];

const DEMO_ROOMS: Array<{
  id: string; name: string; code: string; status: string;
  maxCandidates: number; templateId: string | null;
  config: Partial<RoomConfig>; candidates: Array<{ name: string; email: string; status: string; score: number | null }>;
}> = [
  {
    id: 'room-senior-ai', name: 'Senior AI Engineer Interview', code: 'AX7K2P', status: 'active',
    maxCandidates: 15, templateId: 'ml-engineer',
    config: { technicalFocus: 85, questionCount: 6, enableCodingRound: true, numberOfCodingQuestions: 2, telemetryStrictness: 'high', authenticSensitivity: 90 },
    candidates: [
      { name: 'Sarah Chen', email: 'sarah@test.com', status: 'completed', score: 92 },
      { name: 'Priya Sharma', email: 'priya@test.com', status: 'completed', score: 88 },
      { name: 'Wei Zhang', email: 'wei@test.com', status: 'completed', score: 76 },
      { name: 'Fatima Al-Said', email: 'fatima@test.com', status: 'in_progress', score: null },
      { name: 'James Park', email: 'james@test.com', status: 'joined', score: null },
      { name: 'Olivia Williams', email: 'olivia@test.com', status: 'invited', score: null },
      { name: 'Raj Patel', email: 'raj@test.com', status: 'invited', score: null },
      { name: 'David Kim', email: 'david@test.com', status: 'invited', score: null },
    ],
  },
  {
    id: 'room-frontend', name: 'Frontend React Developer', code: 'BM3N9T', status: 'active',
    maxCandidates: 20, templateId: 'frontend-engineer',
    config: { technicalFocus: 70, questionCount: 7, enableCodingRound: true, numberOfCodingQuestions: 2, telemetryStrictness: 'medium' },
    candidates: [
      { name: 'Yuki Tanaka', email: 'yuki@test.com', status: 'completed', score: 95 },
      { name: 'Lena Müller', email: 'lena@test.com', status: 'completed', score: 82 },
      { name: 'Zara Khan', email: 'zara@test.com', status: 'completed', score: 88 },
      { name: 'Isabella Rossi', email: 'isabella@test.com', status: 'completed', score: 91 },
      { name: 'Michael Brown', email: 'michael@test.com', status: 'in_progress', score: null },
      { name: 'Ana Popov', email: 'ana@test.com', status: 'joined', score: null },
      { name: 'Daniel Lee', email: 'daniel@test.com', status: 'invited', score: null },
      { name: 'Carlos Garcia', email: 'carlos@test.com', status: 'invited', score: null },
      { name: 'Emma Thompson', email: 'emma@test.com', status: 'invited', score: null },
      { name: 'Sophie Dubois', email: 'sophie@test.com', status: 'invited', score: null },
      { name: 'Omar Hassan', email: 'omar@test.com', status: 'invited', score: null },
      { name: 'Lucas Martin', email: 'lucas@test.com', status: 'invited', score: null },
    ],
  },
  {
    id: 'room-ml-lead', name: 'ML Platform Lead', code: 'CK8R4W', status: 'paused',
    maxCandidates: 10, templateId: 'ml-engineer',
    config: { technicalFocus: 90, questionCount: 5, enableCodingRound: true, numberOfCodingQuestions: 1, telemetryStrictness: 'high', stressTestIntensity: 60 },
    candidates: [
      { name: 'Priya Sharma', email: 'priya2@test.com', status: 'completed', score: 94 },
      { name: 'Wei Zhang', email: 'wei2@test.com', status: 'completed', score: 87 },
      { name: 'Hiroshi Yamamoto', email: 'hiroshi@test.com', status: 'completed', score: 79 },
      { name: 'Nadia Volkov', email: 'nadia@test.com', status: 'invited', score: null },
      { name: 'Fatima Al-Said', email: 'fatima2@test.com', status: 'invited', score: null },
    ],
  },
  {
    id: 'room-backend', name: 'Backend Microservices', code: 'DQ2L6F', status: 'completed',
    maxCandidates: 15, templateId: 'backend-systems',
    config: { technicalFocus: 80, questionCount: 5, enableCodingRound: true, numberOfCodingQuestions: 1, telemetryStrictness: 'medium', followUpAggressiveness: 70 },
    candidates: [
      { name: 'Marcus Johnson', email: 'marcus@test.com', status: 'completed', score: 96 },
      { name: 'David Kim', email: 'david2@test.com', status: 'completed', score: 91 },
      { name: 'Ana Popov', email: 'ana2@test.com', status: 'completed', score: 85 },
      { name: 'Alex Rivera', email: 'alex@test.com', status: 'completed', score: 78 },
      { name: 'Olivia Williams', email: 'olivia2@test.com', status: 'completed', score: 72 },
      { name: 'James Park', email: 'james2@test.com', status: 'completed', score: 89 },
    ],
  },
  {
    id: 'room-security', name: 'Security Engineer Assessment', code: 'EP5V7H', status: 'active',
    maxCandidates: 8, templateId: null,
    config: { technicalFocus: 75, questionCount: 5, enableCodingRound: true, numberOfCodingQuestions: 1, telemetryStrictness: 'paranoid', antiCheatingLevel: 'maximum', authenticSensitivity: 95, stressTestIntensity: 70 },
    candidates: [
      { name: 'Aisha Mohammed', email: 'aisha@test.com', status: 'completed', score: 93 },
      { name: 'Omar Hassan', email: 'omar2@test.com', status: 'in_progress', score: null },
      { name: 'Daniel Lee', email: 'daniel2@test.com', status: 'joined', score: null },
    ],
  },
  {
    id: 'room-intern', name: 'Data Science Intern', code: 'FN1J3G', status: 'archived',
    maxCandidates: 20, templateId: null,
    config: { technicalFocus: 50, questionCount: 4, enableCodingRound: false, numberOfCodingQuestions: 0, telemetryStrictness: 'low', stressTestIntensity: 10 },
    candidates: Array.from({ length: 20 }, (_, i) => ({
      name: `Intern Candidate ${i + 1}`, email: `intern${i + 1}@test.com`, status: 'completed', score: 50 + Math.floor(pseudoRandom() * 45),
    })),
  },
];

// ─── Generate All Seed Data ─────────────────────────────────────

export function generateSeedData(): {
  profiles: SeedProfile[];
  leaderboard: SeedLeaderboardEntry[];
  achievements: SeedAchievement[];
  organizations: SeedOrganization[];
  recruiterMembers: SeedRecruiterMember[];
  rooms: SeedRoom[];
  roomCandidates: SeedRoomCandidate[];
} {
  _seed = 12345; // Reset seed on every call to ensure deterministic behavior across SSR/hydration

  const profiles: SeedProfile[] = [];
  const leaderboard: SeedLeaderboardEntry[] = [];
  const achievements: SeedAchievement[] = [];
  const total = MOCK_CANDIDATES.length;

  MOCK_CANDIDATES.forEach((candidate, index) => {
    const id = `seed-${candidate.username}`;
    const elo = generateElo(index, total);
    const tier = getTierForElo(elo);
    const interviews = 5 + Math.floor(pseudoRandom() * 95);
    const streak = Math.floor(pseudoRandom() * 30);
    const longestStreak = streak + Math.floor(pseudoRandom() * 20);
    const xp = interviews * (80 + Math.floor(pseudoRandom() * 120));
    const percentile = Math.round(((total - index) / total) * 100);

    profiles.push({
      id, username: candidate.username, xp, eloRank: elo,
      currentStreak: streak, longestStreak, totalInterviews: interviews,
      tier: tier.name, percentileRank: percentile,
      strongestDomains: candidate.domains, public: true,
    });

    leaderboard.push({
      id: `lb-${candidate.username}`, userId: id, username: candidate.username,
      avatarUrl: null, xp, eloRank: elo, tier: tier.name, currentStreak: streak,
      totalInterviews: interviews, rankPosition: index + 1, season: 'S1',
    });

    if (interviews >= 1) achievements.push({ id: `ach-${id}-first`, userId: id, badgeType: 'first_blood', badgeLabel: 'First Blood', description: 'Complete your first interview', iconEmoji: '🩸', rarity: 'common', earnedAt: new Date(BASE_DATE - pseudoRandom() * 90 * 86400000) });
    if (interviews >= 10) achievements.push({ id: `ach-${id}-vet`, userId: id, badgeType: 'ten_sessions', badgeLabel: 'Veteran', description: 'Complete 10 interviews', iconEmoji: '🎖️', rarity: 'uncommon', earnedAt: new Date(BASE_DATE - pseudoRandom() * 60 * 86400000) });
    if (longestStreak >= 7) achievements.push({ id: `ach-${id}-streak7`, userId: id, badgeType: 'streak_7', badgeLabel: 'Unstoppable', description: 'Achieve a 7-day streak', iconEmoji: '💪', rarity: 'uncommon', earnedAt: new Date(BASE_DATE - pseudoRandom() * 30 * 86400000) });
    if (elo >= 1700) achievements.push({ id: `ach-${id}-diamond`, userId: id, badgeType: 'reach_diamond', badgeLabel: 'Diamond Hands', description: 'Reach Diamond tier', iconEmoji: '💠', rarity: 'rare', earnedAt: new Date(BASE_DATE - pseudoRandom() * 14 * 86400000) });
    if (xp >= 10000) achievements.push({ id: `ach-${id}-xp10k`, userId: id, badgeType: 'xp_10000', badgeLabel: 'Knowledge Titan', description: 'Earn 10,000 total XP', iconEmoji: '🗿', rarity: 'rare', earnedAt: new Date(BASE_DATE - pseudoRandom() * 14 * 86400000) });
  });

  leaderboard.sort((a, b) => b.eloRank - a.eloRank);
  leaderboard.forEach((e, i) => { e.rankPosition = i + 1; });

  // Enterprise Seed Data
  const organizations: SeedOrganization[] = [{
    id: DEMO_ORG_ID, name: 'InterviewAI Demo', domain: 'interviewai.demo',
    logoUrl: null, plan: 'enterprise', maxSeats: 25, createdAt: new Date('2026-01-15'),
  }];

  const recruiterMembers: SeedRecruiterMember[] = DEMO_RECRUITERS.map(r => ({
    id: r.id, organizationId: DEMO_ORG_ID, userId: r.id,
    role: r.role, permissions: null, invitedBy: null,
    joinedAt: new Date('2026-02-01'), userName: r.name, userEmail: r.email,
  }));

  const rooms: SeedRoom[] = DEMO_ROOMS.map(r => ({
    id: r.id, organizationId: DEMO_ORG_ID, createdBy: 'rec-demo',
    name: r.name, roomCode: r.code, status: r.status, templateId: r.templateId,
    roomConfig: { ...DEFAULT_ROOM_CONFIG, ...r.config } as RoomConfig,
    maxCandidates: r.maxCandidates, expiresAt: null,
    createdAt: new Date(BASE_DATE - pseudoRandom() * 30 * 86400000),
    updatedAt: new Date(), candidateCount: r.candidates.length,
    creatorName: 'Demo User',
  }));

  const roomCandidates: SeedRoomCandidate[] = DEMO_ROOMS.flatMap(r =>
    r.candidates.map((c, i) => ({
      id: `rc-${r.id}-${i}`, roomId: r.id, candidateEmail: c.email,
      candidateName: c.name, status: c.status, sessionId: null,
      overallScore: c.score, joinedAt: c.status !== 'invited' ? new Date(BASE_DATE - pseudoRandom() * 7 * 86400000) : null,
      completedAt: c.status === 'completed' ? new Date(BASE_DATE - pseudoRandom() * 3 * 86400000) : null,
      createdAt: new Date(BASE_DATE - pseudoRandom() * 14 * 86400000),
    }))
  );

  return { profiles, leaderboard, achievements, organizations, recruiterMembers, rooms, roomCandidates };
}
