// ════════════════════════════════════════════════════════════════
// In-Memory Database Adapter
// Zero-dependency adapter for local development & testing
// ════════════════════════════════════════════════════════════════

import {
  IDatabaseAdapter,
  IUserRepository,
  IInterviewRepository,
  ILeaderboardRepository,
  IAchievementRepository,
  IOrganizationRepository,
  IRoomRepository,
  UserData,
  ProfileData,
  InterviewSessionData,
  EvaluationReportData,
  TelemetryData,
  CodingSubmissionData,
  AchievementData,
  LeaderboardEntryData,
  OrganizationData,
  RecruiterMemberData,
  RoomData,
  RoomTemplateData,
  RoomCandidateData,
} from '../interfaces/database.interface';

// ─── In-Memory Stores ───────────────────────────────────────────

const usersStore: UserData[] = [];
const profilesStore: ProfileData[] = [];
const interviewsStore: InterviewSessionData[] = [];
const evaluationsStore: EvaluationReportData[] = [];
const telemetryStore: TelemetryData[] = [];
const codingStore: CodingSubmissionData[] = [];
const achievementsStore: AchievementData[] = [];
const leaderboardStore: LeaderboardEntryData[] = [];
const organizationsStore: OrganizationData[] = [];
const recruiterMembersStore: RecruiterMemberData[] = [];
const roomsStore: RoomData[] = [];
const roomTemplatesStore: RoomTemplateData[] = [];
const roomCandidatesStore: RoomCandidateData[] = [];
import type { RecruiterNoteData } from '../interfaces/database.interface';
const recruiterNotesStore: RecruiterNoteData[] = [];

// ─── User Repository ────────────────────────────────────────────

class MemoryUserRepository implements IUserRepository {
  async findById(id: string): Promise<UserData | null> {
    return usersStore.find(u => u.id === id) || null;
  }
  async findByEmail(email: string): Promise<UserData | null> {
    return usersStore.find(u => u.email === email) || null;
  }
  async create(data: Partial<UserData>): Promise<UserData> {
    const u: UserData = {
      id: data.id || crypto.randomUUID(), email: data.email || '',
      fullName: data.fullName || null, role: data.role || 'candidate',
      organizationId: data.organizationId || null, createdAt: data.createdAt || new Date(),
    };
    usersStore.push(u); return u;
  }
  async getProfile(id: string): Promise<ProfileData | null> {
    return profilesStore.find(p => p.id === id) || null;
  }
  async getProfileByUsername(username: string): Promise<ProfileData | null> {
    return profilesStore.find(p => p.username === username) || null;
  }
  async createProfile(data: Partial<ProfileData>): Promise<ProfileData> {
    const p: ProfileData = {
      id: data.id || crypto.randomUUID(), username: data.username || `user_${Date.now()}`,
      avatarUrl: data.avatarUrl || null, xp: data.xp || 0, eloRank: data.eloRank || 1000,
      currentStreak: data.currentStreak || 0, longestStreak: data.longestStreak || 0,
      totalInterviews: data.totalInterviews || 0, tier: data.tier || 'Bronze',
      percentileRank: data.percentileRank || 50, strongestDomains: data.strongestDomains || [],
      public: data.public ?? true, createdAt: new Date(), updatedAt: new Date(),
    };
    profilesStore.push(p); return p;
  }
  async updateProfile(id: string, data: Partial<ProfileData>): Promise<ProfileData> {
    const p = profilesStore.find(x => x.id === id);
    if (!p) return this.createProfile({ id, ...data });
    Object.assign(p, data, { updatedAt: new Date() }); return p;
  }
}

// ─── Interview Repository ───────────────────────────────────────

class MemoryInterviewRepository implements IInterviewRepository {
  async findById(id: string) { return interviewsStore.find(i => i.id === id) || null; }
  async create(data: Partial<InterviewSessionData>) {
    const s: InterviewSessionData = {
      id: data.id || crypto.randomUUID(), candidateId: data.candidateId || '',
      recruiterId: data.recruiterId || null, organizationId: data.organizationId || null,
      status: data.status || 'scheduled', roleAppliedFor: data.roleAppliedFor || '',
      startedAt: data.startedAt || null, completedAt: data.completedAt || null,
      overallScore: data.overallScore ?? null, hiringDecision: data.hiringDecision || null,
    };
    interviewsStore.push(s); return s;
  }
  async update(id: string, data: Partial<InterviewSessionData>) {
    const s = interviewsStore.find(i => i.id === id);
    if (s) Object.assign(s, data); return s as InterviewSessionData;
  }
  async findByCandidate(candidateId: string, limit?: number) {
    // Same ordering contract as Postgres: most recently started first, with
    // never-started (startedAt === null) sessions last.
    const r = interviewsStore
      .filter(i => i.candidateId === candidateId)
      .sort((a, b) => (b.startedAt?.getTime() ?? -Infinity) - (a.startedAt?.getTime() ?? -Infinity));
    return limit ? r.slice(0, limit) : r;
  }
  async getRecentCompleted(limit = 10) {
    return interviewsStore.filter(i => i.status === 'completed')
      .sort((a, b) => (b.completedAt?.getTime() || 0) - (a.completedAt?.getTime() || 0)).slice(0, limit);
  }
  async createEvaluation(data: Partial<EvaluationReportData>) {
    const r: EvaluationReportData = {
      id: data.id || crypto.randomUUID(), sessionId: data.sessionId || '',
      question: data.question || '', answer: data.answer || '',
      technicalScore: data.technicalScore || 0, communicationScore: data.communicationScore || 0,
      architectureScore: data.architectureScore || 0, authenticityScore: data.authenticityScore || 0,
      suspiciousClaims: data.suspiciousClaims || [], strengths: data.strengths || [],
      weaknesses: data.weaknesses || [], 
      expectedRubric: data.expectedRubric || null,
      evidence: data.evidence || null,
      createdAt: data.createdAt || new Date(),
    };
    evaluationsStore.push(r); return r;
  }
  async createTelemetry(data: Partial<TelemetryData>) {
    const t: TelemetryData = {
      id: data.id || crypto.randomUUID(), sessionId: data.sessionId || '',
      timestamp: data.timestamp || new Date(), focusScore: data.focusScore || 0,
      stressLevel: data.stressLevel || 'LOW', cheatingRisk: data.cheatingRisk || 'NONE',
      readingSuspicion: data.readingSuspicion ?? false,
      eyeContact: data.eyeContact || null, fatigueLevel: data.fatigueLevel || null,
    };
    telemetryStore.push(t); return t;
  }
  async getTelemetry(sessionId: string) {
    return telemetryStore.filter(t => t.sessionId === sessionId).sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }
  async createConsensus(data: any) { return { id: crypto.randomUUID(), ...data }; }
  async createCodingSubmission(data: Partial<CodingSubmissionData>) {
    const s: CodingSubmissionData = {
      id: data.id || crypto.randomUUID(), sessionId: data.sessionId || '',
      language: data.language || '', code: data.code || '',
      executionOutput: data.executionOutput || null, timeComplexity: data.timeComplexity || null,
      spaceComplexity: data.spaceComplexity || null, passedEdgeCases: data.passedEdgeCases ?? null,
      createdAt: data.createdAt || new Date(),
    };
    codingStore.push(s); return s;
  }
}

// ─── Leaderboard Repository ─────────────────────────────────────

class MemoryLeaderboardRepository implements ILeaderboardRepository {
  async getTopCandidates(limit: number) {
    return [...leaderboardStore].sort((a, b) => b.eloRank - a.eloRank).slice(0, limit)
      .map((e, i) => ({ ...e, rankPosition: i + 1 }));
  }
  async getRank(userId: string) {
    const s = [...leaderboardStore].sort((a, b) => b.eloRank - a.eloRank);
    const i = s.findIndex(e => e.userId === userId); return i >= 0 ? i + 1 : -1;
  }
  async getLeaderboardByTier(tier: string, limit = 50) {
    return leaderboardStore.filter(e => e.tier === tier).sort((a, b) => b.eloRank - a.eloRank)
      .slice(0, limit).map((e, i) => ({ ...e, rankPosition: i + 1 }));
  }
  async getWeeklyLeaders(limit = 20) {
    return [...leaderboardStore].sort((a, b) => b.xp - a.xp).slice(0, limit)
      .map((e, i) => ({ ...e, rankPosition: i + 1 }));
  }
  async getMonthlyLeaders(limit = 20) {
    return [...leaderboardStore].sort((a, b) => b.eloRank - a.eloRank).slice(0, limit)
      .map((e, i) => ({ ...e, rankPosition: i + 1 }));
  }
  async upsertEntry(data: Partial<LeaderboardEntryData>) {
    // Keyed on (userId, season) to match the leaderboards unique constraint.
    const season = data.season || 'S1';
    const ex = leaderboardStore.find(e => e.userId === data.userId && (e.season || 'S1') === season);
    if (ex) { Object.assign(ex, data); return ex; }
    const e: LeaderboardEntryData = {
      id: data.id || crypto.randomUUID(), userId: data.userId || '', username: data.username || '',
      avatarUrl: data.avatarUrl || null, xp: data.xp || 0, eloRank: data.eloRank || 1000,
      tier: data.tier || 'Bronze', currentStreak: data.currentStreak || 0,
      totalInterviews: data.totalInterviews || 0, rankPosition: data.rankPosition || 0, season,
    };
    leaderboardStore.push(e); return e;
  }
}

// ─── Achievement Repository ─────────────────────────────────────

class MemoryAchievementRepository implements IAchievementRepository {
  async getByUser(userId: string) { return achievementsStore.filter(a => a.userId === userId); }
  async grant(data: Partial<AchievementData>) {
    const a: AchievementData = {
      id: data.id || crypto.randomUUID(), userId: data.userId || '',
      badgeType: data.badgeType || '', badgeLabel: data.badgeLabel || '',
      description: data.description || '', iconEmoji: data.iconEmoji || '🏅',
      rarity: data.rarity || 'common', earnedAt: data.earnedAt || new Date(),
    };
    achievementsStore.push(a); return a;
  }
  async hasAchievement(userId: string, badgeType: string) {
    return achievementsStore.some(a => a.userId === userId && a.badgeType === badgeType);
  }
}

// ─── Organization Repository ────────────────────────────────────

class MemoryOrganizationRepository implements IOrganizationRepository {
  async findById(id: string) { return organizationsStore.find(o => o.id === id) || null; }
  async create(data: Partial<OrganizationData>) {
    const o: OrganizationData = {
      id: data.id || crypto.randomUUID(), name: data.name || '',
      domain: data.domain || null, logoUrl: data.logoUrl || null,
      plan: data.plan || 'pro', maxSeats: data.maxSeats || 10,
      createdAt: data.createdAt || new Date(),
    };
    organizationsStore.push(o); return o;
  }
  async update(id: string, data: Partial<OrganizationData>) {
    const o = organizationsStore.find(x => x.id === id);
    if (o) Object.assign(o, data); return o as OrganizationData;
  }
  async getMembers(orgId: string) {
    return recruiterMembersStore.filter(m => m.organizationId === orgId);
  }
  async addMember(data: Partial<RecruiterMemberData>) {
    const m: RecruiterMemberData = {
      id: data.id || crypto.randomUUID(), organizationId: data.organizationId || '',
      userId: data.userId || '', role: data.role || 'recruiter',
      permissions: data.permissions || null, invitedBy: data.invitedBy || null,
      joinedAt: data.joinedAt || new Date(), userName: data.userName, userEmail: data.userEmail,
    };
    recruiterMembersStore.push(m); return m;
  }
  async removeMember(orgId: string, userId: string) {
    const i = recruiterMembersStore.findIndex(m => m.organizationId === orgId && m.userId === userId);
    if (i >= 0) recruiterMembersStore.splice(i, 1);
  }
  async updateMemberRole(orgId: string, userId: string, role: string) {
    const m = recruiterMembersStore.find(x => x.organizationId === orgId && x.userId === userId);
    if (m) m.role = role; return m as RecruiterMemberData;
  }
}

// ─── Room Repository ────────────────────────────────────────────

class MemoryRoomRepository implements IRoomRepository {
  async findById(id: string) {
    const r = roomsStore.find(r => r.id === id);
    if (!r) return null;
    const count = roomCandidatesStore.filter(c => c.roomId === r.id && !['expired', 'cancelled', 'archived', 'rejected'].includes(c.status)).length;
    return { ...r, candidateCount: count };
  }

  async findByCode(code: string) {
    const r = roomsStore.find(r => r.roomCode === code);
    if (!r) return null;
    const count = roomCandidatesStore.filter(c => c.roomId === r.id && !['expired', 'cancelled', 'archived', 'rejected'].includes(c.status)).length;
    return { ...r, candidateCount: count };
  }

  async findByOrganization(orgId: string, status?: string) {
    let results = roomsStore.filter(r => r.organizationId === orgId);
    if (status) results = results.filter(r => r.status === status);
    return results.map(r => ({
      ...r,
      candidateCount: roomCandidatesStore.filter(c => c.roomId === r.id && !['expired', 'cancelled', 'archived', 'rejected'].includes(c.status)).length,
    }));
  }
  async create(data: Partial<RoomData>) {
    const r: RoomData = {
      id: data.id || crypto.randomUUID(), organizationId: data.organizationId || '',
      createdBy: data.createdBy || '', name: data.name || '',
      roomCode: data.roomCode || '', status: data.status || 'active',
      templateId: data.templateId || null, roomConfig: data.roomConfig || null,
      maxCandidates: data.maxCandidates || 20, expiresAt: data.expiresAt || null,
      createdAt: data.createdAt || new Date(), updatedAt: data.updatedAt || new Date(),
    };
    roomsStore.push(r); return r;
  }
  async update(id: string, data: Partial<RoomData>) {
    const r = roomsStore.find(x => x.id === id);
    if (r) Object.assign(r, data, { updatedAt: new Date() }); return r as RoomData;
  }
  async archive(id: string) {
    const r = roomsStore.find(x => x.id === id);
    if (r) { r.status = 'archived'; r.updatedAt = new Date(); }
  }
  async delete(id: string) {
    const i = roomsStore.findIndex(r => r.id === id);
    if (i >= 0) roomsStore.splice(i, 1);
    // Also cleanup candidates/notes
    const cIds = roomCandidatesStore.filter(c => c.roomId === id).map(c => c.id);
    cIds.forEach(cid => {
      const idx = roomCandidatesStore.findIndex(c => c.id === cid);
      if (idx >= 0) roomCandidatesStore.splice(idx, 1);
    });
  }
  async getCandidates(roomId: string) {
    const list = roomCandidatesStore.filter(c => c.roomId === roomId);
    return list.map(c => {
      const u = usersStore.find(x => x.email === c.candidateEmail);
      return {
        ...c,
        candidateId: u ? u.id : null
      };
    });
  }
  async addCandidate(data: Partial<RoomCandidateData>) {
    const c: RoomCandidateData = {
      id: data.id || crypto.randomUUID(), roomId: data.roomId || '',
      candidateEmail: data.candidateEmail || '', candidateName: data.candidateName || null,
      status: data.status || 'invited', sessionId: data.sessionId || null,
      overallScore: data.overallScore || null, joinedAt: data.joinedAt || null,
      completedAt: data.completedAt || null, createdAt: data.createdAt || new Date(),
      pipelineStatus: data.pipelineStatus || 'applied',
    };
    roomCandidatesStore.push(c); return c;
  }
  async updateCandidateStatus(id: string, status: string, data?: Partial<RoomCandidateData>) {
    const c = roomCandidatesStore.find(x => x.id === id);
    if (c) { c.status = status; if (data) Object.assign(c, data); }
    return c as RoomCandidateData;
  }
  async getTemplates(orgId: string) {
    return roomTemplatesStore.filter(t => t.organizationId === orgId);
  }
  async createTemplate(data: Partial<RoomTemplateData>) {
    const t: RoomTemplateData = {
      id: data.id || crypto.randomUUID(), organizationId: data.organizationId || '',
      name: data.name || '', description: data.description || null,
      icon: data.icon || '📋', roomConfig: data.roomConfig || ({} as any),
      createdBy: data.createdBy || null, createdAt: data.createdAt || new Date(),
    };
    roomTemplatesStore.push(t); return t;
  }
  // Mirrors the Postgres adapter: a note is matched on either the
  // room_candidates id or the interview_sessions id it was filed under.
  async getNotesByCandidate(subjectId: string) {
    return recruiterNotesStore
      .filter(n => n.candidateId === subjectId || n.sessionId === subjectId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
  async addNote(data: Partial<RecruiterNoteData>) {
    const subjectId = data.candidateId ?? data.sessionId ?? null;
    if (!subjectId) {
      throw new Error('addNote requires candidateId (room_candidates.id) or sessionId');
    }
    if (!data.content) throw new Error('addNote requires content');

    const tags = data.tags ?? (data.type ? [data.type] : null);
    const n: RecruiterNoteData = {
      id: data.id || crypto.randomUUID(),
      candidateId: data.candidateId ?? subjectId,
      sessionId: data.sessionId ?? null,
      organizationId: data.organizationId ?? null,
      recruiterId: data.recruiterId || '',
      content: data.content,
      timestamp: data.timestamp ?? null,
      type: tags?.[0] ?? 'general',
      tags,
      createdAt: data.createdAt || new Date(),
      updatedAt: new Date(),
      authorName: data.authorName ?? null,
      authorInitials: data.authorInitials ?? null,
    };
    recruiterNotesStore.push(n); return n;
  }
}

// ─── Export Adapter ─────────────────────────────────────────────

export const memoryAdapter: IDatabaseAdapter = {
  users: new MemoryUserRepository(),
  interviews: new MemoryInterviewRepository(),
  leaderboards: new MemoryLeaderboardRepository(),
  achievements: new MemoryAchievementRepository(),
  organizations: new MemoryOrganizationRepository(),
  rooms: new MemoryRoomRepository(),
};

export const _stores = {
  users: usersStore, profiles: profilesStore, interviews: interviewsStore,
  evaluations: evaluationsStore, telemetry: telemetryStore, coding: codingStore,
  achievements: achievementsStore, leaderboard: leaderboardStore,
  organizations: organizationsStore, recruiterMembers: recruiterMembersStore,
  rooms: roomsStore, roomTemplates: roomTemplatesStore, roomCandidates: roomCandidatesStore,
};
