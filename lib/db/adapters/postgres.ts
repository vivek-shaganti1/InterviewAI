// ════════════════════════════════════════════════════════════════
// PostgreSQL / Supabase Database Adapter (Drizzle ORM)
// Production adapter for cloud deployments
// ════════════════════════════════════════════════════════════════

import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { POOL_OPTIONS } from '../pool-config';
import * as schema from '../schema';
import { eq, desc, asc, and, or, sql } from 'drizzle-orm';
import {
  IDatabaseAdapter,
  IUserRepository,
  IInterviewRepository,
  ILeaderboardRepository,
  IAchievementRepository,
  UserData,
  ProfileData,
  InterviewSessionData,
  EvaluationReportData,
  TelemetryData,
  CodingSubmissionData,
  AchievementData,
  LeaderboardEntryData,
} from '../interfaces/database.interface';
import { getTierForElo } from '@/lib/gamification/engine';

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';

// The connection string is never logged: it carries host, user and database,
// and one slip in a redaction regex leaks the password with it.
//
// In production an unusable connection string is fatal — failing at import is
// far better than every query failing later with an opaque error. In
// development it is left to fail lazily, because ~58 modules import this file
// directly and a local build without DATABASE_URL must still be possible.
if (!connectionString || connectionString.includes('placeholder')) {
  const message =
    'Postgres adapter loaded without a usable DATABASE_URL/POSTGRES_URL. ' +
    'Set a real connection string, or set DB_PROVIDER=memory for local development.';
  if (process.env.NODE_ENV === 'production') throw new Error(message);
  console.warn(`[DB] ${message}`);
}

// Prevent initializing multiple connections in development due to hot reloading
const globalForDb = globalThis as unknown as {
  conn: postgres.Sql | undefined;
};

const conn = globalForDb.conn ?? postgres(connectionString, POOL_OPTIONS);
// Cache in every environment, not just development. Each serverless instance
// has its own globalThis, so this does not leak across requests — but without
// it the two modules that build a pool each created their OWN pool in
// production, doubling the connections consumed against Supabase's budget.
globalForDb.conn = conn;

export const db = drizzle(conn, { schema });

// ─── User Repository ────────────────────────────────────────────

class PostgresUserRepository implements IUserRepository {
  async findById(id: string): Promise<UserData | null> {
    const res = await db.select().from(schema.users).where(eq(schema.users.id, id)).limit(1);
    return (res[0] as unknown as UserData) || null;
  }

  async findByEmail(email: string): Promise<UserData | null> {
    const res = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
    return (res[0] as unknown as UserData) || null;
  }

  async create(data: Partial<UserData>): Promise<UserData> {
    const res = await db.insert(schema.users).values(data as any).returning();
    return res[0] as unknown as UserData;
  }

  async getProfile(id: string): Promise<ProfileData | null> {
    const res = await db.select().from(schema.profiles).where(eq(schema.profiles.id, id)).limit(1);
    if (!res[0]) return null;
    const row = res[0] as any;
    return {
      ...row,
      totalInterviews: row.totalInterviews || 0,
      tier: row.tier || 'Bronze',
      percentileRank: row.percentileRank || 50,
      strongestDomains: row.strongestDomains || [],
    } as ProfileData;
  }

  async getProfileByUsername(username: string): Promise<ProfileData | null> {
    const res = await db.select().from(schema.profiles).where(eq(schema.profiles.username, username)).limit(1);
    if (!res[0]) return null;
    const row = res[0] as any;
    return {
      ...row,
      totalInterviews: row.totalInterviews || 0,
      tier: row.tier || 'Bronze',
      percentileRank: row.percentileRank || 50,
      strongestDomains: row.strongestDomains || [],
    } as ProfileData;
  }

  async createProfile(data: Partial<ProfileData>): Promise<ProfileData> {
    const res = await db.insert(schema.profiles).values(data as any).returning();
    return res[0] as unknown as ProfileData;
  }

  async updateProfile(id: string, data: Partial<ProfileData>): Promise<ProfileData> {
    const res = await db.update(schema.profiles).set(data as any).where(eq(schema.profiles.id, id)).returning();
    return res[0] as unknown as ProfileData;
  }
}

// ─── Interview Repository ───────────────────────────────────────

class PostgresInterviewRepository implements IInterviewRepository {
  async findById(id: string): Promise<InterviewSessionData | null> {
    const res = await db.select().from(schema.interviewSessions).where(eq(schema.interviewSessions.id, id)).limit(1);
    return (res[0] as unknown as InterviewSessionData) || null;
  }

  async create(data: Partial<InterviewSessionData>): Promise<InterviewSessionData> {
    const res = await db.insert(schema.interviewSessions).values(data as any).returning();
    return res[0] as unknown as InterviewSessionData;
  }

  async update(id: string, data: Partial<InterviewSessionData>): Promise<InterviewSessionData> {
    const res = await db.update(schema.interviewSessions).set(data as any).where(eq(schema.interviewSessions.id, id)).returning();
    return res[0] as unknown as InterviewSessionData;
  }

  async findByCandidate(candidateId: string, limit?: number): Promise<InterviewSessionData[]> {
    // started_at is nullable (scheduled sessions). Postgres orders DESC as NULLS
    // FIRST by default, which would make a never-started session look like the
    // most recent one, so NULLS LAST is required; created_at is the tiebreak.
    const query = db.select().from(schema.interviewSessions)
      .where(eq(schema.interviewSessions.candidateId, candidateId))
      .orderBy(
        sql`${schema.interviewSessions.startedAt} DESC NULLS LAST`,
        desc(schema.interviewSessions.createdAt),
      );
    const res = limit ? await query.limit(limit) : await query;
    return res as unknown as InterviewSessionData[];
  }

  async getRecentCompleted(limit = 10): Promise<InterviewSessionData[]> {
    const res = await db.select().from(schema.interviewSessions)
      .where(eq(schema.interviewSessions.status, 'completed'))
      .orderBy(
        sql`${schema.interviewSessions.completedAt} DESC NULLS LAST`,
        desc(schema.interviewSessions.createdAt),
      )
      .limit(limit);
    return res as unknown as InterviewSessionData[];
  }

  async createEvaluation(data: Partial<EvaluationReportData>): Promise<EvaluationReportData> {
    const res = await db.insert(schema.evaluationReports).values(data as any).returning();
    return res[0] as unknown as EvaluationReportData;
  }

  async createTelemetry(data: Partial<TelemetryData>): Promise<TelemetryData> {
    const res = await db.insert(schema.behavioralTelemetry).values(data as any).returning();
    return res[0] as unknown as TelemetryData;
  }

  async getTelemetry(sessionId: string): Promise<TelemetryData[]> {
    const records = await db.select().from(schema.behavioralTelemetry).where(eq(schema.behavioralTelemetry.sessionId, sessionId)).orderBy(asc(schema.behavioralTelemetry.timestamp));
    return records as TelemetryData[];
  }

  async createConsensus(data: any): Promise<any> {
    const res = await db.insert(schema.agentConsensusLogs).values(data).returning();
    return res[0];
  }

  async createCodingSubmission(data: Partial<CodingSubmissionData>): Promise<CodingSubmissionData> {
    const res = await db.insert(schema.codingAttempts).values(data as any).returning();
    return res[0] as unknown as CodingSubmissionData;
  }
}

// ─── Leaderboard Repository ─────────────────────────────────────

class PostgresLeaderboardRepository implements ILeaderboardRepository {
  async getTopCandidates(limit: number): Promise<LeaderboardEntryData[]> {
    const res = await db.select({
      id: schema.profiles.id,
      username: schema.profiles.username,
      xp: schema.profiles.xp,
      eloRank: schema.profiles.eloRank,
      currentStreak: schema.profiles.currentStreak,
      avatarUrl: schema.users.avatarUrl,
      tier: schema.leaderboards.tier,
      totalInterviews: sql<number>`(
        SELECT count(*)::int FROM ${schema.interviewSessions}
        WHERE ${schema.interviewSessions.candidateId} = ${schema.profiles.id}
          AND ${schema.interviewSessions.status} = 'completed'
      )`,
    })
      .from(schema.profiles)
      .leftJoin(schema.users, eq(schema.users.id, schema.profiles.id))
      .leftJoin(schema.leaderboards, eq(schema.leaderboards.candidateId, schema.profiles.id))
      .orderBy(desc(schema.profiles.eloRank))
      .limit(limit);

    return res.map((p, idx) => ({
      id: p.id,
      userId: p.id,
      username: p.username,
      avatarUrl: p.avatarUrl ?? null,
      xp: p.xp,
      eloRank: p.eloRank,
      // Prefer the persisted tier; fall back to the ELO->tier mapping rather
      // than hardcoding 'Bronze' for everyone.
      tier: p.tier ?? getTierForElo(p.eloRank).name,
      currentStreak: p.currentStreak,
      totalInterviews: Number(p.totalInterviews ?? 0),
      rankPosition: idx + 1,
    })) as LeaderboardEntryData[];
  }

  async getRank(userId: string): Promise<number> {
    // Counted in SQL — the previous implementation fetched every profile id and
    // scanned it in JS.
    const res = await db.select({
      rank: sql<number>`(
        count(*) FILTER (
          WHERE ${schema.profiles.eloRank} > (
            SELECT p.elo_rank FROM ${schema.profiles} p WHERE p.id = ${userId}
          )
        )::int + 1
      )`,
      found: sql<number>`count(*) FILTER (WHERE ${schema.profiles.id} = ${userId})::int`,
    }).from(schema.profiles);

    if (!res[0] || Number(res[0].found) === 0) return -1;
    return Number(res[0].rank);
  }

  async getLeaderboardByTier(tier: string, limit = 50): Promise<LeaderboardEntryData[]> {
    // Filter leaderboards table by tier
    const res = await db.select().from(schema.leaderboards)
      .where(eq(schema.leaderboards.tier, tier))
      .limit(limit);
    return res as unknown as LeaderboardEntryData[];
  }

  async getWeeklyLeaders(limit = 20): Promise<LeaderboardEntryData[]> {
    return this.getTopCandidates(limit);
  }

  async getMonthlyLeaders(limit = 20): Promise<LeaderboardEntryData[]> {
    return this.getTopCandidates(limit);
  }

  async upsertEntry(data: Partial<LeaderboardEntryData>): Promise<LeaderboardEntryData> {
    if (!data.userId) throw new Error('upsertEntry requires userId (leaderboards.candidate_id)');
    const season = data.season || 'S1';
    const tier = data.tier || 'Bronze';
    const rankPosition = data.rankPosition ?? 0;

    // Single atomic statement. The previous select-then-insert raced under
    // READ COMMITTED and produced duplicate rows per candidate/season.
    const res = await db.insert(schema.leaderboards).values({
      candidateId: data.userId,
      season,
      tier,
      rankPosition,
    } as any).onConflictDoUpdate({
      target: [schema.leaderboards.candidateId, schema.leaderboards.season],
      set: { tier, rankPosition, updatedAt: new Date() },
    }).returning();

    return res[0] as unknown as LeaderboardEntryData;
  }
}

// ─── Achievement Repository ─────────────────────────────────────

class PostgresAchievementRepository implements IAchievementRepository {
  async getByUser(userId: string): Promise<AchievementData[]> {
    const res = await db.select().from(schema.achievements)
      .where(eq(schema.achievements.candidateId, userId));
    return (res as any[]).map(a => ({
      id: a.id,
      userId: a.candidateId,
      badgeType: a.badgeType,
      badgeLabel: a.badgeType,
      description: '',
      iconEmoji: '🏅',
      rarity: 'common' as const,
      earnedAt: a.earnedAt,
    }));
  }

  async grant(data: Partial<AchievementData>): Promise<AchievementData> {
    const res = await db.insert(schema.achievements).values({
      candidateId: data.userId,
      badgeType: data.badgeType,
    } as any).returning();
    return {
      id: res[0].id,
      userId: data.userId || '',
      badgeType: data.badgeType || '',
      badgeLabel: data.badgeLabel || '',
      description: data.description || '',
      iconEmoji: data.iconEmoji || '🏅',
      rarity: data.rarity || 'common',
      earnedAt: res[0].earnedAt,
    };
  }

  async hasAchievement(userId: string, badgeType: string): Promise<boolean> {
    const res = await db.select().from(schema.achievements)
      .where(and(eq(schema.achievements.candidateId, userId), eq(schema.achievements.badgeType, badgeType)))
      .limit(1);
    return res.length > 0;
  }
}

// ─── Enterprise Repositories ──────────────────────────────────────

import {
  IOrganizationRepository,
  IRoomRepository,
  OrganizationData,
  RecruiterMemberData,
  RoomData,
  RoomCandidateData,
  RoomTemplateData,
  RecruiterNoteData,
} from '../interfaces/database.interface';

class PostgresOrganizationRepository implements IOrganizationRepository {
  async findById(id: string): Promise<OrganizationData | null> {
    const res = await db.select().from(schema.organizations).where(eq(schema.organizations.id, id)).limit(1);
    return (res[0] as unknown as OrganizationData) || null;
  }

  async create(data: Partial<OrganizationData>): Promise<OrganizationData> {
    const res = await db.insert(schema.organizations).values(data as any).returning();
    return res[0] as unknown as OrganizationData;
  }

  async update(id: string, data: Partial<OrganizationData>): Promise<OrganizationData> {
    const res = await db.update(schema.organizations).set(data as any).where(eq(schema.organizations.id, id)).returning();
    return res[0] as unknown as OrganizationData;
  }

  async getMembers(orgId: string): Promise<RecruiterMemberData[]> {
    const res = await db.select({
      id: schema.organizationMembers.id,
      organizationId: schema.organizationMembers.organizationId,
      userId: schema.organizationMembers.userId,
      role: schema.organizationMembers.role,
      permissions: schema.organizationMembers.permissions,
      createdAt: schema.organizationMembers.createdAt,
      userEmail: schema.users.email,
      userName: schema.users.fullName,
    })
    .from(schema.organizationMembers)
    .leftJoin(schema.users, eq(schema.organizationMembers.userId, schema.users.id))
    .where(eq(schema.organizationMembers.organizationId, orgId));

    return res.map(row => ({
      ...row,
      invitedBy: null,
      joinedAt: row.createdAt,
    })) as RecruiterMemberData[];
  }

  async addMember(data: Partial<RecruiterMemberData>): Promise<RecruiterMemberData> {
    if (!data.organizationId || !data.userId) {
      throw new Error('addMember requires organizationId and userId');
    }
    const role = data.role || 'recruiter';
    const permissions = data.permissions || null;

    // Idempotent: re-inviting an existing member updates their role instead of
    // creating a duplicate membership row.
    const res = await db.insert(schema.organizationMembers).values({
      organizationId: data.organizationId,
      userId: data.userId,
      role,
      permissions,
    } as any).onConflictDoUpdate({
      target: [schema.organizationMembers.organizationId, schema.organizationMembers.userId],
      set: { role, permissions },
    }).returning();
    return { ...res[0], joinedAt: res[0].createdAt } as unknown as RecruiterMemberData;
  }

  async removeMember(orgId: string, userId: string): Promise<void> {
    await db.delete(schema.organizationMembers)
      .where(and(eq(schema.organizationMembers.organizationId, orgId), eq(schema.organizationMembers.userId, userId)));
  }

  async updateMemberRole(orgId: string, userId: string, role: string): Promise<RecruiterMemberData> {
    const res = await db.update(schema.organizationMembers)
      .set({ role })
      .where(and(eq(schema.organizationMembers.organizationId, orgId), eq(schema.organizationMembers.userId, userId)))
      .returning();
    return { ...res[0], joinedAt: res[0].createdAt } as unknown as RecruiterMemberData;
  }
}

class PostgresRoomRepository implements IRoomRepository {
  async getActiveCandidateCount(roomId: string): Promise<number> {
    const res = await db.select({
      count: sql<number>`count(${schema.roomCandidates.id})::int`
    })
    .from(schema.roomCandidates)
    .where(and(
      eq(schema.roomCandidates.roomId, roomId),
      sql`${schema.roomCandidates.status} NOT IN ('expired', 'cancelled', 'archived', 'rejected')`
    ));
    return res[0]?.count || 0;
  }

  async findById(id: string): Promise<RoomData | null> {
    const res = await db.select().from(schema.interviewRooms).where(eq(schema.interviewRooms.id, id)).limit(1);
    if (res.length === 0) return null;
    const count = await this.getActiveCandidateCount(id);
    return {
      ...(res[0] as unknown as RoomData),
      candidateCount: count
    };
  }

  async findByCode(code: string): Promise<RoomData | null> {
    const res = await db.select().from(schema.interviewRooms).where(eq(schema.interviewRooms.roomCode, code)).limit(1);
    if (res.length === 0) return null;
    const count = await this.getActiveCandidateCount(res[0].id);
    return {
      ...(res[0] as unknown as RoomData),
      candidateCount: count
    };
  }

  async findByOrganization(orgId: string, status?: string): Promise<RoomData[]> {
    const sq = db.select({
      roomId: schema.roomCandidates.roomId,
      count: sql<number>`count(${schema.roomCandidates.id})::int`.as("count")
    })
    .from(schema.roomCandidates)
    .where(sql`${schema.roomCandidates.status} NOT IN ('expired', 'cancelled', 'archived', 'rejected')`)
    .groupBy(schema.roomCandidates.roomId)
    .as("sq");

    let whereClause = eq(schema.interviewRooms.organizationId, orgId);
    if (status) {
      whereClause = and(whereClause, eq(schema.interviewRooms.status, status)) as any;
    }

    const query = db.select({
      id: schema.interviewRooms.id,
      organizationId: schema.interviewRooms.organizationId,
      createdBy: schema.interviewRooms.createdBy,
      name: schema.interviewRooms.name,
      roomCode: schema.interviewRooms.roomCode,
      status: schema.interviewRooms.status,
      templateId: schema.interviewRooms.templateId,
      roomConfig: schema.interviewRooms.roomConfig,
      maxCandidates: schema.interviewRooms.maxCandidates,
      expiresAt: schema.interviewRooms.expiresAt,
      createdAt: schema.interviewRooms.createdAt,
      updatedAt: schema.interviewRooms.updatedAt,
      candidateCount: sql<number>`COALESCE(${sq.count}, 0)`
    })
    .from(schema.interviewRooms)
    .leftJoin(sq, eq(schema.interviewRooms.id, sq.roomId))
    .where(whereClause);

    const res = await query;
    return res.map(row => ({
      ...row,
      candidateCount: row.candidateCount
    })) as unknown as RoomData[];
  }

  async create(data: Partial<RoomData>): Promise<RoomData> {
    const res = await db.insert(schema.interviewRooms).values(data as any).returning();
    return res[0] as unknown as RoomData;
  }

  async update(id: string, data: Partial<RoomData>): Promise<RoomData> {
    const res = await db.update(schema.interviewRooms)
      .set({ ...(data as any), updatedAt: new Date() })
      .where(eq(schema.interviewRooms.id, id))
      .returning();
    return res[0] as unknown as RoomData;
  }

  async archive(id: string): Promise<void> {
    await db.update(schema.interviewRooms)
      .set({ status: 'archived', updatedAt: new Date() })
      .where(eq(schema.interviewRooms.id, id));
  }

  async delete(id: string): Promise<void> {
    // Child rows (room_candidates, candidate_invitations, session_recordings)
    // are removed by ON DELETE CASCADE / SET NULL, added in the
    // 0004_indexes_constraints_cascades migration. Before that migration this
    // statement always failed with a foreign key violation once a room had any
    // candidate.
    await db.delete(schema.interviewRooms).where(eq(schema.interviewRooms.id, id));
  }

  async getCandidates(roomId: string): Promise<any[]> {
    const res = await db.select({
      id: schema.roomCandidates.id,
      roomId: schema.roomCandidates.roomId,
      candidateEmail: schema.roomCandidates.candidateEmail,
      candidateName: schema.roomCandidates.candidateName,
      status: schema.roomCandidates.status,
      pipelineStatus: schema.roomCandidates.pipelineStatus,
      sessionId: schema.roomCandidates.sessionId,
      overallScore: schema.roomCandidates.overallScore,
      joinedAt: schema.roomCandidates.joinedAt,
      completedAt: schema.roomCandidates.completedAt,
      createdAt: schema.roomCandidates.createdAt,
      openedAt: schema.roomCandidates.openedAt,
      deliveredAt: schema.roomCandidates.deliveredAt,
      bouncedAt: schema.roomCandidates.bouncedAt,
      emailLogMetadata: schema.emailLogs.metadata,
      emailLogStatus: schema.emailLogs.deliveryStatus,
      emailLogId: schema.emailLogs.id,
      candidateId: schema.candidates.id,
    })
    .from(schema.roomCandidates)
    .leftJoin(schema.emailLogs, eq(schema.roomCandidates.candidateEmail, schema.emailLogs.recipient))
    .leftJoin(schema.candidates, eq(schema.roomCandidates.candidateEmail, schema.candidates.email))
    .where(eq(schema.roomCandidates.roomId, roomId));

    // De-duplicate if multiple logs exist (keep the latest or failure/bounced status)
    const uniqueMap = new Map<string, any>();
    for (const row of res) {
      const existing = uniqueMap.get(row.id);
      if (!existing) {
        uniqueMap.set(row.id, row);
      } else {
        if (row.emailLogMetadata && (!existing.emailLogMetadata || row.emailLogStatus === 'bounced' || row.emailLogStatus === 'failed')) {
          uniqueMap.set(row.id, row);
        }
      }
    }
    return Array.from(uniqueMap.values());
  }

  async addCandidate(data: Partial<RoomCandidateData>): Promise<RoomCandidateData> {
    if (!data.roomId || !data.candidateEmail) {
      throw new Error('addCandidate requires roomId and candidateEmail');
    }

    // Upsert against the case-insensitive unique index
    // room_candidates_room_email_uq. Drizzle's onConflictDoUpdate can
    // only name plain columns, so the conflict target is written out in SQL.
    const rows = await db.execute(sql`
      INSERT INTO ${schema.roomCandidates}
        (room_id, candidate_email, candidate_name, status, pipeline_status, session_id, overall_score)
      VALUES (
        ${data.roomId},
        ${data.candidateEmail},
        ${data.candidateName ?? null},
        ${data.status ?? 'invited'},
        ${data.pipelineStatus ?? 'applied'},
        ${data.sessionId ?? null},
        ${data.overallScore ?? null}
      )
      ON CONFLICT (room_id, lower(candidate_email)) DO UPDATE SET
        candidate_name = COALESCE(EXCLUDED.candidate_name, room_candidates.candidate_name),
        status         = EXCLUDED.status,
        pipeline_status = EXCLUDED.pipeline_status,
        session_id     = COALESCE(EXCLUDED.session_id, room_candidates.session_id),
        overall_score  = COALESCE(EXCLUDED.overall_score, room_candidates.overall_score)
      RETURNING *
    `);

    // Raw SQL comes back with the database's snake_case column names, so the
    // row is mapped onto the DTO explicitly rather than cast.
    const row = (rows as unknown as any[])[0];
    return {
      id: row.id,
      roomId: row.room_id,
      candidateEmail: row.candidate_email,
      candidateName: row.candidate_name,
      status: row.status,
      pipelineStatus: row.pipeline_status,
      sessionId: row.session_id,
      overallScore: row.overall_score,
      joinedAt: row.joined_at,
      completedAt: row.completed_at,
      createdAt: row.created_at,
    };
  }

  async updateCandidateStatus(id: string, status: string, data?: Partial<RoomCandidateData>): Promise<RoomCandidateData> {
    const res = await db.update(schema.roomCandidates).set({ status, ...data } as any).where(eq(schema.roomCandidates.id, id)).returning();
    return res[0] as unknown as RoomCandidateData;
  }

  async getTemplates(orgId: string): Promise<RoomTemplateData[]> {
    const res = await db.select().from(schema.roomTemplates).where(eq(schema.roomTemplates.organizationId, orgId));
    return res as unknown as RoomTemplateData[];
  }

  async createTemplate(data: Partial<RoomTemplateData>): Promise<RoomTemplateData> {
    const res = await db.insert(schema.roomTemplates).values(data as any).returning();
    return res[0] as unknown as RoomTemplateData;
  }

  /**
   * Callers hold different kinds of id (a room_candidates.id from the pipeline
   * views, an interview_sessions.id from the replay view), so a note is matched
   * on any of the three columns it could have been filed under.
   */
  async getNotesByCandidate(subjectId: string): Promise<RecruiterNoteData[]> {
    const res = await db.select().from(schema.recruiterNotes)
      .where(or(
        eq(schema.recruiterNotes.subjectId, subjectId),
        eq(schema.recruiterNotes.candidateId, subjectId),
        eq(schema.recruiterNotes.sessionId, subjectId),
      ))
      .orderBy(desc(schema.recruiterNotes.createdAt));
    return (res as any[]).map(rowToNote);
  }

  async addNote(data: Partial<RecruiterNoteData>): Promise<RecruiterNoteData> {
    const subjectId = data.candidateId ?? data.sessionId ?? null;
    if (!subjectId) {
      throw new Error('addNote requires candidateId (room_candidates.id) or sessionId');
    }
    if (!data.content) throw new Error('addNote requires content');

    // Only write the typed foreign keys when the referenced row really exists —
    // callers historically passed a session id under `candidateId`, which is a
    // FK to room_candidates and blew up on insert. subject_id has no FK and
    // always records exactly what the caller passed, so the note is findable
    // either way.
    let candidateId = data.candidateId ?? null;
    let sessionId = data.sessionId ?? null;
    let organizationId = data.organizationId ?? null;

    if (candidateId) {
      const rc = await db.select({
        id: schema.roomCandidates.id,
        sessionId: schema.roomCandidates.sessionId,
        organizationId: schema.interviewRooms.organizationId,
      })
        .from(schema.roomCandidates)
        .leftJoin(schema.interviewRooms, eq(schema.roomCandidates.roomId, schema.interviewRooms.id))
        .where(eq(schema.roomCandidates.id, candidateId))
        .limit(1);

      if (rc[0]) {
        sessionId = sessionId ?? rc[0].sessionId;
        organizationId = organizationId ?? rc[0].organizationId;
      } else {
        // Not a room candidate — treat the id as a session id instead.
        sessionId = sessionId ?? candidateId;
        candidateId = null;
      }
    }

    if (sessionId) {
      const sess = await db.select({
        id: schema.interviewSessions.id,
        organizationId: schema.interviewSessions.organizationId,
      })
        .from(schema.interviewSessions)
        .where(eq(schema.interviewSessions.id, sessionId))
        .limit(1);

      if (sess[0]) organizationId = organizationId ?? sess[0].organizationId;
      else sessionId = null;
    }

    const tags = data.tags ?? (data.type ? [data.type] : null);

    const res = await db.insert(schema.recruiterNotes).values({
      organizationId,
      subjectId,
      candidateId,
      sessionId,
      authorId: data.recruiterId ?? null,
      authorName: data.authorName ?? null,
      authorInitials: data.authorInitials ?? null,
      content: data.content,
      videoTimestamp: data.timestamp ?? null,
      tags,
    }).returning();

    return rowToNote(res[0]);
  }
}

// Maps a recruiter_notes row onto the RecruiterNoteData DTO the UI consumes.
function rowToNote(row: any): RecruiterNoteData {
  const tags: string[] | null = Array.isArray(row.tags) ? row.tags : null;
  return {
    id: row.id,
    candidateId: row.candidateId ?? row.subjectId ?? null,
    sessionId: row.sessionId ?? null,
    organizationId: row.organizationId ?? null,
    recruiterId: row.authorId ?? '',
    content: row.content,
    timestamp: row.videoTimestamp ?? null,
    type: tags?.[0] ?? 'general',
    tags,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    authorName: row.authorName ?? null,
    authorInitials: row.authorInitials ?? null,
  };
}

// ─── Export Adapter ─────────────────────────────────────────────

export const postgresAdapter: IDatabaseAdapter = {
  users: new PostgresUserRepository(),
  interviews: new PostgresInterviewRepository(),
  leaderboards: new PostgresLeaderboardRepository(),
  achievements: new PostgresAchievementRepository(),
  organizations: new PostgresOrganizationRepository(),
  rooms: new PostgresRoomRepository(),
};
