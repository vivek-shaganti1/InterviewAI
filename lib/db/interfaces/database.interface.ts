// ════════════════════════════════════════════════════════════════
// Database Abstraction Layer — Type Definitions & Interfaces
// AI Interview Intelligence Platform
// ════════════════════════════════════════════════════════════════

import type { RoomConfig } from '@/lib/enterprise/room-config';

// ─── Data Transfer Objects ──────────────────────────────────────

export interface UserData {
  id: string;
  email: string;
  fullName: string | null;
  role: string;
  organizationId: string | null;
  createdAt: Date;
}

export interface ProfileData {
  id: string;
  username: string;
  avatarUrl?: string | null;
  xp: number;
  eloRank: number;
  currentStreak: number;
  longestStreak: number;
  totalInterviews: number;
  tier: string;
  percentileRank: number;
  strongestDomains: string[];
  public: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface InterviewSessionData {
  id: string;
  candidateId: string;
  recruiterId?: string | null;
  organizationId?: string | null;
  status: string;
  roleAppliedFor: string;
  startedAt: Date | null;
  completedAt: Date | null;
  overallScore: number | null;
  hiringDecision?: string | null;
  /** Orchestration state machine position, e.g. 'INTRODUCTION'. */
  state?: string | null;
  /** 'GOOD' | 'FLAGGED' — set by the proctoring/integrity pipeline. */
  integrityStatus?: string | null;
  /** Model build used to run the session, for reproducibility. */
  modelVersion?: string | null;
  /** Always populated; stable tiebreak when startedAt is NULL. */
  createdAt?: Date;
}

export interface EvaluationReportData {
  id: string;
  sessionId: string;
  question: string;
  answer: string;
  technicalScore: number;
  communicationScore: number;
  architectureScore: number;
  authenticityScore: number;
  suspiciousClaims?: string[];
  strengths?: string[];
  weaknesses?: string[];
  expectedRubric?: string | null;
  evidence?: any | null;
  createdAt: Date;
}

export interface TelemetryData {
  id: string;
  sessionId: string;
  timestamp: Date;
  focusScore: number;
  stressLevel: string;
  cheatingRisk: string;
  readingSuspicion: boolean;
  eyeContact?: string | null;
  fatigueLevel?: string | null;
}

export interface CodingSubmissionData {
  id: string;
  sessionId: string;
  language: string;
  code: string;
  executionOutput?: string | null;
  timeComplexity?: string | null;
  spaceComplexity?: string | null;
  passedEdgeCases?: boolean | null;
  createdAt: Date;
}

export interface AchievementData {
  id: string;
  userId: string;
  badgeType: string;
  badgeLabel: string;
  description: string;
  iconEmoji: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
  earnedAt: Date;
}

export interface LeaderboardEntryData {
  id: string;
  userId: string;
  username: string;
  avatarUrl?: string | null;
  xp: number;
  eloRank: number;
  tier: string;
  currentStreak: number;
  totalInterviews: number;
  rankPosition: number;
  season?: string;
}

// ─── Enterprise DTOs ────────────────────────────────────────────

export interface OrganizationData {
  id: string;
  name: string;
  domain: string | null;
  logoUrl: string | null;
  plan: string;
  maxSeats: number;
  createdAt: Date;
}

export interface RecruiterMemberData {
  id: string;
  organizationId: string;
  userId: string;
  role: string; // 'recruiter' | 'senior_recruiter' | 'hiring_manager' | 'org_admin' | 'super_admin'
  permissions: Record<string, boolean> | null;
  invitedBy: string | null;
  joinedAt: Date;
  // Joined fields
  userName?: string;
  userEmail?: string;
}

export interface RoomData {
  id: string;
  organizationId: string;
  createdBy: string;
  name: string;
  roomCode: string;
  status: string; // 'active' | 'paused' | 'completed' | 'archived'
  templateId: string | null;
  roomConfig: RoomConfig | null;
  maxCandidates: number;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  // Computed/joined fields
  candidateCount?: number;
  creatorName?: string;
}

export interface RoomTemplateData {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  icon: string;
  roomConfig: RoomConfig;
  createdBy: string | null;
  createdAt: Date;
}

export interface RoomCandidateData {
  id: string;
  roomId: string;
  candidateEmail: string;
  candidateName: string | null;
  status: string; // 'invited' | 'joined' | 'in_progress' | 'completed' | 'expired'
  pipelineStatus: string; // 'applied' | 'screening' | 'scheduled' | 'interview_in_progress' | 'technical_review' | 'behavioral_review' | 'team_review' | 'shortlisted' | 'offered' | 'hired' | 'rejected'
  sessionId: string | null;
  overallScore: number | null;
  joinedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  candidateId?: string | null;
}

export interface RecruiterNoteData {
  id: string;
  /**
   * The subject of the note. Callers may pass either a `room_candidates.id` or
   * an `interview_sessions.id`; the adapter resolves which real column to write
   * (`recruiter_notes.candidate_id` vs `recruiter_notes.session_id`) and reads
   * match on either. Optional so callers can pass `sessionId` instead.
   */
  candidateId?: string | null;
  /** `interview_sessions.id` — preferred over candidateId for session-scoped notes. */
  sessionId?: string | null;
  /** `users.id` of the author. Persisted as `recruiter_notes.author_id`. */
  recruiterId: string;
  /**
   * Owning organization. Optional: when omitted the adapter derives it from the
   * resolved session/room-candidate. Pass it explicitly when you have it.
   */
  organizationId?: string | null;
  content: string;
  timestamp: number | null; // For video timestamp linking
  type: string; // 'general' | 'technical' | 'behavioral' | 'flag'
  /** Raw `recruiter_notes.tags` jsonb array. `type` is stored as tags[0]. */
  tags?: string[] | null;
  createdAt: Date;
  updatedAt?: Date;
  authorName?: string | null;
  authorInitials?: string | null;
}

// ─── Repository Interfaces ──────────────────────────────────────

export interface IUserRepository {
  findById(id: string): Promise<UserData | null>;
  findByEmail(email: string): Promise<UserData | null>;
  create(data: Partial<UserData>): Promise<UserData>;

  getProfile(id: string): Promise<ProfileData | null>;
  getProfileByUsername(username: string): Promise<ProfileData | null>;
  updateProfile(id: string, data: Partial<ProfileData>): Promise<ProfileData>;
  createProfile(data: Partial<ProfileData>): Promise<ProfileData>;
}

export interface IInterviewRepository {
  findById(id: string): Promise<InterviewSessionData | null>;
  create(data: Partial<InterviewSessionData>): Promise<InterviewSessionData>;
  update(id: string, data: Partial<InterviewSessionData>): Promise<InterviewSessionData>;
  findByCandidate(candidateId: string, limit?: number): Promise<InterviewSessionData[]>;
  getRecentCompleted(limit?: number): Promise<InterviewSessionData[]>;
  createEvaluation(data: Partial<EvaluationReportData>): Promise<EvaluationReportData>;
  createTelemetry(data: Partial<TelemetryData>): Promise<TelemetryData>;
  getTelemetry(sessionId: string): Promise<TelemetryData[]>;
  createConsensus(data: any): Promise<any>;
  createCodingSubmission(data: Partial<CodingSubmissionData>): Promise<CodingSubmissionData>;
}

export interface ILeaderboardRepository {
  getTopCandidates(limit: number, season?: string): Promise<LeaderboardEntryData[]>;
  getRank(userId: string): Promise<number>;
  getLeaderboardByTier(tier: string, limit?: number): Promise<LeaderboardEntryData[]>;
  getWeeklyLeaders(limit?: number): Promise<LeaderboardEntryData[]>;
  getMonthlyLeaders(limit?: number): Promise<LeaderboardEntryData[]>;
  upsertEntry(data: Partial<LeaderboardEntryData>): Promise<LeaderboardEntryData>;
}

export interface IAchievementRepository {
  getByUser(userId: string): Promise<AchievementData[]>;
  grant(data: Partial<AchievementData>): Promise<AchievementData>;
  hasAchievement(userId: string, badgeType: string): Promise<boolean>;
}

// ─── Enterprise Repositories ────────────────────────────────────

export interface IOrganizationRepository {
  findById(id: string): Promise<OrganizationData | null>;
  create(data: Partial<OrganizationData>): Promise<OrganizationData>;
  update(id: string, data: Partial<OrganizationData>): Promise<OrganizationData>;
  getMembers(orgId: string): Promise<RecruiterMemberData[]>;
  addMember(data: Partial<RecruiterMemberData>): Promise<RecruiterMemberData>;
  removeMember(orgId: string, userId: string): Promise<void>;
  updateMemberRole(orgId: string, userId: string, role: string): Promise<RecruiterMemberData>;
}

export interface IRoomRepository {
  findById(id: string): Promise<RoomData | null>;
  findByCode(code: string): Promise<RoomData | null>;
  findByOrganization(orgId: string, status?: string): Promise<RoomData[]>;
  create(data: Partial<RoomData>): Promise<RoomData>;
  update(id: string, data: Partial<RoomData>): Promise<RoomData>;
  archive(id: string): Promise<void>;
  delete(id: string): Promise<void>;

  // Room candidates
  getCandidates(roomId: string): Promise<RoomCandidateData[]>;
  addCandidate(data: Partial<RoomCandidateData>): Promise<RoomCandidateData>;
  updateCandidateStatus(id: string, status: string, data?: Partial<RoomCandidateData>): Promise<RoomCandidateData>;

  // Templates
  getTemplates(orgId: string): Promise<RoomTemplateData[]>;
  createTemplate(data: Partial<RoomTemplateData>): Promise<RoomTemplateData>;

  // Recruiter Notes
  getNotesByCandidate(candidateId: string): Promise<RecruiterNoteData[]>;
  addNote(data: Partial<RecruiterNoteData>): Promise<RecruiterNoteData>;
}

// ─── Adapter Interface ──────────────────────────────────────────

export interface IDatabaseAdapter {
  users: IUserRepository;
  interviews: IInterviewRepository;
  leaderboards: ILeaderboardRepository;
  achievements: IAchievementRepository;
  organizations: IOrganizationRepository;
  rooms: IRoomRepository;
}
