// ════════════════════════════════════════════════════════════════
// PostgreSQL / Supabase Database Adapter (Drizzle ORM)
// Production adapter for cloud deployments
// ════════════════════════════════════════════════════════════════

import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../schema';
import { eq, desc, and, sql } from 'drizzle-orm';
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

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
console.log("POSTGRES ADAPTER INIT - connectionString:", connectionString ? connectionString.replace(/:[^:@]+@/, ':***@') : 'EMPTY');

// Prevent initializing multiple connections in development due to hot reloading
const globalForDb = globalThis as unknown as {
  conn: postgres.Sql | undefined;
};

const conn = globalForDb.conn ?? postgres(connectionString, { prepare: false });
if (process.env.NODE_ENV !== 'production') globalForDb.conn = conn;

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
    const query = db.select().from(schema.interviewSessions).where(eq(schema.interviewSessions.candidateId, candidateId));
    const res = limit ? await (query as any).limit(limit) : await query;
    return res as unknown as InterviewSessionData[];
  }

  async getRecentCompleted(limit = 10): Promise<InterviewSessionData[]> {
    const res = await db.select().from(schema.interviewSessions)
      .where(eq(schema.interviewSessions.status, 'completed'))
      .orderBy(desc(schema.interviewSessions.completedAt))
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
    const records = await db.select().from(schema.behavioralTelemetry).where(eq(schema.behavioralTelemetry.sessionId, sessionId)).orderBy(schema.behavioralTelemetry.timestamp);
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
    const res = await db.select().from(schema.profiles)
      .orderBy(desc(schema.profiles.eloRank))
      .limit(limit);
    return (res as any[]).map((p, idx) => ({
      id: p.id,
      userId: p.id,
      username: p.username,
      avatarUrl: null,
      xp: p.xp,
      eloRank: p.eloRank,
      tier: 'Bronze',
      currentStreak: p.currentStreak,
      totalInterviews: 0,
      rankPosition: idx + 1,
    })) as LeaderboardEntryData[];
  }

  async getRank(userId: string): Promise<number> {
    const all = await db.select({ id: schema.profiles.id }).from(schema.profiles).orderBy(desc(schema.profiles.eloRank));
    const index = all.findIndex(p => p.id === userId);
    return index >= 0 ? index + 1 : -1;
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
    // For Postgres, attempt update then insert
    if (data.userId) {
      const existing = await db.select().from(schema.leaderboards)
        .where(eq(schema.leaderboards.candidateId, data.userId))
        .limit(1);
      if (existing[0]) {
        const res = await db.update(schema.leaderboards)
          .set(data as any)
          .where(eq(schema.leaderboards.candidateId, data.userId))
          .returning();
        return res[0] as unknown as LeaderboardEntryData;
      }
    }
    const res = await db.insert(schema.leaderboards).values({
      candidateId: data.userId,
      season: data.season || 'S1',
      tier: data.tier || 'Bronze',
      rankPosition: data.rankPosition || 0,
    } as any).returning();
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
    const res = await db.insert(schema.organizationMembers).values({
      organizationId: data.organizationId,
      userId: data.userId,
      role: data.role || 'recruiter',
      permissions: data.permissions || null,
    } as any).returning();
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
    const res = await db.update(schema.interviewRooms).set(data as any).where(eq(schema.interviewRooms.id, id)).returning();
    return res[0] as unknown as RoomData;
  }

  async archive(id: string): Promise<void> {
    await db.update(schema.interviewRooms).set({ status: 'archived' }).where(eq(schema.interviewRooms.id, id));
  }

  async delete(id: string): Promise<void> {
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
    const res = await db.insert(schema.roomCandidates).values(data as any).returning();
    return res[0] as unknown as RoomCandidateData;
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

  async getNotesByCandidate(candidateId: string): Promise<RecruiterNoteData[]> {
    const res = await db.select().from(schema.recruiterNotes).where(eq(schema.recruiterNotes.candidateId, candidateId));
    return (res as any[]).map(r => ({ ...r, type: 'general' })) as RecruiterNoteData[];
  }

  async addNote(data: Partial<RecruiterNoteData>): Promise<RecruiterNoteData> {
    const res = await db.insert(schema.recruiterNotes).values(data as any).returning();
    return { ...res[0], type: 'general' } as unknown as RecruiterNoteData;
  }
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
