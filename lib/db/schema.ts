import { pgTable, serial, text, timestamp, integer, boolean, jsonb, uuid, bigint, index, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { relations, sql } from 'drizzle-orm';

// 1. Organizations
export const organizations = pgTable('organizations', {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    // Routing key: must never be NULL. Explicit slugs are supplied by every
    // application code path; the generated fallback exists only so that
    // scripts/seeders that omit it still produce a valid, unique row.
    slug: text('slug').unique().notNull().$defaultFn(() => `org-${crypto.randomUUID().slice(0, 8)}`),
    domain: text('domain'),
    logoUrl: text('logo_url'),
    website: text('website'),
    industry: text('industry'),
    companySize: text('company_size'),
    description: text('description'),
    brandColor: text('brand_color').default('#00FF87'),
    aiConfiguration: jsonb('ai_configuration').default({ difficulty: 'Medium', strictness: 50, antiCheat: 'High', weights: { technical: 50, communication: 25, architecture: 25 } }),
    plan: text('plan').default('pro').notNull(),
    // Circular reference (users.organizationId -> organizations.id), resolved
    // with an explicit AnyPgColumn return type on the callback.
    ownerId: uuid('owner_id').references((): AnyPgColumn => users.id),
    maxSeats: integer('max_seats').default(10).notNull(),
    // Marks rows created by a demo/seed routine so they can be found and deleted.
    isDemo: boolean('is_demo').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 1.5 Organization Members
export const organizationMembers = pgTable('organization_members', {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
    userId: uuid('user_id').references((): AnyPgColumn => users.id).notNull(),
    role: text('role').notNull().default('manager'), // 'admin', 'manager'
    permissions: jsonb('permissions'), // ["manage_team", "view_reports", "create_rooms"]
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
    index('organization_members_organization_id_idx').on(t.organizationId),
    index('organization_members_user_id_idx').on(t.userId),
    // A user belongs to an organization at most once. Without this, two
    // concurrent invites both saw "not a member yet" and both inserted.
    uniqueIndex('organization_members_org_user_uq').on(t.organizationId, t.userId),
]);

// 2. Users (Global user table for both Recruiters and Candidates if needed, mapping to Supabase Auth)
export const users = pgTable('users', {
    id: uuid('id').primaryKey(), // maps to auth.users.id
    email: text('email').notNull().unique(),
    fullName: text('full_name'),
    jobTitle: text('job_title'),
    bio: text('bio'),
    linkedIn: text('linkedin'),
    phoneNumber: text('phone_number'),
    role: text('role').notNull().default('candidate'), // 'admin', 'manager', 'candidate'
    organizationId: uuid('organization_id').references(() => organizations.id),
    avatarUrl: text('avatar_url'),
    timeZone: text('time_zone').default('UTC'),
    notificationPreferences: jsonb('notification_preferences').default({ email: true, sms: false }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 3. Recruiters (Metadata specific to recruiters)
export const recruiters = pgTable('recruiters', {
    id: uuid('id').primaryKey().references(() => users.id),
    department: text('department'),
    totalInterviewsConducted: integer('total_interviews_conducted').default(0),
});

// 4. Candidates
export const candidates = pgTable('candidates', {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    fullName: text('full_name').notNull(),
    resumeUrl: text('resume_url'),
    linkedIn: text('linkedin'),
    github: text('github'),
    organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
    index('candidates_organization_id_idx').on(t.organizationId),
    // One candidate per email per tenant, compared case-insensitively.
    uniqueIndex('candidates_org_email_uq').on(t.organizationId, sql`lower(${t.email})`),
]);

// 4.5 Candidate Resume Intelligence
export const candidateResumes = pgTable('candidate_resumes', {
    id: uuid('id').primaryKey().defaultRandom(),
    candidateId: uuid('candidate_id').references(() => candidates.id, { onDelete: 'cascade' }).notNull(),
    organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
    // Optional, as a resume may be uploaded before any session exists.
    sessionId: uuid('session_id').references((): AnyPgColumn => interviewSessions.id),
    rawText: text('raw_text').notNull(),
    skills: jsonb('skills'), // string[]
    frameworks: jsonb('frameworks'), // string[]
    languages: jsonb('languages'), // string[]
    tools: jsonb('tools'), // string[]
    projects: jsonb('projects'), // object[]
    experience: jsonb('experience'), // object[]
    education: jsonb('education'), // object[]
    certifications: jsonb('certifications'), // string[]
    achievements: jsonb('achievements'), // string[]
    knowledgeGraph: jsonb('knowledge_graph'), // Array of { source, target, relationship }
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 5. Interview Sessions
export const interviewSessions = pgTable('interview_sessions', {
    id: uuid('id').primaryKey().defaultRandom(),
    // GDPR erasure: deleting a candidate removes their sessions, and every
    // session-owned table cascades from there.
    candidateId: uuid('candidate_id').references(() => candidates.id, { onDelete: 'cascade' }).notNull(),
    recruiterId: uuid('recruiter_id').references(() => recruiters.id),
    organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
    status: text('status').default('scheduled').notNull(), // 'scheduled', 'in_progress', 'completed', 'reviewed'
    roleAppliedFor: text('role_applied_for').notNull(),
    startedAt: timestamp('started_at'),
    completedAt: timestamp('completed_at'),
    overallScore: integer('overall_score'),
    hiringDecision: text('hiring_decision'),
    integrityStatus: text('integrity_status').default('GOOD'), // 'GOOD', 'FLAGGED'
    modelVersion: text('model_version').default('stable'),
    state: text('state').default('INTRODUCTION'),
    // Stable, always-populated tiebreak for ordering sessions: started_at is
    // nullable (scheduled sessions), so it cannot be the sole sort key.
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
    index('interview_sessions_organization_id_idx').on(t.organizationId),
    // Mirrors the "latest session for this candidate" query exactly, including
    // NULLS LAST, so the index can satisfy the ordering.
    index('interview_sessions_candidate_started_idx')
        .on(t.candidateId, sql`${t.startedAt} DESC NULLS LAST`),
]);

// 6. Candidate Memory States
export const candidateMemoryStates = pgTable('candidate_memory_states', {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id').references(() => interviewSessions.id, { onDelete: 'cascade' }).notNull(),
    compressedState: text('compressed_state').notNull(),
    iteration: integer('iteration').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 7. Behavioral Telemetry
export const behavioralTelemetry = pgTable('behavioral_telemetry', {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id').references(() => interviewSessions.id, { onDelete: 'cascade' }).notNull(),
    timestamp: timestamp('timestamp').defaultNow().notNull(),
    focusScore: integer('focus_score').notNull(),
    stressLevel: text('stress_level').notNull(),
    cheatingRisk: text('cheating_risk').notNull(),
    readingSuspicion: boolean('reading_suspicion').default(false),
    eyeContact: text('eye_contact'),
    fatigueLevel: text('fatigue_level'),
}, (t) => [
    index('behavioral_telemetry_session_timestamp_idx').on(t.sessionId, t.timestamp),
]);

// 8. Evaluation Reports
export const evaluationReports = pgTable('evaluation_reports', {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id').references(() => interviewSessions.id, { onDelete: 'cascade' }).notNull(),
    question: text('question').notNull(),
    answer: text('answer').notNull(),
    technicalScore: integer('technical_score').notNull(),
    communicationScore: integer('communication_score').notNull(),
    architectureScore: integer('architecture_score').notNull(),
    authenticityScore: integer('authenticity_score').notNull(),
    suspiciousClaims: jsonb('suspicious_claims'), // Array of strings
    strengths: jsonb('strengths'),
    weaknesses: jsonb('weaknesses'),
    expectedRubric: text('expected_rubric'), // Grounding expected rubric
    evidence: jsonb('evidence'), // Grounding evidence chain for scoring explanation
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
    index('evaluation_reports_session_id_idx').on(t.sessionId),
]);

// 9. Coding Questions (AI Coding Engine)
export const codingQuestions = pgTable('coding_questions', {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id').references(() => interviewSessions.id, { onDelete: 'cascade' }).notNull(),
    questionText: text('question_text').notNull(),
    category: text('category').notNull(),
    difficulty: text('difficulty').notNull(), // 'Easy', 'Medium', 'Hard'
    timeLimitMinutes: integer('time_limit_minutes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 9.1 Coding Attempts
export const codingAttempts = pgTable('coding_attempts', {
    id: uuid('id').primaryKey().defaultRandom(),
    questionId: uuid('question_id').references(() => codingQuestions.id, { onDelete: 'cascade' }).notNull(),
    sessionId: uuid('session_id').references(() => interviewSessions.id, { onDelete: 'cascade' }).notNull(),
    candidateId: uuid('candidate_id').references(() => candidates.id, { onDelete: 'cascade' }).notNull(),
    sourceCode: text('source_code').notNull(),
    language: text('language').notNull(),
    executionResult: jsonb('execution_result'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 9.2 Coding Reviews (AI Evaluation)
export const codingReviews = pgTable('coding_reviews', {
    id: uuid('id').primaryKey().defaultRandom(),
    attemptId: uuid('attempt_id').references(() => codingAttempts.id, { onDelete: 'cascade' }).notNull(),
    sessionId: uuid('session_id').references(() => interviewSessions.id, { onDelete: 'cascade' }).notNull(),
    candidateId: uuid('candidate_id').references(() => candidates.id, { onDelete: 'cascade' }).notNull(),
    aiReview: jsonb('ai_review'),
    overallScore: integer('overall_score'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 10. Replay Events
export const replayEvents = pgTable('replay_events', {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id').references(() => interviewSessions.id, { onDelete: 'cascade' }).notNull(),
    eventType: text('event_type').notNull(), // 'tab_switch', 'cheating_warning', 'stress_spike', 'contradiction'
    eventTimestamp: bigint('event_timestamp', { mode: 'number' }).notNull(), // ms relative to interview start
    metadata: jsonb('metadata'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
    index('replay_events_session_id_idx').on(t.sessionId),
]);

// 11. Benchmark Metrics
export const benchmarkMetrics = pgTable('benchmark_metrics', {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
    roleCategory: text('role_category').notNull(),
    avgTechnicalScore: integer('avg_technical_score').notNull(),
    avgCommunicationScore: integer('avg_communication_score').notNull(),
    percentileRanking: integer('percentile_ranking'), // Global vs local
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 12. Agent Consensus Logs
export const agentConsensusLogs = pgTable('agent_consensus_logs', {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id').references(() => interviewSessions.id, { onDelete: 'cascade' }).notNull(),
    evaluationReportId: uuid('evaluation_report_id').references(() => evaluationReports.id, { onDelete: 'cascade' }),
    techAgentNotes: text('tech_agent_notes'),
    behavioralAgentNotes: text('behavioral_agent_notes'),
    authAgentNotes: text('auth_agent_notes'),
    recruiterAgentDecision: text('recruiter_agent_decision'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 13. Public Profiles (Candidates gamification)
export const profiles = pgTable('profiles', {
    id: uuid('id').primaryKey().references(() => users.id),
    username: text('username').notNull().unique(),
    xp: integer('xp').default(0).notNull(),
    eloRank: integer('elo_rank').default(1000).notNull(),
    currentStreak: integer('current_streak').default(0).notNull(),
    longestStreak: integer('longest_streak').default(0).notNull(),
    public: boolean('public').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 14. Enterprise Interview Rooms
export const interviewRooms = pgTable('interview_rooms', {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
    createdBy: uuid('created_by').references(() => recruiters.id).notNull(),
    name: text('name').notNull(),
    roomCode: text('room_code').notNull().unique(),
    status: text('status').default('active').notNull(), // 'active', 'paused', 'completed', 'archived'
    templateId: text('template_id'),
    roomConfig: jsonb('room_config'), // Full RoomConfig JSONB
    maxCandidates: integer('max_candidates').default(20).notNull(),
    expiresAt: timestamp('expires_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull().$onUpdate(() => new Date()),
}, (t) => [
    index('interview_rooms_organization_status_idx').on(t.organizationId, t.status),
]);

// 14b. Room Templates
export const roomTemplates = pgTable('room_templates', {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
    name: text('name').notNull(),
    description: text('description'),
    icon: text('icon').default('📋').notNull(),
    roomConfig: jsonb('room_config').notNull(), // RoomConfig JSONB
    createdBy: uuid('created_by').references(() => recruiters.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 14c. Room-Candidate Junction
export const roomCandidates = pgTable('room_candidates', {
    id: uuid('id').primaryKey().defaultRandom(),
    // Owned by the room: deleting a room removes its candidate rows.
    roomId: uuid('room_id').references(() => interviewRooms.id, { onDelete: 'cascade' }).notNull(),
    candidateEmail: text('candidate_email').notNull(),
    candidateName: text('candidate_name'),
    status: text('status').default('invited').notNull(), // 'invited', 'joined', 'in_progress', 'completed', 'expired'
    pipelineStatus: text('pipeline_status').default('applied').notNull(), // 'applied', 'screening', 'scheduled', 'interview_in_progress', 'technical_review', 'behavioral_review', 'team_review', 'shortlisted', 'offered', 'hired', 'rejected'
    // The candidate row outlives its session, so this link is cleared, not cascaded.
    sessionId: uuid('session_id').references(() => interviewSessions.id, { onDelete: 'set null' }),
    overallScore: integer('overall_score'),
    joinedAt: timestamp('joined_at'),
    completedAt: timestamp('completed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    openedAt: timestamp('opened_at'),
    deliveredAt: timestamp('delivered_at'),
    bouncedAt: timestamp('bounced_at'),
}, (t) => [
    index('room_candidates_room_id_idx').on(t.roomId),
    // One invitation per email per room, compared case-insensitively.
    uniqueIndex('room_candidates_room_email_uq').on(t.roomId, sql`lower(${t.candidateEmail})`),
]);

// 14d. Recruiter Team Members (Legacy/Deprecated, use organization_members instead)
export const recruiterMembers = pgTable('recruiter_members', {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
    userId: uuid('user_id').references(() => users.id).notNull(),
    role: text('role').default('manager').notNull(), // 'admin', 'manager'
    permissions: jsonb('permissions'), // fine-grained permission overrides
    invitedBy: uuid('invited_by').references(() => users.id),
    joinedAt: timestamp('joined_at').defaultNow().notNull(),
});

// 14e. Recruiter Notes
//
// A note is attached to EITHER a room candidate (candidateId) or an interview
// session (sessionId) — callers hold one or the other, so both are nullable and
// the adapter resolves which one the incoming id refers to. organizationId and
// authorId are nullable so that a note is never lost when the caller cannot
// supply them (the adapter derives organizationId from the subject when it can).
export const recruiterNotes = pgTable('recruiter_notes', {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').references(() => organizations.id),
    // The raw id the caller attached the note to, with no FK, so a note is never
    // rejected or orphaned. candidateId/sessionId below are the typed, cascading
    // links, populated only when subjectId resolves to a real row.
    subjectId: uuid('subject_id'),
    candidateId: uuid('candidate_id').references(() => roomCandidates.id, { onDelete: 'cascade' }),
    sessionId: uuid('session_id').references(() => interviewSessions.id, { onDelete: 'cascade' }),
    // The note survives the author's account being removed.
    authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
    authorName: text('author_name'),
    authorInitials: text('author_initials'),
    content: text('content').notNull(),
    // Seconds into the session recording this note refers to (replay view).
    videoTimestamp: integer('video_timestamp'),
    tags: jsonb('tags').$type<string[]>(), // e.g. ["strong_tech", "flight_risk"]
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull().$onUpdate(() => new Date()),
}, (t) => [
    index('recruiter_notes_subject_id_idx').on(t.subjectId),
    index('recruiter_notes_candidate_id_idx').on(t.candidateId),
    index('recruiter_notes_session_id_idx').on(t.sessionId),
]);

// 15. Achievements & Badges
export const achievements = pgTable('achievements', {
    id: uuid('id').primaryKey().defaultRandom(),
    candidateId: uuid('candidate_id').references(() => candidates.id, { onDelete: 'cascade' }).notNull(),
    badgeType: text('badge_type').notNull(), // e.g., 'First Blood', 'Flawless Code', '10 Day Streak'
    earnedAt: timestamp('earned_at').defaultNow().notNull(),
});

// 16. Leaderboard Stats (Global caching table)
export const leaderboards = pgTable('leaderboards', {
    id: uuid('id').primaryKey().defaultRandom(),
    candidateId: uuid('candidate_id').references(() => candidates.id, { onDelete: 'cascade' }).notNull(),
    season: text('season').notNull(),
    tier: text('tier').default('Bronze').notNull(), // Bronze, Silver, Gold, Platinum, Diamond, Elite
    rankPosition: integer('rank_position').notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => [
    // One row per candidate per season — the conflict target for upsertEntry().
    uniqueIndex('leaderboards_candidate_season_uq').on(t.candidateId, t.season),
]);

// 17. Saved Reports
export const savedReports = pgTable('saved_reports', {
    id: uuid('id').primaryKey().defaultRandom(),
    candidateId: uuid('candidate_id').references(() => candidates.id).notNull(),
    organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
    sessionId: uuid('session_id').references(() => interviewSessions.id),
    reportPath: text('report_path'),
    pdfBuffer: text('pdf_buffer'), // Base64 or path to bucket
    metadata: jsonb('metadata'), // Extracted scores, etc.
    generatedAt: timestamp('generated_at').defaultNow().notNull(),
}, (t) => [
    // One saved report per session; doubles as the session_id index.
    uniqueIndex('saved_reports_session_id_uq').on(t.sessionId),
]);

// 18. Candidate Invitations (Enterprise secure access)
export const candidateInvitations = pgTable('candidate_invitations', {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
    roomId: uuid('room_id').references(() => interviewRooms.id, { onDelete: 'cascade' }).notNull(),
    candidateEmail: text('candidate_email').notNull(),
    candidateName: text('candidate_name').notNull(),
    token: text('token').notNull().unique(), // Secure invite token
    status: text('status').default('pending').notNull(), // 'pending', 'accepted', 'revoked', 'expired'
    createdAt: timestamp('created_at').defaultNow().notNull(),
    expiresAt: timestamp('expires_at'),
});

// 19. Session Recordings
export const sessionRecordings = pgTable('session_recordings', {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id').references(() => interviewSessions.id, { onDelete: 'cascade' }).notNull(),
    organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
    candidateId: uuid('candidate_id').references(() => candidates.id, { onDelete: 'cascade' }).notNull(),
    roomId: uuid('room_id').references(() => interviewRooms.id, { onDelete: 'cascade' }).notNull(),
    recordingType: text('recording_type').notNull(), // 'video', 'audio', 'transcript', 'telemetry', 'code'
    storageUrl: text('storage_url').notNull(),
    timestamp: integer('timestamp'), // Relative to start time if applicable
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 20. Audit Trail
export const auditTrail = pgTable('audit_trail', {
    id: uuid('id').primaryKey().defaultRandom(),
    candidateId: uuid('candidate_id'),
    candidateEmail: text('candidate_email'),
    organizationId: uuid('organization_id'),
    roomId: uuid('room_id'),
    inviteId: uuid('invite_id'),
    action: text('action').notNull(),
    metadata: jsonb('metadata'),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
    index('audit_trail_candidate_email_created_idx').on(t.candidateEmail, sql`${t.createdAt} DESC`),
]);

// 20.5 Waitlist Signups
export const waitlistSignups = pgTable('waitlist_signups', {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull().unique(),
    source: text('source').default('landing_page').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Relations
export const sessionRelations = relations(interviewSessions, ({ one, many }) => ({
    candidate: one(candidates, {
        fields: [interviewSessions.candidateId],
        references: [candidates.id],
    }),
    recruiter: one(recruiters, {
        fields: [interviewSessions.recruiterId],
        references: [recruiters.id],
    }),
    evaluations: many(evaluationReports),
    telemetry: many(behavioralTelemetry),
    events: many(replayEvents),
    codingQuestions: many(codingQuestions),
    codingAttempts: many(codingAttempts),
    codingReviews: many(codingReviews),
    hiringDecision: one(hiringDecisions, {
        fields: [interviewSessions.id],
        references: [hiringDecisions.sessionId],
    }),
}));

export const candidateRelations = relations(candidates, ({ one, many }) => ({
    profile: one(profiles, {
        fields: [candidates.id],
        references: [profiles.id],
    }),
    achievements: many(achievements),
    leaderboards: many(leaderboards),
    codingAttempts: many(codingAttempts),
    codingReviews: many(codingReviews),
}));

export const roomRelations = relations(interviewRooms, ({ one, many }) => ({
    organization: one(organizations, {
        fields: [interviewRooms.organizationId],
        references: [organizations.id],
    }),
    creator: one(recruiters, {
        fields: [interviewRooms.createdBy],
        references: [recruiters.id],
    }),
    invitations: many(candidateInvitations),
}));

export const candidateInvitationRelations = relations(candidateInvitations, ({ one }) => ({
    room: one(interviewRooms, {
        fields: [candidateInvitations.roomId],
        references: [interviewRooms.id],
    }),
    organization: one(organizations, {
        fields: [candidateInvitations.organizationId],
        references: [organizations.id],
    }),
}));

export const sessionRecordingRelations = relations(sessionRecordings, ({ one }) => ({
    session: one(interviewSessions, {
        fields: [sessionRecordings.sessionId],
        references: [interviewSessions.id],
    }),
    organization: one(organizations, {
        fields: [sessionRecordings.organizationId],
        references: [organizations.id],
    }),
    candidate: one(candidates, {
        fields: [sessionRecordings.candidateId],
        references: [candidates.id],
    }),
}));

// 21. Hiring Decisions (Phase 7 - Unified Engine)
export const hiringDecisions = pgTable('hiring_decisions', {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id').references(() => interviewSessions.id, { onDelete: 'cascade' }).notNull(),
    candidateId: uuid('candidate_id').references(() => candidates.id, { onDelete: 'cascade' }).notNull(),
    organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
    
    // Core Decision
    decision: text('decision').notNull(), // 'Strong Hire', 'Hire', 'Borderline', 'No Hire', 'Strong No Hire'
    confidenceScore: integer('confidence_score').notNull(),
    
    // Explanations
    whyPassed: text('why_passed'),
    whyFailed: text('why_failed'),
    majorStrengths: jsonb('major_strengths'), // string array
    majorWeaknesses: jsonb('major_weaknesses'), // string array
    riskFactors: jsonb('risk_factors'), // string array
    growthPotential: text('growth_potential'),
    
    // Skill Breakdown
    skillsBreakdown: jsonb('skills_breakdown'), // e.g. { frontend: 85, backend: 70, systemDesign: 90, etc. }
    
    // Confidence Engine Metrics
    evidenceQuality: integer('evidence_quality'),
    interviewCoverage: integer('interview_coverage'),
    dataCompleteness: integer('data_completeness'),
    
    // Cheating / Suspicion
    suspicionScore: integer('suspicion_score'),
    cheatingImpactApplied: text('cheating_impact_applied'), // Note about how suspicion lowered score
    authenticityScore: integer('authenticity_score'),
    truthConfidenceScore: integer('truth_confidence_score'),
    contradictionList: jsonb('contradiction_list'),

    // Exec Summary
    executiveSummary: text('executive_summary').notNull(),
    
    // Calibration & Self-evaluation additions
    calibrationProfile: text('calibration_profile'), // 'Startup', 'FAANG', 'AI Company', 'Consulting'
    interviewQualityScore: jsonb('interview_quality_score'), // { question_quality, difficulty_progression, coverage, bias_risk }
    evidenceChain: jsonb('evidence_chain'),
    
    createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
    index('hiring_decisions_session_id_idx').on(t.sessionId),
    index('hiring_decisions_organization_id_idx').on(t.organizationId),
]);

export const hiringDecisionRelations = relations(hiringDecisions, ({ one }) => ({
    session: one(interviewSessions, {
        fields: [hiringDecisions.sessionId],
        references: [interviewSessions.id],
    }),
    candidate: one(candidates, {
        fields: [hiringDecisions.candidateId],
        references: [candidates.id],
    }),
    organization: one(organizations, {
        fields: [hiringDecisions.organizationId],
        references: [organizations.id],
    }),
}));

export const emailLogs = pgTable("email_logs", {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").references(() => organizations.id),
    candidateId: uuid("candidate_id").references(() => candidates.id),
    emailType: text("email_type").notNull(), // 'invitation', 'verification', 'reminder', 'completion', 'notification'
    recipient: text("recipient").notNull(),
    deliveryStatus: text("delivery_status").notNull().default('pending'), // 'pending', 'sent', 'delivered', 'failed'
    providerId: text("provider_id"),
    metadata: jsonb("metadata").default({}),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
    openedAt: timestamp("opened_at"),
    clickedAt: timestamp("clicked_at"),
    bouncedAt: timestamp("bounced_at"),
}, (t) => [
    index('email_logs_recipient_idx').on(t.recipient),
    index('email_logs_organization_id_idx').on(t.organizationId),
]);

export const emailLogsRelations = relations(emailLogs, ({ one }) => ({
    organization: one(organizations, {
        fields: [emailLogs.organizationId],
        references: [organizations.id],
    }),
    candidate: one(candidates, {
        fields: [emailLogs.candidateId],
        references: [candidates.id],
    }),
}));

// 10. Assessment Integrity Events
export const assessmentIntegrityEvents = pgTable('assessment_integrity_events', {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id'),
    sessionId: uuid('session_id').references(() => interviewSessions.id, { onDelete: 'cascade' }).notNull(),
    eventType: text('event_type').notNull(),
    eventData: jsonb('event_data').default({}).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 11. Assessment Integrity Summary
export const assessmentIntegritySummary = pgTable('assessment_integrity_summary', {
    sessionId: uuid('session_id').primaryKey().references(() => interviewSessions.id, { onDelete: 'cascade' }).notNull(),
    userId: uuid('user_id'),
    integrityScore: integer('integrity_score').default(100).notNull(),
    riskLevel: text('risk_level').default('Low').notNull(),
    tabSwitches: integer('tab_switches').default(0).notNull(),
    fullscreenExits: integer('fullscreen_exits').default(0).notNull(),
    copyAttempts: integer('copy_attempts').default(0).notNull(),
    pasteAttempts: integer('paste_attempts').default(0).notNull(),
    focusLossDuration: integer('focus_loss_duration').default(0).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const assessmentIntegrityEventsRelations = relations(assessmentIntegrityEvents, ({ one }) => ({
    session: one(interviewSessions, {
        fields: [assessmentIntegrityEvents.sessionId],
        references: [interviewSessions.id],
    }),
}));

export const assessmentIntegritySummaryRelations = relations(assessmentIntegritySummary, ({ one }) => ({
    session: one(interviewSessions, {
        fields: [assessmentIntegritySummary.sessionId],
        references: [interviewSessions.id],
    }),
}));

// v3/v4 Additions
export const candidateKnowledgeGraphs = pgTable('candidate_knowledge_graphs', {
    id: uuid('id').primaryKey().defaultRandom(),
    candidateId: uuid('candidate_id').references(() => candidates.id, { onDelete: 'cascade' }).notNull(),
    skills: jsonb('skills').default([]),
    experience: jsonb('experience').default([]),
    education: jsonb('education').default([]),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const jobKnowledgeGraphs = pgTable('job_knowledge_graphs', {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
    jobDescription: text('job_description').notNull(),
    roleClassification: text('role_classification'),
    skills: jsonb('skills').default([]),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const feedbackCalibrationLogs = pgTable('feedback_calibration_logs', {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id').references(() => interviewSessions.id, { onDelete: 'cascade' }).notNull(),
    agentName: text('agent_name').notNull(),
    originalScore: integer('original_score').notNull(),
    overrideScore: integer('override_score').notNull(),
    reasoning: text('reasoning'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const agentMemories = pgTable('agent_memories', {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
    agentName: text('agent_name').notNull(),
    memoryData: jsonb('memory_data').default({}),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const candidateKnowledgeGraphsRelations = relations(candidateKnowledgeGraphs, ({ one }) => ({
    candidate: one(candidates, {
        fields: [candidateKnowledgeGraphs.candidateId],
        references: [candidates.id],
    }),
}));

export const jobKnowledgeGraphsRelations = relations(jobKnowledgeGraphs, ({ one }) => ({
    organization: one(organizations, {
        fields: [jobKnowledgeGraphs.organizationId],
        references: [organizations.id],
    }),
}));

export const feedbackCalibrationLogsRelations = relations(feedbackCalibrationLogs, ({ one }) => ({
    session: one(interviewSessions, {
        fields: [feedbackCalibrationLogs.sessionId],
        references: [interviewSessions.id],
    }),
}));

export const agentMemoriesRelations = relations(agentMemories, ({ one }) => ({
    organization: one(organizations, {
        fields: [agentMemories.organizationId],
        references: [organizations.id],
    }),
}));

// 22. Security Audit Logs
export const securityAuditLogs = pgTable('security_audit_logs', {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id'),
    userEmail: text('user_email'),
    organizationId: uuid('organization_id').references(() => organizations.id),
    action: text('action').notNull(),
    targetType: text('target_type'),
    targetId: text('target_id'),
    severity: text('severity').default('info').notNull(),
    metadata: jsonb('metadata'),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const securityAuditLogsRelations = relations(securityAuditLogs, ({ one }) => ({
    organization: one(organizations, {
        fields: [securityAuditLogs.organizationId],
        references: [organizations.id],
    }),
}));



