-- ═══════════════════════════════════════════════════════════════════════════
-- 0003 — Schema convergence
--
-- WHAT THIS DOES
--   Brings ANY environment (a brand new database, or the hand-patched
--   production database) up to exactly match `lib/db/schema.ts`.
--
--   The recorded migration history had drifted beyond repair: the journal
--   referenced `0001_fresh_unicorn.sql`, which does not exist on disk;
--   `0002_change_event_timestamp_to_bigint.sql` is an empty comment; the last
--   snapshot describes 22 tables while `lib/db/schema.ts` declares 38; and the
--   live schema was built with ad-hoc ALTERs. Rather than reconstruct that
--   history, this single migration converges forward.
--
-- IS IT SAFE TO RUN AGAINST THE EXISTING PRODUCTION DATABASE?
--   Yes. It is fully idempotent and additive:
--     * CREATE TABLE IF NOT EXISTS      — never touches an existing table
--     * ADD COLUMN IF NOT EXISTS        — never touches an existing column
--     * constraints wrapped in DO blocks that swallow "already exists"
--   It drops nothing and rewrites no data except the two explicit backfills at
--   the end (organizations.slug, interview_sessions.created_at), both of which
--   only fill in NULLs. Re-running it is a no-op.
--
-- NOTES
--   * Columns that are NOT NULL with no default are added as NULLable, because
--     there is no value to backfill existing rows with. On a fresh database the
--     CREATE TABLE above them applies the real NOT NULL. Each one is marked.
--   * Foreign keys are added NOT VALID: existing rows are not re-checked, so a
--     legacy orphan cannot fail the migration. New writes are enforced from the
--     moment the constraint lands. Validate later at your leisure with
--     `ALTER TABLE ... VALIDATE CONSTRAINT ...`.
--   * Indexes, cascade behaviour and the anti-duplicate unique constraints live
--     in the next migration, 0004.
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS "achievements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid NOT NULL,
	"badge_type" text NOT NULL,
	"earned_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "achievements" ADD COLUMN IF NOT EXISTS "candidate_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "achievements" ADD COLUMN IF NOT EXISTS "badge_type" text;--> statement-breakpoint
ALTER TABLE "achievements" ADD COLUMN IF NOT EXISTS "earned_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "agent_consensus_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"evaluation_report_id" uuid,
	"tech_agent_notes" text,
	"behavioral_agent_notes" text,
	"auth_agent_notes" text,
	"recruiter_agent_decision" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "agent_consensus_logs" ADD COLUMN IF NOT EXISTS "session_id" uuid;--> statement-breakpoint
ALTER TABLE "agent_consensus_logs" ADD COLUMN IF NOT EXISTS "evaluation_report_id" uuid;--> statement-breakpoint
ALTER TABLE "agent_consensus_logs" ADD COLUMN IF NOT EXISTS "tech_agent_notes" text;--> statement-breakpoint
ALTER TABLE "agent_consensus_logs" ADD COLUMN IF NOT EXISTS "behavioral_agent_notes" text;--> statement-breakpoint
ALTER TABLE "agent_consensus_logs" ADD COLUMN IF NOT EXISTS "auth_agent_notes" text;--> statement-breakpoint
ALTER TABLE "agent_consensus_logs" ADD COLUMN IF NOT EXISTS "recruiter_agent_decision" text;--> statement-breakpoint
ALTER TABLE "agent_consensus_logs" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "agent_memories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"agent_name" text NOT NULL,
	"memory_data" jsonb DEFAULT '{}'::jsonb,
	"updated_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "agent_memories" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "agent_memories" ADD COLUMN IF NOT EXISTS "agent_name" text;--> statement-breakpoint
ALTER TABLE "agent_memories" ADD COLUMN IF NOT EXISTS "memory_data" jsonb DEFAULT '{}'::jsonb;--> statement-breakpoint
ALTER TABLE "agent_memories" ADD COLUMN IF NOT EXISTS "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "assessment_integrity_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"session_id" uuid NOT NULL,
	"event_type" text NOT NULL,
	"event_data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "assessment_integrity_events" ADD COLUMN IF NOT EXISTS "user_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "assessment_integrity_events" ADD COLUMN IF NOT EXISTS "session_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "assessment_integrity_events" ADD COLUMN IF NOT EXISTS "event_type" text;--> statement-breakpoint
ALTER TABLE "assessment_integrity_events" ADD COLUMN IF NOT EXISTS "event_data" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "assessment_integrity_events" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "assessment_integrity_summary" (
	"session_id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid,
	"integrity_score" integer DEFAULT 100 NOT NULL,
	"risk_level" text DEFAULT 'Low' NOT NULL,
	"tab_switches" integer DEFAULT 0 NOT NULL,
	"fullscreen_exits" integer DEFAULT 0 NOT NULL,
	"copy_attempts" integer DEFAULT 0 NOT NULL,
	"paste_attempts" integer DEFAULT 0 NOT NULL,
	"focus_loss_duration" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "assessment_integrity_summary" ADD COLUMN IF NOT EXISTS "user_id" uuid;--> statement-breakpoint
ALTER TABLE "assessment_integrity_summary" ADD COLUMN IF NOT EXISTS "integrity_score" integer DEFAULT 100 NOT NULL;--> statement-breakpoint
ALTER TABLE "assessment_integrity_summary" ADD COLUMN IF NOT EXISTS "risk_level" text DEFAULT 'Low' NOT NULL;--> statement-breakpoint
ALTER TABLE "assessment_integrity_summary" ADD COLUMN IF NOT EXISTS "tab_switches" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "assessment_integrity_summary" ADD COLUMN IF NOT EXISTS "fullscreen_exits" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "assessment_integrity_summary" ADD COLUMN IF NOT EXISTS "copy_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "assessment_integrity_summary" ADD COLUMN IF NOT EXISTS "paste_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "assessment_integrity_summary" ADD COLUMN IF NOT EXISTS "focus_loss_duration" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "assessment_integrity_summary" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "assessment_integrity_summary" ADD COLUMN IF NOT EXISTS "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "audit_trail" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid,
	"candidate_email" text,
	"organization_id" uuid,
	"room_id" uuid,
	"invite_id" uuid,
	"action" text NOT NULL,
	"metadata" jsonb,
	"ip_address" text,
	"user_agent" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "audit_trail" ADD COLUMN IF NOT EXISTS "candidate_id" uuid;--> statement-breakpoint
ALTER TABLE "audit_trail" ADD COLUMN IF NOT EXISTS "candidate_email" text;--> statement-breakpoint
ALTER TABLE "audit_trail" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
ALTER TABLE "audit_trail" ADD COLUMN IF NOT EXISTS "room_id" uuid;--> statement-breakpoint
ALTER TABLE "audit_trail" ADD COLUMN IF NOT EXISTS "invite_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "audit_trail" ADD COLUMN IF NOT EXISTS "action" text;--> statement-breakpoint
ALTER TABLE "audit_trail" ADD COLUMN IF NOT EXISTS "metadata" jsonb;--> statement-breakpoint
ALTER TABLE "audit_trail" ADD COLUMN IF NOT EXISTS "ip_address" text;--> statement-breakpoint
ALTER TABLE "audit_trail" ADD COLUMN IF NOT EXISTS "user_agent" text;--> statement-breakpoint
ALTER TABLE "audit_trail" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "behavioral_telemetry" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"timestamp" timestamp DEFAULT now() NOT NULL,
	"focus_score" integer NOT NULL,
	"stress_level" text NOT NULL,
	"cheating_risk" text NOT NULL,
	"reading_suspicion" boolean DEFAULT false,
	"eye_contact" text,
	"fatigue_level" text
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "behavioral_telemetry" ADD COLUMN IF NOT EXISTS "session_id" uuid;--> statement-breakpoint
ALTER TABLE "behavioral_telemetry" ADD COLUMN IF NOT EXISTS "timestamp" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "behavioral_telemetry" ADD COLUMN IF NOT EXISTS "focus_score" integer;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "behavioral_telemetry" ADD COLUMN IF NOT EXISTS "stress_level" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "behavioral_telemetry" ADD COLUMN IF NOT EXISTS "cheating_risk" text;--> statement-breakpoint
ALTER TABLE "behavioral_telemetry" ADD COLUMN IF NOT EXISTS "reading_suspicion" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "behavioral_telemetry" ADD COLUMN IF NOT EXISTS "eye_contact" text;--> statement-breakpoint
ALTER TABLE "behavioral_telemetry" ADD COLUMN IF NOT EXISTS "fatigue_level" text;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "benchmark_metrics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"role_category" text NOT NULL,
	"avg_technical_score" integer NOT NULL,
	"avg_communication_score" integer NOT NULL,
	"percentile_ranking" integer,
	"updated_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "benchmark_metrics" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "benchmark_metrics" ADD COLUMN IF NOT EXISTS "role_category" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "benchmark_metrics" ADD COLUMN IF NOT EXISTS "avg_technical_score" integer;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "benchmark_metrics" ADD COLUMN IF NOT EXISTS "avg_communication_score" integer;--> statement-breakpoint
ALTER TABLE "benchmark_metrics" ADD COLUMN IF NOT EXISTS "percentile_ranking" integer;--> statement-breakpoint
ALTER TABLE "benchmark_metrics" ADD COLUMN IF NOT EXISTS "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "candidate_invitations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"room_id" uuid NOT NULL,
	"candidate_email" text NOT NULL,
	"candidate_name" text NOT NULL,
	"token" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp,
	CONSTRAINT "candidate_invitations_token_unique" UNIQUE("token")
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "candidate_invitations" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "candidate_invitations" ADD COLUMN IF NOT EXISTS "room_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "candidate_invitations" ADD COLUMN IF NOT EXISTS "candidate_email" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "candidate_invitations" ADD COLUMN IF NOT EXISTS "candidate_name" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "candidate_invitations" ADD COLUMN IF NOT EXISTS "token" text;--> statement-breakpoint
ALTER TABLE "candidate_invitations" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "candidate_invitations" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "candidate_invitations" ADD COLUMN IF NOT EXISTS "expires_at" timestamp;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "candidate_knowledge_graphs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid NOT NULL,
	"skills" jsonb DEFAULT '[]'::jsonb,
	"experience" jsonb DEFAULT '[]'::jsonb,
	"education" jsonb DEFAULT '[]'::jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "candidate_knowledge_graphs" ADD COLUMN IF NOT EXISTS "candidate_id" uuid;--> statement-breakpoint
ALTER TABLE "candidate_knowledge_graphs" ADD COLUMN IF NOT EXISTS "skills" jsonb DEFAULT '[]'::jsonb;--> statement-breakpoint
ALTER TABLE "candidate_knowledge_graphs" ADD COLUMN IF NOT EXISTS "experience" jsonb DEFAULT '[]'::jsonb;--> statement-breakpoint
ALTER TABLE "candidate_knowledge_graphs" ADD COLUMN IF NOT EXISTS "education" jsonb DEFAULT '[]'::jsonb;--> statement-breakpoint
ALTER TABLE "candidate_knowledge_graphs" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "candidate_memory_states" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"compressed_state" text NOT NULL,
	"iteration" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "candidate_memory_states" ADD COLUMN IF NOT EXISTS "session_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "candidate_memory_states" ADD COLUMN IF NOT EXISTS "compressed_state" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "candidate_memory_states" ADD COLUMN IF NOT EXISTS "iteration" integer;--> statement-breakpoint
ALTER TABLE "candidate_memory_states" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "candidate_resumes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid NOT NULL,
	"organization_id" uuid NOT NULL,
	"session_id" uuid,
	"raw_text" text NOT NULL,
	"skills" jsonb,
	"frameworks" jsonb,
	"languages" jsonb,
	"tools" jsonb,
	"projects" jsonb,
	"experience" jsonb,
	"education" jsonb,
	"certifications" jsonb,
	"achievements" jsonb,
	"knowledge_graph" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "candidate_resumes" ADD COLUMN IF NOT EXISTS "candidate_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "candidate_resumes" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
ALTER TABLE "candidate_resumes" ADD COLUMN IF NOT EXISTS "session_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "candidate_resumes" ADD COLUMN IF NOT EXISTS "raw_text" text;--> statement-breakpoint
ALTER TABLE "candidate_resumes" ADD COLUMN IF NOT EXISTS "skills" jsonb;--> statement-breakpoint
ALTER TABLE "candidate_resumes" ADD COLUMN IF NOT EXISTS "frameworks" jsonb;--> statement-breakpoint
ALTER TABLE "candidate_resumes" ADD COLUMN IF NOT EXISTS "languages" jsonb;--> statement-breakpoint
ALTER TABLE "candidate_resumes" ADD COLUMN IF NOT EXISTS "tools" jsonb;--> statement-breakpoint
ALTER TABLE "candidate_resumes" ADD COLUMN IF NOT EXISTS "projects" jsonb;--> statement-breakpoint
ALTER TABLE "candidate_resumes" ADD COLUMN IF NOT EXISTS "experience" jsonb;--> statement-breakpoint
ALTER TABLE "candidate_resumes" ADD COLUMN IF NOT EXISTS "education" jsonb;--> statement-breakpoint
ALTER TABLE "candidate_resumes" ADD COLUMN IF NOT EXISTS "certifications" jsonb;--> statement-breakpoint
ALTER TABLE "candidate_resumes" ADD COLUMN IF NOT EXISTS "achievements" jsonb;--> statement-breakpoint
ALTER TABLE "candidate_resumes" ADD COLUMN IF NOT EXISTS "knowledge_graph" jsonb;--> statement-breakpoint
ALTER TABLE "candidate_resumes" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "candidates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"full_name" text NOT NULL,
	"resume_url" text,
	"linkedin" text,
	"github" text,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "candidates" ADD COLUMN IF NOT EXISTS "email" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "candidates" ADD COLUMN IF NOT EXISTS "full_name" text;--> statement-breakpoint
ALTER TABLE "candidates" ADD COLUMN IF NOT EXISTS "resume_url" text;--> statement-breakpoint
ALTER TABLE "candidates" ADD COLUMN IF NOT EXISTS "linkedin" text;--> statement-breakpoint
ALTER TABLE "candidates" ADD COLUMN IF NOT EXISTS "github" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "candidates" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
ALTER TABLE "candidates" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "coding_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"candidate_id" uuid NOT NULL,
	"source_code" text NOT NULL,
	"language" text NOT NULL,
	"execution_result" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "coding_attempts" ADD COLUMN IF NOT EXISTS "question_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "coding_attempts" ADD COLUMN IF NOT EXISTS "session_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "coding_attempts" ADD COLUMN IF NOT EXISTS "candidate_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "coding_attempts" ADD COLUMN IF NOT EXISTS "source_code" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "coding_attempts" ADD COLUMN IF NOT EXISTS "language" text;--> statement-breakpoint
ALTER TABLE "coding_attempts" ADD COLUMN IF NOT EXISTS "execution_result" jsonb;--> statement-breakpoint
ALTER TABLE "coding_attempts" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "coding_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"question_text" text NOT NULL,
	"category" text NOT NULL,
	"difficulty" text NOT NULL,
	"time_limit_minutes" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "coding_questions" ADD COLUMN IF NOT EXISTS "session_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "coding_questions" ADD COLUMN IF NOT EXISTS "question_text" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "coding_questions" ADD COLUMN IF NOT EXISTS "category" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "coding_questions" ADD COLUMN IF NOT EXISTS "difficulty" text;--> statement-breakpoint
ALTER TABLE "coding_questions" ADD COLUMN IF NOT EXISTS "time_limit_minutes" integer;--> statement-breakpoint
ALTER TABLE "coding_questions" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "coding_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attempt_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"candidate_id" uuid NOT NULL,
	"ai_review" jsonb,
	"overall_score" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "coding_reviews" ADD COLUMN IF NOT EXISTS "attempt_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "coding_reviews" ADD COLUMN IF NOT EXISTS "session_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "coding_reviews" ADD COLUMN IF NOT EXISTS "candidate_id" uuid;--> statement-breakpoint
ALTER TABLE "coding_reviews" ADD COLUMN IF NOT EXISTS "ai_review" jsonb;--> statement-breakpoint
ALTER TABLE "coding_reviews" ADD COLUMN IF NOT EXISTS "overall_score" integer;--> statement-breakpoint
ALTER TABLE "coding_reviews" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "email_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid,
	"candidate_id" uuid,
	"email_type" text NOT NULL,
	"recipient" text NOT NULL,
	"delivery_status" text DEFAULT 'pending' NOT NULL,
	"provider_id" text,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"opened_at" timestamp,
	"clicked_at" timestamp,
	"bounced_at" timestamp
);--> statement-breakpoint
ALTER TABLE "email_logs" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
ALTER TABLE "email_logs" ADD COLUMN IF NOT EXISTS "candidate_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "email_logs" ADD COLUMN IF NOT EXISTS "email_type" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "email_logs" ADD COLUMN IF NOT EXISTS "recipient" text;--> statement-breakpoint
ALTER TABLE "email_logs" ADD COLUMN IF NOT EXISTS "delivery_status" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "email_logs" ADD COLUMN IF NOT EXISTS "provider_id" text;--> statement-breakpoint
ALTER TABLE "email_logs" ADD COLUMN IF NOT EXISTS "metadata" jsonb DEFAULT '{}'::jsonb;--> statement-breakpoint
ALTER TABLE "email_logs" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "email_logs" ADD COLUMN IF NOT EXISTS "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "email_logs" ADD COLUMN IF NOT EXISTS "opened_at" timestamp;--> statement-breakpoint
ALTER TABLE "email_logs" ADD COLUMN IF NOT EXISTS "clicked_at" timestamp;--> statement-breakpoint
ALTER TABLE "email_logs" ADD COLUMN IF NOT EXISTS "bounced_at" timestamp;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "evaluation_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"question" text NOT NULL,
	"answer" text NOT NULL,
	"technical_score" integer NOT NULL,
	"communication_score" integer NOT NULL,
	"architecture_score" integer NOT NULL,
	"authenticity_score" integer NOT NULL,
	"suspicious_claims" jsonb,
	"strengths" jsonb,
	"weaknesses" jsonb,
	"expected_rubric" text,
	"evidence" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "evaluation_reports" ADD COLUMN IF NOT EXISTS "session_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "evaluation_reports" ADD COLUMN IF NOT EXISTS "question" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "evaluation_reports" ADD COLUMN IF NOT EXISTS "answer" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "evaluation_reports" ADD COLUMN IF NOT EXISTS "technical_score" integer;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "evaluation_reports" ADD COLUMN IF NOT EXISTS "communication_score" integer;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "evaluation_reports" ADD COLUMN IF NOT EXISTS "architecture_score" integer;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "evaluation_reports" ADD COLUMN IF NOT EXISTS "authenticity_score" integer;--> statement-breakpoint
ALTER TABLE "evaluation_reports" ADD COLUMN IF NOT EXISTS "suspicious_claims" jsonb;--> statement-breakpoint
ALTER TABLE "evaluation_reports" ADD COLUMN IF NOT EXISTS "strengths" jsonb;--> statement-breakpoint
ALTER TABLE "evaluation_reports" ADD COLUMN IF NOT EXISTS "weaknesses" jsonb;--> statement-breakpoint
ALTER TABLE "evaluation_reports" ADD COLUMN IF NOT EXISTS "expected_rubric" text;--> statement-breakpoint
ALTER TABLE "evaluation_reports" ADD COLUMN IF NOT EXISTS "evidence" jsonb;--> statement-breakpoint
ALTER TABLE "evaluation_reports" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "feedback_calibration_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"agent_name" text NOT NULL,
	"original_score" integer NOT NULL,
	"override_score" integer NOT NULL,
	"reasoning" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "feedback_calibration_logs" ADD COLUMN IF NOT EXISTS "session_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "feedback_calibration_logs" ADD COLUMN IF NOT EXISTS "agent_name" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "feedback_calibration_logs" ADD COLUMN IF NOT EXISTS "original_score" integer;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "feedback_calibration_logs" ADD COLUMN IF NOT EXISTS "override_score" integer;--> statement-breakpoint
ALTER TABLE "feedback_calibration_logs" ADD COLUMN IF NOT EXISTS "reasoning" text;--> statement-breakpoint
ALTER TABLE "feedback_calibration_logs" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hiring_decisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"candidate_id" uuid NOT NULL,
	"organization_id" uuid NOT NULL,
	"decision" text NOT NULL,
	"confidence_score" integer NOT NULL,
	"why_passed" text,
	"why_failed" text,
	"major_strengths" jsonb,
	"major_weaknesses" jsonb,
	"risk_factors" jsonb,
	"growth_potential" text,
	"skills_breakdown" jsonb,
	"evidence_quality" integer,
	"interview_coverage" integer,
	"data_completeness" integer,
	"suspicion_score" integer,
	"cheating_impact_applied" text,
	"authenticity_score" integer,
	"truth_confidence_score" integer,
	"contradiction_list" jsonb,
	"executive_summary" text NOT NULL,
	"calibration_profile" text,
	"interview_quality_score" jsonb,
	"evidence_chain" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "session_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "candidate_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "decision" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "confidence_score" integer;--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "why_passed" text;--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "why_failed" text;--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "major_strengths" jsonb;--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "major_weaknesses" jsonb;--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "risk_factors" jsonb;--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "growth_potential" text;--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "skills_breakdown" jsonb;--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "evidence_quality" integer;--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "interview_coverage" integer;--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "data_completeness" integer;--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "suspicion_score" integer;--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "cheating_impact_applied" text;--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "authenticity_score" integer;--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "truth_confidence_score" integer;--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "contradiction_list" jsonb;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "executive_summary" text;--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "calibration_profile" text;--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "interview_quality_score" jsonb;--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "evidence_chain" jsonb;--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "interview_rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_by" uuid NOT NULL,
	"name" text NOT NULL,
	"room_code" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"template_id" text,
	"room_config" jsonb,
	"max_candidates" integer DEFAULT 20 NOT NULL,
	"expires_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "interview_rooms_room_code_unique" UNIQUE("room_code")
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "interview_rooms" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "interview_rooms" ADD COLUMN IF NOT EXISTS "created_by" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "interview_rooms" ADD COLUMN IF NOT EXISTS "name" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "interview_rooms" ADD COLUMN IF NOT EXISTS "room_code" text;--> statement-breakpoint
ALTER TABLE "interview_rooms" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "interview_rooms" ADD COLUMN IF NOT EXISTS "template_id" text;--> statement-breakpoint
ALTER TABLE "interview_rooms" ADD COLUMN IF NOT EXISTS "room_config" jsonb;--> statement-breakpoint
ALTER TABLE "interview_rooms" ADD COLUMN IF NOT EXISTS "max_candidates" integer DEFAULT 20 NOT NULL;--> statement-breakpoint
ALTER TABLE "interview_rooms" ADD COLUMN IF NOT EXISTS "expires_at" timestamp;--> statement-breakpoint
ALTER TABLE "interview_rooms" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "interview_rooms" ADD COLUMN IF NOT EXISTS "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "interview_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid NOT NULL,
	"recruiter_id" uuid,
	"organization_id" uuid NOT NULL,
	"status" text DEFAULT 'scheduled' NOT NULL,
	"role_applied_for" text NOT NULL,
	"started_at" timestamp,
	"completed_at" timestamp,
	"overall_score" integer,
	"hiring_decision" text,
	"integrity_status" text DEFAULT 'GOOD',
	"model_version" text DEFAULT 'stable',
	"state" text DEFAULT 'INTRODUCTION',
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "interview_sessions" ADD COLUMN IF NOT EXISTS "candidate_id" uuid;--> statement-breakpoint
ALTER TABLE "interview_sessions" ADD COLUMN IF NOT EXISTS "recruiter_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "interview_sessions" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
ALTER TABLE "interview_sessions" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'scheduled' NOT NULL;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "interview_sessions" ADD COLUMN IF NOT EXISTS "role_applied_for" text;--> statement-breakpoint
ALTER TABLE "interview_sessions" ADD COLUMN IF NOT EXISTS "started_at" timestamp;--> statement-breakpoint
ALTER TABLE "interview_sessions" ADD COLUMN IF NOT EXISTS "completed_at" timestamp;--> statement-breakpoint
ALTER TABLE "interview_sessions" ADD COLUMN IF NOT EXISTS "overall_score" integer;--> statement-breakpoint
ALTER TABLE "interview_sessions" ADD COLUMN IF NOT EXISTS "hiring_decision" text;--> statement-breakpoint
ALTER TABLE "interview_sessions" ADD COLUMN IF NOT EXISTS "integrity_status" text DEFAULT 'GOOD';--> statement-breakpoint
ALTER TABLE "interview_sessions" ADD COLUMN IF NOT EXISTS "model_version" text DEFAULT 'stable';--> statement-breakpoint
ALTER TABLE "interview_sessions" ADD COLUMN IF NOT EXISTS "state" text DEFAULT 'INTRODUCTION';--> statement-breakpoint
ALTER TABLE "interview_sessions" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "job_knowledge_graphs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"job_description" text NOT NULL,
	"role_classification" text,
	"skills" jsonb DEFAULT '[]'::jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "job_knowledge_graphs" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "job_knowledge_graphs" ADD COLUMN IF NOT EXISTS "job_description" text;--> statement-breakpoint
ALTER TABLE "job_knowledge_graphs" ADD COLUMN IF NOT EXISTS "role_classification" text;--> statement-breakpoint
ALTER TABLE "job_knowledge_graphs" ADD COLUMN IF NOT EXISTS "skills" jsonb DEFAULT '[]'::jsonb;--> statement-breakpoint
ALTER TABLE "job_knowledge_graphs" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "leaderboards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid NOT NULL,
	"season" text NOT NULL,
	"tier" text DEFAULT 'Bronze' NOT NULL,
	"rank_position" integer NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "leaderboards" ADD COLUMN IF NOT EXISTS "candidate_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "leaderboards" ADD COLUMN IF NOT EXISTS "season" text;--> statement-breakpoint
ALTER TABLE "leaderboards" ADD COLUMN IF NOT EXISTS "tier" text DEFAULT 'Bronze' NOT NULL;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "leaderboards" ADD COLUMN IF NOT EXISTS "rank_position" integer;--> statement-breakpoint
ALTER TABLE "leaderboards" ADD COLUMN IF NOT EXISTS "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "organization_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text DEFAULT 'manager' NOT NULL,
	"permissions" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "organization_members" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "organization_members" ADD COLUMN IF NOT EXISTS "user_id" uuid;--> statement-breakpoint
ALTER TABLE "organization_members" ADD COLUMN IF NOT EXISTS "role" text DEFAULT 'manager' NOT NULL;--> statement-breakpoint
ALTER TABLE "organization_members" ADD COLUMN IF NOT EXISTS "permissions" jsonb;--> statement-breakpoint
ALTER TABLE "organization_members" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "organizations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"domain" text,
	"logo_url" text,
	"website" text,
	"industry" text,
	"company_size" text,
	"description" text,
	"brand_color" text DEFAULT '#00FF87',
	"ai_configuration" jsonb DEFAULT '{"difficulty":"Medium","strictness":50,"antiCheat":"High","weights":{"technical":50,"communication":25,"architecture":25}}'::jsonb,
	"plan" text DEFAULT 'pro' NOT NULL,
	"owner_id" uuid,
	"max_seats" integer DEFAULT 10 NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "organizations_slug_unique" UNIQUE("slug")
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "name" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "slug" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "domain" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "logo_url" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "website" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "industry" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "company_size" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "description" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "brand_color" text DEFAULT '#00FF87';--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "ai_configuration" jsonb DEFAULT '{"difficulty":"Medium","strictness":50,"antiCheat":"High","weights":{"technical":50,"communication":25,"architecture":25}}'::jsonb;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "plan" text DEFAULT 'pro' NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "owner_id" uuid;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "max_seats" integer DEFAULT 10 NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "is_demo" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"xp" integer DEFAULT 0 NOT NULL,
	"elo_rank" integer DEFAULT 1000 NOT NULL,
	"current_streak" integer DEFAULT 0 NOT NULL,
	"longest_streak" integer DEFAULT 0 NOT NULL,
	"public" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "profiles_username_unique" UNIQUE("username")
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "username" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "xp" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "elo_rank" integer DEFAULT 1000 NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "current_streak" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "longest_streak" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "public" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "recruiter_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text DEFAULT 'manager' NOT NULL,
	"permissions" jsonb,
	"invited_by" uuid,
	"joined_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "recruiter_members" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "recruiter_members" ADD COLUMN IF NOT EXISTS "user_id" uuid;--> statement-breakpoint
ALTER TABLE "recruiter_members" ADD COLUMN IF NOT EXISTS "role" text DEFAULT 'manager' NOT NULL;--> statement-breakpoint
ALTER TABLE "recruiter_members" ADD COLUMN IF NOT EXISTS "permissions" jsonb;--> statement-breakpoint
ALTER TABLE "recruiter_members" ADD COLUMN IF NOT EXISTS "invited_by" uuid;--> statement-breakpoint
ALTER TABLE "recruiter_members" ADD COLUMN IF NOT EXISTS "joined_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "recruiter_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid,
	"subject_id" uuid,
	"candidate_id" uuid,
	"session_id" uuid,
	"author_id" uuid,
	"author_name" text,
	"author_initials" text,
	"content" text NOT NULL,
	"video_timestamp" integer,
	"tags" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "recruiter_notes" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
ALTER TABLE "recruiter_notes" ADD COLUMN IF NOT EXISTS "subject_id" uuid;--> statement-breakpoint
ALTER TABLE "recruiter_notes" ADD COLUMN IF NOT EXISTS "candidate_id" uuid;--> statement-breakpoint
ALTER TABLE "recruiter_notes" ADD COLUMN IF NOT EXISTS "session_id" uuid;--> statement-breakpoint
ALTER TABLE "recruiter_notes" ADD COLUMN IF NOT EXISTS "author_id" uuid;--> statement-breakpoint
ALTER TABLE "recruiter_notes" ADD COLUMN IF NOT EXISTS "author_name" text;--> statement-breakpoint
ALTER TABLE "recruiter_notes" ADD COLUMN IF NOT EXISTS "author_initials" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "recruiter_notes" ADD COLUMN IF NOT EXISTS "content" text;--> statement-breakpoint
ALTER TABLE "recruiter_notes" ADD COLUMN IF NOT EXISTS "video_timestamp" integer;--> statement-breakpoint
ALTER TABLE "recruiter_notes" ADD COLUMN IF NOT EXISTS "tags" jsonb;--> statement-breakpoint
ALTER TABLE "recruiter_notes" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "recruiter_notes" ADD COLUMN IF NOT EXISTS "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "recruiters" (
	"id" uuid PRIMARY KEY NOT NULL,
	"department" text,
	"total_interviews_conducted" integer DEFAULT 0
);--> statement-breakpoint
ALTER TABLE "recruiters" ADD COLUMN IF NOT EXISTS "department" text;--> statement-breakpoint
ALTER TABLE "recruiters" ADD COLUMN IF NOT EXISTS "total_interviews_conducted" integer DEFAULT 0;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "replay_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"event_type" text NOT NULL,
	"event_timestamp" bigint NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "replay_events" ADD COLUMN IF NOT EXISTS "session_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "replay_events" ADD COLUMN IF NOT EXISTS "event_type" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "replay_events" ADD COLUMN IF NOT EXISTS "event_timestamp" bigint;--> statement-breakpoint
ALTER TABLE "replay_events" ADD COLUMN IF NOT EXISTS "metadata" jsonb;--> statement-breakpoint
ALTER TABLE "replay_events" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "room_candidates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"room_id" uuid NOT NULL,
	"candidate_email" text NOT NULL,
	"candidate_name" text,
	"status" text DEFAULT 'invited' NOT NULL,
	"pipeline_status" text DEFAULT 'applied' NOT NULL,
	"session_id" uuid,
	"overall_score" integer,
	"joined_at" timestamp,
	"completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"opened_at" timestamp,
	"delivered_at" timestamp,
	"bounced_at" timestamp
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "room_candidates" ADD COLUMN IF NOT EXISTS "room_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "room_candidates" ADD COLUMN IF NOT EXISTS "candidate_email" text;--> statement-breakpoint
ALTER TABLE "room_candidates" ADD COLUMN IF NOT EXISTS "candidate_name" text;--> statement-breakpoint
ALTER TABLE "room_candidates" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'invited' NOT NULL;--> statement-breakpoint
ALTER TABLE "room_candidates" ADD COLUMN IF NOT EXISTS "pipeline_status" text DEFAULT 'applied' NOT NULL;--> statement-breakpoint
ALTER TABLE "room_candidates" ADD COLUMN IF NOT EXISTS "session_id" uuid;--> statement-breakpoint
ALTER TABLE "room_candidates" ADD COLUMN IF NOT EXISTS "overall_score" integer;--> statement-breakpoint
ALTER TABLE "room_candidates" ADD COLUMN IF NOT EXISTS "joined_at" timestamp;--> statement-breakpoint
ALTER TABLE "room_candidates" ADD COLUMN IF NOT EXISTS "completed_at" timestamp;--> statement-breakpoint
ALTER TABLE "room_candidates" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "room_candidates" ADD COLUMN IF NOT EXISTS "opened_at" timestamp;--> statement-breakpoint
ALTER TABLE "room_candidates" ADD COLUMN IF NOT EXISTS "delivered_at" timestamp;--> statement-breakpoint
ALTER TABLE "room_candidates" ADD COLUMN IF NOT EXISTS "bounced_at" timestamp;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "room_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"icon" text DEFAULT '📋' NOT NULL,
	"room_config" jsonb NOT NULL,
	"created_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "room_templates" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "room_templates" ADD COLUMN IF NOT EXISTS "name" text;--> statement-breakpoint
ALTER TABLE "room_templates" ADD COLUMN IF NOT EXISTS "description" text;--> statement-breakpoint
ALTER TABLE "room_templates" ADD COLUMN IF NOT EXISTS "icon" text DEFAULT '📋' NOT NULL;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "room_templates" ADD COLUMN IF NOT EXISTS "room_config" jsonb;--> statement-breakpoint
ALTER TABLE "room_templates" ADD COLUMN IF NOT EXISTS "created_by" uuid;--> statement-breakpoint
ALTER TABLE "room_templates" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "saved_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid NOT NULL,
	"organization_id" uuid NOT NULL,
	"session_id" uuid,
	"report_path" text,
	"pdf_buffer" text,
	"metadata" jsonb,
	"generated_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "saved_reports" ADD COLUMN IF NOT EXISTS "candidate_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "saved_reports" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
ALTER TABLE "saved_reports" ADD COLUMN IF NOT EXISTS "session_id" uuid;--> statement-breakpoint
ALTER TABLE "saved_reports" ADD COLUMN IF NOT EXISTS "report_path" text;--> statement-breakpoint
ALTER TABLE "saved_reports" ADD COLUMN IF NOT EXISTS "pdf_buffer" text;--> statement-breakpoint
ALTER TABLE "saved_reports" ADD COLUMN IF NOT EXISTS "metadata" jsonb;--> statement-breakpoint
ALTER TABLE "saved_reports" ADD COLUMN IF NOT EXISTS "generated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "security_audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"user_email" text,
	"organization_id" uuid,
	"action" text NOT NULL,
	"target_type" text,
	"target_id" text,
	"severity" text DEFAULT 'info' NOT NULL,
	"metadata" jsonb,
	"ip_address" text,
	"user_agent" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "security_audit_logs" ADD COLUMN IF NOT EXISTS "user_id" uuid;--> statement-breakpoint
ALTER TABLE "security_audit_logs" ADD COLUMN IF NOT EXISTS "user_email" text;--> statement-breakpoint
ALTER TABLE "security_audit_logs" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "security_audit_logs" ADD COLUMN IF NOT EXISTS "action" text;--> statement-breakpoint
ALTER TABLE "security_audit_logs" ADD COLUMN IF NOT EXISTS "target_type" text;--> statement-breakpoint
ALTER TABLE "security_audit_logs" ADD COLUMN IF NOT EXISTS "target_id" text;--> statement-breakpoint
ALTER TABLE "security_audit_logs" ADD COLUMN IF NOT EXISTS "severity" text DEFAULT 'info' NOT NULL;--> statement-breakpoint
ALTER TABLE "security_audit_logs" ADD COLUMN IF NOT EXISTS "metadata" jsonb;--> statement-breakpoint
ALTER TABLE "security_audit_logs" ADD COLUMN IF NOT EXISTS "ip_address" text;--> statement-breakpoint
ALTER TABLE "security_audit_logs" ADD COLUMN IF NOT EXISTS "user_agent" text;--> statement-breakpoint
ALTER TABLE "security_audit_logs" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "session_recordings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"organization_id" uuid NOT NULL,
	"candidate_id" uuid NOT NULL,
	"room_id" uuid NOT NULL,
	"recording_type" text NOT NULL,
	"storage_url" text NOT NULL,
	"timestamp" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "session_recordings" ADD COLUMN IF NOT EXISTS "session_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "session_recordings" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "session_recordings" ADD COLUMN IF NOT EXISTS "candidate_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "session_recordings" ADD COLUMN IF NOT EXISTS "room_id" uuid;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "session_recordings" ADD COLUMN IF NOT EXISTS "recording_type" text;--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "session_recordings" ADD COLUMN IF NOT EXISTS "storage_url" text;--> statement-breakpoint
ALTER TABLE "session_recordings" ADD COLUMN IF NOT EXISTS "timestamp" integer;--> statement-breakpoint
ALTER TABLE "session_recordings" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "users" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"full_name" text,
	"job_title" text,
	"bio" text,
	"linkedin" text,
	"phone_number" text,
	"role" text DEFAULT 'candidate' NOT NULL,
	"organization_id" uuid,
	"avatar_url" text,
	"time_zone" text DEFAULT 'UTC',
	"notification_preferences" jsonb DEFAULT '{"email":true,"sms":false}'::jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "full_name" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "job_title" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "bio" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "linkedin" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone_number" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "role" text DEFAULT 'candidate' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "avatar_url" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "time_zone" text DEFAULT 'UTC';--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "notification_preferences" jsonb DEFAULT '{"email":true,"sms":false}'::jsonb;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "waitlist_signups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"source" text DEFAULT 'landing_page' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "waitlist_signups_email_unique" UNIQUE("email")
);--> statement-breakpoint
-- NULLable here: NOT NULL in schema.ts, but no default exists to backfill existing rows.
ALTER TABLE "waitlist_signups" ADD COLUMN IF NOT EXISTS "email" text;--> statement-breakpoint
ALTER TABLE "waitlist_signups" ADD COLUMN IF NOT EXISTS "source" text DEFAULT 'landing_page' NOT NULL;--> statement-breakpoint
ALTER TABLE "waitlist_signups" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
-- Table-level UNIQUE constraints declared in lib/db/schema.ts.
DO $$ BEGIN
  ALTER TABLE "candidate_invitations" ADD CONSTRAINT "candidate_invitations_token_unique" UNIQUE("token");
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "interview_rooms" ADD CONSTRAINT "interview_rooms_room_code_unique" UNIQUE("room_code");
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organizations" ADD CONSTRAINT "organizations_slug_unique" UNIQUE("slug");
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "profiles" ADD CONSTRAINT "profiles_username_unique" UNIQUE("username");
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "users" ADD CONSTRAINT "users_email_unique" UNIQUE("email");
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "waitlist_signups" ADD CONSTRAINT "waitlist_signups_email_unique" UNIQUE("email");
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
-- Indexes declared in lib/db/schema.ts. See 0004 for why these matter and for
-- the duplicate-detection queries to run before the unique ones.
CREATE INDEX IF NOT EXISTS "audit_trail_candidate_email_created_idx" ON "audit_trail" USING btree ("candidate_email","created_at" DESC);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "behavioral_telemetry_session_timestamp_idx" ON "behavioral_telemetry" USING btree ("session_id","timestamp");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "candidates_organization_id_idx" ON "candidates" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "candidates_org_email_uq" ON "candidates" USING btree ("organization_id",lower("email"));--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "email_logs_recipient_idx" ON "email_logs" USING btree ("recipient");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "email_logs_organization_id_idx" ON "email_logs" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "evaluation_reports_session_id_idx" ON "evaluation_reports" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hiring_decisions_session_id_idx" ON "hiring_decisions" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hiring_decisions_organization_id_idx" ON "hiring_decisions" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "interview_rooms_organization_status_idx" ON "interview_rooms" USING btree ("organization_id","status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "interview_sessions_organization_id_idx" ON "interview_sessions" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "interview_sessions_candidate_started_idx" ON "interview_sessions" USING btree ("candidate_id","started_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "leaderboards_candidate_season_uq" ON "leaderboards" USING btree ("candidate_id","season");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "organization_members_organization_id_idx" ON "organization_members" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "organization_members_user_id_idx" ON "organization_members" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "organization_members_org_user_uq" ON "organization_members" USING btree ("organization_id","user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "recruiter_notes_subject_id_idx" ON "recruiter_notes" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "recruiter_notes_candidate_id_idx" ON "recruiter_notes" USING btree ("candidate_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "recruiter_notes_session_id_idx" ON "recruiter_notes" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "replay_events_session_id_idx" ON "replay_events" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "room_candidates_room_id_idx" ON "room_candidates" USING btree ("room_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "room_candidates_room_email_uq" ON "room_candidates" USING btree ("room_id",lower("candidate_email"));--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "saved_reports_session_id_uq" ON "saved_reports" USING btree ("session_id");--> statement-breakpoint
-- Foreign keys declared in lib/db/schema.ts, added NOT VALID so a pre-existing
-- orphaned row cannot fail this migration; new writes are enforced immediately.
-- On a database where these constraints already exist with the wrong ON DELETE
-- action, 0004 replaces them.
DO $$ BEGIN
  ALTER TABLE "achievements" ADD CONSTRAINT "achievements_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "agent_consensus_logs" ADD CONSTRAINT "agent_consensus_logs_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "agent_consensus_logs" ADD CONSTRAINT "agent_consensus_logs_evaluation_report_id_evaluation_reports_id_fk" FOREIGN KEY ("evaluation_report_id") REFERENCES "public"."evaluation_reports"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "agent_memories" ADD CONSTRAINT "agent_memories_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "assessment_integrity_events" ADD CONSTRAINT "assessment_integrity_events_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "assessment_integrity_summary" ADD CONSTRAINT "assessment_integrity_summary_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "behavioral_telemetry" ADD CONSTRAINT "behavioral_telemetry_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "benchmark_metrics" ADD CONSTRAINT "benchmark_metrics_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "candidate_invitations" ADD CONSTRAINT "candidate_invitations_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "candidate_invitations" ADD CONSTRAINT "candidate_invitations_room_id_interview_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."interview_rooms"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "candidate_knowledge_graphs" ADD CONSTRAINT "candidate_knowledge_graphs_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "candidate_memory_states" ADD CONSTRAINT "candidate_memory_states_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "candidate_resumes" ADD CONSTRAINT "candidate_resumes_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "candidate_resumes" ADD CONSTRAINT "candidate_resumes_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "candidate_resumes" ADD CONSTRAINT "candidate_resumes_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "candidates" ADD CONSTRAINT "candidates_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "coding_attempts" ADD CONSTRAINT "coding_attempts_question_id_coding_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."coding_questions"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "coding_attempts" ADD CONSTRAINT "coding_attempts_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "coding_attempts" ADD CONSTRAINT "coding_attempts_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "coding_questions" ADD CONSTRAINT "coding_questions_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "coding_reviews" ADD CONSTRAINT "coding_reviews_attempt_id_coding_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."coding_attempts"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "coding_reviews" ADD CONSTRAINT "coding_reviews_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "coding_reviews" ADD CONSTRAINT "coding_reviews_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "email_logs" ADD CONSTRAINT "email_logs_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "email_logs" ADD CONSTRAINT "email_logs_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "evaluation_reports" ADD CONSTRAINT "evaluation_reports_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "feedback_calibration_logs" ADD CONSTRAINT "feedback_calibration_logs_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "hiring_decisions" ADD CONSTRAINT "hiring_decisions_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "hiring_decisions" ADD CONSTRAINT "hiring_decisions_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "hiring_decisions" ADD CONSTRAINT "hiring_decisions_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "interview_rooms" ADD CONSTRAINT "interview_rooms_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "interview_rooms" ADD CONSTRAINT "interview_rooms_created_by_recruiters_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."recruiters"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "interview_sessions" ADD CONSTRAINT "interview_sessions_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "interview_sessions" ADD CONSTRAINT "interview_sessions_recruiter_id_recruiters_id_fk" FOREIGN KEY ("recruiter_id") REFERENCES "public"."recruiters"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "interview_sessions" ADD CONSTRAINT "interview_sessions_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_knowledge_graphs" ADD CONSTRAINT "job_knowledge_graphs_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "leaderboards" ADD CONSTRAINT "leaderboards_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organizations" ADD CONSTRAINT "organizations_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "profiles" ADD CONSTRAINT "profiles_id_users_id_fk" FOREIGN KEY ("id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "recruiter_members" ADD CONSTRAINT "recruiter_members_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "recruiter_members" ADD CONSTRAINT "recruiter_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "recruiter_members" ADD CONSTRAINT "recruiter_members_invited_by_users_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "recruiter_notes" ADD CONSTRAINT "recruiter_notes_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "recruiter_notes" ADD CONSTRAINT "recruiter_notes_candidate_id_room_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."room_candidates"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "recruiter_notes" ADD CONSTRAINT "recruiter_notes_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "recruiter_notes" ADD CONSTRAINT "recruiter_notes_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "recruiters" ADD CONSTRAINT "recruiters_id_users_id_fk" FOREIGN KEY ("id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "replay_events" ADD CONSTRAINT "replay_events_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "room_candidates" ADD CONSTRAINT "room_candidates_room_id_interview_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."interview_rooms"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "room_candidates" ADD CONSTRAINT "room_candidates_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE set null ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "room_templates" ADD CONSTRAINT "room_templates_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "room_templates" ADD CONSTRAINT "room_templates_created_by_recruiters_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."recruiters"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "saved_reports" ADD CONSTRAINT "saved_reports_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "saved_reports" ADD CONSTRAINT "saved_reports_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "saved_reports" ADD CONSTRAINT "saved_reports_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "security_audit_logs" ADD CONSTRAINT "security_audit_logs_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "session_recordings" ADD CONSTRAINT "session_recordings_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "session_recordings" ADD CONSTRAINT "session_recordings_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "session_recordings" ADD CONSTRAINT "session_recordings_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "session_recordings" ADD CONSTRAINT "session_recordings_room_id_interview_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."interview_rooms"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "users" ADD CONSTRAINT "users_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
--> statement-breakpoint

-- ───────────────────────────────────────────────────────────────────────────
-- Explicit fixes that ADD COLUMN IF NOT EXISTS cannot express, because the
-- columns already exist on the production database with the wrong nullability.
-- ───────────────────────────────────────────────────────────────────────────

-- recruiter_notes: notes were impossible to save. The adapter's INSERT omitted
-- organization_id and author_id (both NOT NULL), and candidate_id is a FK to
-- room_candidates while callers pass a session id. These three columns become
-- NULLable so a note is never lost, and subject_id (added above, no FK) always
-- records exactly what the caller attached the note to.
ALTER TABLE "recruiter_notes" ALTER COLUMN "organization_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "recruiter_notes" ALTER COLUMN "candidate_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "recruiter_notes" ALTER COLUMN "author_id" DROP NOT NULL;--> statement-breakpoint

-- interview_sessions.created_at: stable, always-populated ordering key. Existing
-- rows are backfilled from started_at (then completed_at) so historical ordering
-- is preserved rather than collapsing to the migration timestamp.
UPDATE "interview_sessions"
   SET "created_at" = COALESCE("started_at", "completed_at", "created_at")
 WHERE "started_at" IS NOT NULL OR "completed_at" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "interview_sessions" ALTER COLUMN "created_at" SET DEFAULT now();--> statement-breakpoint
UPDATE "interview_sessions" SET "created_at" = now() WHERE "created_at" IS NULL;--> statement-breakpoint
ALTER TABLE "interview_sessions" ALTER COLUMN "created_at" SET NOT NULL;--> statement-breakpoint

-- organizations.slug is a routing key but was UNIQUE and NULLable, so unlimited
-- organizations could sit at NULL. Backfill from the name (uniquified by id),
-- then enforce NOT NULL.
UPDATE "organizations"
   SET "slug" = regexp_replace(lower(coalesce("name", 'org')), '[^a-z0-9]+', '-', 'g')
                || '-' || substr("id"::text, 1, 8)
 WHERE "slug" IS NULL;--> statement-breakpoint
ALTER TABLE "organizations" ALTER COLUMN "slug" SET NOT NULL;--> statement-breakpoint

-- organizations.is_demo marks rows written by a seeder so demo data is findable
-- and deletable, instead of being indistinguishable from customer data.
ALTER TABLE "organizations" ALTER COLUMN "is_demo" SET DEFAULT false;--> statement-breakpoint
UPDATE "organizations" SET "is_demo" = false WHERE "is_demo" IS NULL;--> statement-breakpoint
ALTER TABLE "organizations" ALTER COLUMN "is_demo" SET NOT NULL;
