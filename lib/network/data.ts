// ════════════════════════════════════════════════════════════════
// Talent network — server-side data layer
// ════════════════════════════════════════════════════════════════
//
// Server-only: imports the Drizzle client. Never import from a client component.
//
// Data model mapping
//   auth user ──(id)──────────────▶ users ──(id)──▶ profiles (username, public, xp, streaks)
//   auth user ──(lower(email))────▶ candidates (one row per organization that invited them)
//   candidates ──(candidate_id)───▶ interview_sessions (completed ones = participation)
//   interview_sessions ──(session_id)──▶ room_candidates ──▶ interview_rooms (room name)
//
// PRIVACY: the queries below select only ids, role, room name and timestamps
// from interview_sessions. overall_score, hiring_decision and integrity_status
// are never read here, so they cannot reach a page, a stat or a badge.

import { and, asc, eq, inArray, isNotNull, or, sql } from 'drizzle-orm';
import { db } from '@/lib/db/adapters/postgres';
import {
  candidates,
  interviewRooms,
  interviewSessions,
  profiles,
  roomCandidates,
  users,
} from '@/lib/db/schema';
import { createClient } from '@/utils/supabase/server';
import { activeDays, computeStreaks, computeXP, levelForXP } from '@/lib/gamification/engine';
import { deriveAchievements, type EarnedAchievement } from '@/lib/gamification/badges';
import { baseUsername, isValidUsername, randomUsername, usernameCandidates } from './username';

// ─── Types ──────────────────────────────────────────────────────

export interface Viewer {
  id: string;
  email: string;
  emailConfirmed: boolean;
}

export interface NetworkProfile {
  id: string;
  username: string;
  public: boolean;
  createdAt: Date;
}

export interface CompletedInterview {
  sessionId: string;
  role: string;
  roomName: string | null;
  completedAt: Date;
}

export interface ParticipationStats {
  interviewsCompleted: number;
  activeDays: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDay: string | null;
  xp: number;
  xpBreakdown: ReturnType<typeof computeXP>;
  level: ReturnType<typeof levelForXP>;
  achievements: EarnedAchievement[];
}

export interface LeaderboardRow {
  rank: number;
  username: string;
  xp: number;
  level: number;
  interviewsCompleted: number;
  currentStreak: number;
  longestStreak: number;
  isViewer: boolean;
}

export type LeaderboardSort = 'xp' | 'streak';

// ─── Shared helpers ─────────────────────────────────────────────

/** A session counts as completed when it has a completion time or a terminal status. */
const isCompletedSession = or(
  isNotNull(interviewSessions.completedAt),
  inArray(interviewSessions.status, ['completed', 'reviewed']),
);

/** Best available completion time for a completed session. */
const completedAtExpr = sql<Date>`coalesce(${interviewSessions.completedAt}, ${interviewSessions.startedAt}, ${interviewSessions.createdAt})`.mapWith(
  interviewSessions.createdAt,
);

const emailMatches = (email: string) => sql`lower(${candidates.email}) = lower(${email})`;

export function computeParticipationStats(completedAt: Date[], now: Date = new Date()): ParticipationStats {
  const streaks = computeStreaks(completedAt, now);
  const xpBreakdown = computeXP(completedAt);
  return {
    interviewsCompleted: completedAt.length,
    activeDays: activeDays(completedAt).length,
    currentStreak: streaks.currentStreak,
    longestStreak: streaks.longestStreak,
    lastActiveDay: streaks.lastActiveDay,
    xp: xpBreakdown.total,
    xpBreakdown,
    level: levelForXP(xpBreakdown.total),
    achievements: deriveAchievements(completedAt),
  };
}

// ─── Viewer ─────────────────────────────────────────────────────

/** The signed-in Supabase user, or null. Uses getUser() (server-verified), not getSession(). */
export async function getViewer(): Promise<Viewer | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  const user = data?.user;
  if (error || !user || !user.email) return null;
  return {
    id: user.id,
    email: user.email,
    // Interviews are linked by email, so only a verified address may claim them.
    emailConfirmed: Boolean(user.email_confirmed_at),
  };
}

// ─── Profile ────────────────────────────────────────────────────

/**
 * Fetch the viewer's profile, creating it on first visit. New profiles are
 * private: `public` is set to false explicitly because the column defaults to
 * true in the database. Returns null when there is no `users` row yet (the
 * profiles.id foreign key needs one; it is written at sign-in).
 */
export async function getOrCreateProfile(viewer: Viewer): Promise<NetworkProfile | null> {
  const existing = await findProfileById(viewer.id);
  if (existing) return existing;

  const [userRow] = await db
    .select({ id: users.id, fullName: users.fullName, email: users.email })
    .from(users)
    .where(eq(users.id, viewer.id))
    .limit(1);
  if (!userRow) return null;

  const base = baseUsername(userRow.fullName, userRow.email || viewer.email);
  const attempts = [...usernameCandidates(base), randomUsername(base), randomUsername(base)];

  for (const username of attempts) {
    const inserted = await db
      .insert(profiles)
      .values({ id: viewer.id, username, public: false })
      .onConflictDoNothing()
      .returning({ id: profiles.id });
    if (inserted.length > 0) break;
    // Either the username is taken, or a concurrent request created our row.
    const raced = await findProfileById(viewer.id);
    if (raced) return raced;
  }

  return findProfileById(viewer.id);
}

async function findProfileById(id: string): Promise<NetworkProfile | null> {
  const [row] = await db
    .select({ id: profiles.id, username: profiles.username, public: profiles.public, createdAt: profiles.createdAt })
    .from(profiles)
    .where(eq(profiles.id, id))
    .limit(1);
  return row ?? null;
}

export async function setProfileVisibility(profileId: string, isPublic: boolean): Promise<void> {
  await db
    .update(profiles)
    .set({ public: isPublic, updatedAt: new Date() })
    .where(eq(profiles.id, profileId));
}

export type RenameResult = { ok: true; username: string } | { ok: false; error: string };

export async function renameProfile(profileId: string, requested: string): Promise<RenameResult> {
  const username = requested.trim().toLowerCase();
  if (!isValidUsername(username)) {
    return {
      ok: false,
      error: 'Use 3–24 characters: lowercase letters, numbers, - or _, starting and ending with a letter or number.',
    };
  }
  try {
    const updated = await db
      .update(profiles)
      .set({ username, updatedAt: new Date() })
      .where(eq(profiles.id, profileId))
      .returning({ username: profiles.username });
    if (updated.length === 0) return { ok: false, error: 'Profile not found.' };
    return { ok: true, username };
  } catch (err) {
    // 23505 = unique_violation on profiles_username_unique.
    const code = (err as { code?: string; cause?: { code?: string } })?.code
      ?? (err as { cause?: { code?: string } })?.cause?.code;
    if (code === '23505') return { ok: false, error: 'That username is taken.' };
    throw err;
  }
}

// ─── Participation (the viewer's own records) ───────────────────

/** Completed interviews for an email address, newest first. No scores, decisions or flags. */
export async function getCompletedInterviews(email: string): Promise<CompletedInterview[]> {
  const rows = await db
    .select({
      sessionId: interviewSessions.id,
      role: interviewSessions.roleAppliedFor,
      roomName: interviewRooms.name,
      completedAt: completedAtExpr,
    })
    .from(interviewSessions)
    .innerJoin(candidates, eq(candidates.id, interviewSessions.candidateId))
    .leftJoin(roomCandidates, eq(roomCandidates.sessionId, interviewSessions.id))
    .leftJoin(interviewRooms, eq(interviewRooms.id, roomCandidates.roomId))
    .where(and(emailMatches(email), isCompletedSession))
    .orderBy(sql`${completedAtExpr} desc`);

  // A session could in principle be linked from more than one room row.
  const seen = new Set<string>();
  const out: CompletedInterview[] = [];
  for (const r of rows) {
    if (seen.has(r.sessionId)) continue;
    seen.add(r.sessionId);
    out.push({ sessionId: r.sessionId, role: r.role, roomName: r.roomName, completedAt: new Date(r.completedAt) });
  }
  return out;
}

/**
 * Keep the stored profile columns in step with the recomputed values. The
 * stats are always derived from source records, so this is idempotent; it
 * only writes when something changed. elo_rank is left alone (no skill rating).
 */
export async function syncProfileStats(profileId: string, stats: ParticipationStats): Promise<void> {
  await db
    .update(profiles)
    .set({
      xp: stats.xp,
      currentStreak: stats.currentStreak,
      longestStreak: stats.longestStreak,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(profiles.id, profileId),
        or(
          sql`${profiles.xp} <> ${stats.xp}`,
          sql`${profiles.currentStreak} <> ${stats.currentStreak}`,
          sql`${profiles.longestStreak} <> ${stats.longestStreak}`,
        ),
      ),
    );
}

// ─── Public profiles & leaderboard ──────────────────────────────

interface PublicEntry {
  id: string;
  username: string;
  createdAt: Date;
  stats: ParticipationStats;
}

/**
 * Every public profile with live-computed participation stats. Only rows with
 * public = true are read; emails are used solely as a join key and never returned.
 */
async function loadPublicEntries(): Promise<PublicEntry[]> {
  const rows = await db
    .select({
      id: profiles.id,
      username: profiles.username,
      createdAt: profiles.createdAt,
      sessionId: interviewSessions.id,
      completedAt: completedAtExpr,
    })
    .from(profiles)
    .innerJoin(users, eq(users.id, profiles.id))
    .leftJoin(candidates, sql`lower(${candidates.email}) = lower(${users.email})`)
    .leftJoin(interviewSessions, and(eq(interviewSessions.candidateId, candidates.id), isCompletedSession))
    .where(eq(profiles.public, true))
    .orderBy(asc(profiles.id));

  const byId = new Map<string, { id: string; username: string; createdAt: Date; sessions: Map<string, Date> }>();
  for (const r of rows) {
    let entry = byId.get(r.id);
    if (!entry) {
      entry = { id: r.id, username: r.username, createdAt: r.createdAt, sessions: new Map() };
      byId.set(r.id, entry);
    }
    if (r.sessionId && r.completedAt) entry.sessions.set(r.sessionId, new Date(r.completedAt));
  }

  const now = new Date();
  return [...byId.values()].map(e => ({
    id: e.id,
    username: e.username,
    createdAt: e.createdAt,
    stats: computeParticipationStats([...e.sessions.values()], now),
  }));
}

function rankEntries(entries: PublicEntry[], sort: LeaderboardSort): PublicEntry[] {
  return [...entries].sort((a, b) => {
    if (sort === 'streak') {
      return (
        b.stats.currentStreak - a.stats.currentStreak ||
        b.stats.longestStreak - a.stats.longestStreak ||
        b.stats.xp - a.stats.xp ||
        a.username.localeCompare(b.username)
      );
    }
    return (
      b.stats.xp - a.stats.xp ||
      b.stats.currentStreak - a.stats.currentStreak ||
      b.stats.longestStreak - a.stats.longestStreak ||
      a.username.localeCompare(b.username)
    );
  });
}

export const LEADERBOARD_PAGE_SIZE = 50;

export async function getLeaderboardPage(opts: {
  page: number;
  sort: LeaderboardSort;
  viewerId?: string | null;
}): Promise<{
  rows: LeaderboardRow[];
  total: number;
  page: number;
  pageCount: number;
  viewerRank: number | null;
}> {
  const ranked = rankEntries(await loadPublicEntries(), opts.sort);
  const total = ranked.length;
  const pageCount = Math.max(1, Math.ceil(total / LEADERBOARD_PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(opts.page) || 1), pageCount);
  const start = (page - 1) * LEADERBOARD_PAGE_SIZE;

  const viewerIndex = opts.viewerId ? ranked.findIndex(e => e.id === opts.viewerId) : -1;

  const rows = ranked.slice(start, start + LEADERBOARD_PAGE_SIZE).map((e, i) => ({
    rank: start + i + 1,
    username: e.username,
    xp: e.stats.xp,
    level: e.stats.level.level,
    interviewsCompleted: e.stats.interviewsCompleted,
    currentStreak: e.stats.currentStreak,
    longestStreak: e.stats.longestStreak,
    isViewer: e.id === opts.viewerId,
  }));

  return { rows, total, page, pageCount, viewerRank: viewerIndex >= 0 ? viewerIndex + 1 : null };
}

export interface PublicProfileView {
  username: string;
  memberSince: Date;
  stats: ParticipationStats;
  rank: number | null;
  totalPublic: number;
}

/** A public profile by username, or null if it does not exist or is private. */
export async function getPublicProfileByUsername(username: string): Promise<PublicProfileView | null> {
  const normalized = username.trim().toLowerCase();
  if (normalized.length === 0 || normalized.length > 64) return null;
  const all = rankEntries(await loadPublicEntries(), 'xp');
  const index = all.findIndex(e => e.username.toLowerCase() === normalized);
  if (index < 0) return null;
  const e = all[index];
  return { username: e.username, memberSince: e.createdAt, stats: e.stats, rank: index + 1, totalPublic: all.length };
}

/** Username of a public profile by id, or null if it does not exist or is private. */
export async function getPublicUsernameById(id: string): Promise<string | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  const [row] = await db
    .select({ username: profiles.username })
    .from(profiles)
    .where(and(eq(profiles.id, id), eq(profiles.public, true)))
    .limit(1);
  return row?.username ?? null;
}
