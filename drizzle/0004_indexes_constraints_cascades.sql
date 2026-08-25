-- ═══════════════════════════════════════════════════════════════════════════
-- 0004 — Indexes, uniqueness guarantees, and delete cascades
--
-- Run 0003_schema_convergence.sql first: this migration assumes every table and
-- column in lib/db/schema.ts exists.
--
-- Three problems are addressed:
--   1. The database had ZERO indexes. Every foreign key column was unindexed,
--      so every hot path (dashboards, room candidate lists, replay, analytics)
--      did a sequential scan.
--   2. Nothing stopped duplicate rows. The application used select-then-insert,
--      which under READ COMMITTED offers no protection at all against two
--      concurrent requests both finding "no existing row" and both inserting.
--   3. Every foreign key was ON DELETE NO ACTION, so an organization or a room
--      could never be deleted once it had a single child row, and there was no
--      way to erase a candidate on request.
--
-- ⚠️ RUN THESE FIRST — the unique indexes below WILL FAIL if the data already
-- contains duplicates. Each query returns the offending groups; resolve them
-- (merge or delete the extras) before applying this migration.
--
--   -- candidates(organization_id, lower(email))
--   SELECT organization_id, lower(email) AS email, count(*), array_agg(id)
--     FROM candidates
--    GROUP BY 1, 2 HAVING count(*) > 1;
--
--   -- room_candidates(room_id, lower(candidate_email))
--   SELECT room_id, lower(candidate_email) AS email, count(*), array_agg(id)
--     FROM room_candidates
--    GROUP BY 1, 2 HAVING count(*) > 1;
--
--   -- organization_members(organization_id, user_id)
--   SELECT organization_id, user_id, count(*), array_agg(id)
--     FROM organization_members
--    GROUP BY 1, 2 HAVING count(*) > 1;
--
--   -- leaderboards(candidate_id, season)
--   SELECT candidate_id, season, count(*), array_agg(id)
--     FROM leaderboards
--    GROUP BY 1, 2 HAVING count(*) > 1;
--
--   -- saved_reports(session_id)
--   SELECT session_id, count(*), array_agg(id)
--     FROM saved_reports
--    WHERE session_id IS NOT NULL
--    GROUP BY 1 HAVING count(*) > 1;
--
-- NOTE ON CONCURRENCY: these are plain (non-CONCURRENT) CREATE INDEX statements,
-- because CREATE INDEX CONCURRENTLY cannot run inside the transaction a
-- migration executes in. They take a write lock on each table for the duration
-- of the build. On a small-to-medium dataset that is a short pause; on a large
-- one, build them by hand with CONCURRENTLY outside the migration first — the
-- IF NOT EXISTS clauses then make this migration a no-op for them.
-- ═══════════════════════════════════════════════════════════════════════════

-- Tenant scoping — every list view filters by organization.
CREATE INDEX IF NOT EXISTS "candidates_organization_id_idx" ON "candidates" ("organization_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "interview_sessions_organization_id_idx" ON "interview_sessions" ("organization_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hiring_decisions_organization_id_idx" ON "hiring_decisions" ("organization_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "email_logs_organization_id_idx" ON "email_logs" ("organization_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "organization_members_organization_id_idx" ON "organization_members" ("organization_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "organization_members_user_id_idx" ON "organization_members" ("user_id");--> statement-breakpoint
-- "Latest session for this candidate" — matches the adapter's ORDER BY
-- started_at DESC NULLS LAST, so the index can satisfy the sort directly.
CREATE INDEX IF NOT EXISTS "interview_sessions_candidate_started_idx" ON "interview_sessions" ("candidate_id", "started_at" DESC NULLS LAST);--> statement-breakpoint
-- Session detail / replay: everything fanned out from one session id.
CREATE INDEX IF NOT EXISTS "evaluation_reports_session_id_idx" ON "evaluation_reports" ("session_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "behavioral_telemetry_session_timestamp_idx" ON "behavioral_telemetry" ("session_id", "timestamp");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "replay_events_session_id_idx" ON "replay_events" ("session_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hiring_decisions_session_id_idx" ON "hiring_decisions" ("session_id");--> statement-breakpoint
-- Rooms, invitations and email delivery lookups.
CREATE INDEX IF NOT EXISTS "room_candidates_room_id_idx" ON "room_candidates" ("room_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "interview_rooms_organization_status_idx" ON "interview_rooms" ("organization_id", "status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "email_logs_recipient_idx" ON "email_logs" ("recipient");--> statement-breakpoint
-- Invite token lookup is the candidate's entry point on every page load.
-- candidate_invitations.token already carries a UNIQUE constraint, which is
-- backed by a unique index, so no separate index is created for it.
-- Audit trail is queried as "most recent activity for this candidate email".
CREATE INDEX IF NOT EXISTS "audit_trail_candidate_email_created_idx" ON "audit_trail" ("candidate_email", "created_at" DESC);--> statement-breakpoint
-- Recruiter notes are matched on whichever id the caller holds.
CREATE INDEX IF NOT EXISTS "recruiter_notes_subject_id_idx" ON "recruiter_notes" ("subject_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "recruiter_notes_candidate_id_idx" ON "recruiter_notes" ("candidate_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "recruiter_notes_session_id_idx" ON "recruiter_notes" ("session_id");--> statement-breakpoint
-- ───────────────────────────────────────────────────────────────────────────
-- Uniqueness. These replace select-then-insert races with a constraint the
-- database enforces, and give the adapters a conflict target for ON CONFLICT
-- DO UPDATE. Emails are compared case-insensitively: "Sam@x.com" and
-- "sam@x.com" are the same person.
-- ───────────────────────────────────────────────────────────────────────────
CREATE UNIQUE INDEX IF NOT EXISTS "candidates_org_email_uq" ON "candidates" ("organization_id", lower("email"));--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "room_candidates_room_email_uq" ON "room_candidates" ("room_id", lower("candidate_email"));--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "organization_members_org_user_uq" ON "organization_members" ("organization_id", "user_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "leaderboards_candidate_season_uq" ON "leaderboards" ("candidate_id", "season");--> statement-breakpoint
-- One saved report per session. Also serves as the session_id index, so no
-- separate non-unique index is created.
CREATE UNIQUE INDEX IF NOT EXISTS "saved_reports_session_id_uq" ON "saved_reports" ("session_id");--> statement-breakpoint
-- ───────────────────────────────────────────────────────────────────────────
-- Delete behaviour. Owned rows cascade; references that should outlive their
-- target are set to NULL. Without this, PostgresRoomRepository.delete() threw a
-- foreign key violation the moment a room had a single candidate, and there was
-- no path to erase a candidate on a GDPR request at all.
--
-- Deleting a candidate now removes their sessions, and every session-owned
-- table cascades from there. room_candidates.session_id is SET NULL, because
-- the pipeline row should survive its interview being deleted.
--
-- This list is generated from the onDelete options declared in lib/db/schema.ts,
-- so the two cannot drift. Each constraint is dropped by name first;
-- DROP CONSTRAINT IF EXISTS makes that safe where it was never created.
-- ───────────────────────────────────────────────────────────────────────────
ALTER TABLE "achievements" DROP CONSTRAINT IF EXISTS "achievements_candidate_id_candidates_id_fk";--> statement-breakpoint
ALTER TABLE "achievements" ADD CONSTRAINT "achievements_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "agent_consensus_logs" DROP CONSTRAINT IF EXISTS "agent_consensus_logs_session_id_interview_sessions_id_fk";--> statement-breakpoint
ALTER TABLE "agent_consensus_logs" ADD CONSTRAINT "agent_consensus_logs_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "agent_consensus_logs" DROP CONSTRAINT IF EXISTS "agent_consensus_logs_evaluation_report_id_evaluation_reports_id_fk";--> statement-breakpoint
ALTER TABLE "agent_consensus_logs" ADD CONSTRAINT "agent_consensus_logs_evaluation_report_id_evaluation_reports_id_fk" FOREIGN KEY ("evaluation_report_id") REFERENCES "public"."evaluation_reports"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "assessment_integrity_events" DROP CONSTRAINT IF EXISTS "assessment_integrity_events_session_id_interview_sessions_id_fk";--> statement-breakpoint
ALTER TABLE "assessment_integrity_events" ADD CONSTRAINT "assessment_integrity_events_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "assessment_integrity_summary" DROP CONSTRAINT IF EXISTS "assessment_integrity_summary_session_id_interview_sessions_id_fk";--> statement-breakpoint
ALTER TABLE "assessment_integrity_summary" ADD CONSTRAINT "assessment_integrity_summary_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "behavioral_telemetry" DROP CONSTRAINT IF EXISTS "behavioral_telemetry_session_id_interview_sessions_id_fk";--> statement-breakpoint
ALTER TABLE "behavioral_telemetry" ADD CONSTRAINT "behavioral_telemetry_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "candidate_invitations" DROP CONSTRAINT IF EXISTS "candidate_invitations_room_id_interview_rooms_id_fk";--> statement-breakpoint
ALTER TABLE "candidate_invitations" ADD CONSTRAINT "candidate_invitations_room_id_interview_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."interview_rooms"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "candidate_knowledge_graphs" DROP CONSTRAINT IF EXISTS "candidate_knowledge_graphs_candidate_id_candidates_id_fk";--> statement-breakpoint
ALTER TABLE "candidate_knowledge_graphs" ADD CONSTRAINT "candidate_knowledge_graphs_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "candidate_memory_states" DROP CONSTRAINT IF EXISTS "candidate_memory_states_session_id_interview_sessions_id_fk";--> statement-breakpoint
ALTER TABLE "candidate_memory_states" ADD CONSTRAINT "candidate_memory_states_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "candidate_resumes" DROP CONSTRAINT IF EXISTS "candidate_resumes_candidate_id_candidates_id_fk";--> statement-breakpoint
ALTER TABLE "candidate_resumes" ADD CONSTRAINT "candidate_resumes_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "coding_attempts" DROP CONSTRAINT IF EXISTS "coding_attempts_question_id_coding_questions_id_fk";--> statement-breakpoint
ALTER TABLE "coding_attempts" ADD CONSTRAINT "coding_attempts_question_id_coding_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."coding_questions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "coding_attempts" DROP CONSTRAINT IF EXISTS "coding_attempts_session_id_interview_sessions_id_fk";--> statement-breakpoint
ALTER TABLE "coding_attempts" ADD CONSTRAINT "coding_attempts_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "coding_attempts" DROP CONSTRAINT IF EXISTS "coding_attempts_candidate_id_candidates_id_fk";--> statement-breakpoint
ALTER TABLE "coding_attempts" ADD CONSTRAINT "coding_attempts_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "coding_questions" DROP CONSTRAINT IF EXISTS "coding_questions_session_id_interview_sessions_id_fk";--> statement-breakpoint
ALTER TABLE "coding_questions" ADD CONSTRAINT "coding_questions_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "coding_reviews" DROP CONSTRAINT IF EXISTS "coding_reviews_attempt_id_coding_attempts_id_fk";--> statement-breakpoint
ALTER TABLE "coding_reviews" ADD CONSTRAINT "coding_reviews_attempt_id_coding_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."coding_attempts"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "coding_reviews" DROP CONSTRAINT IF EXISTS "coding_reviews_session_id_interview_sessions_id_fk";--> statement-breakpoint
ALTER TABLE "coding_reviews" ADD CONSTRAINT "coding_reviews_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "coding_reviews" DROP CONSTRAINT IF EXISTS "coding_reviews_candidate_id_candidates_id_fk";--> statement-breakpoint
ALTER TABLE "coding_reviews" ADD CONSTRAINT "coding_reviews_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "evaluation_reports" DROP CONSTRAINT IF EXISTS "evaluation_reports_session_id_interview_sessions_id_fk";--> statement-breakpoint
ALTER TABLE "evaluation_reports" ADD CONSTRAINT "evaluation_reports_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "feedback_calibration_logs" DROP CONSTRAINT IF EXISTS "feedback_calibration_logs_session_id_interview_sessions_id_fk";--> statement-breakpoint
ALTER TABLE "feedback_calibration_logs" ADD CONSTRAINT "feedback_calibration_logs_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "hiring_decisions" DROP CONSTRAINT IF EXISTS "hiring_decisions_session_id_interview_sessions_id_fk";--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD CONSTRAINT "hiring_decisions_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "hiring_decisions" DROP CONSTRAINT IF EXISTS "hiring_decisions_candidate_id_candidates_id_fk";--> statement-breakpoint
ALTER TABLE "hiring_decisions" ADD CONSTRAINT "hiring_decisions_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "interview_sessions" DROP CONSTRAINT IF EXISTS "interview_sessions_candidate_id_candidates_id_fk";--> statement-breakpoint
ALTER TABLE "interview_sessions" ADD CONSTRAINT "interview_sessions_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "leaderboards" DROP CONSTRAINT IF EXISTS "leaderboards_candidate_id_candidates_id_fk";--> statement-breakpoint
ALTER TABLE "leaderboards" ADD CONSTRAINT "leaderboards_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "recruiter_notes" DROP CONSTRAINT IF EXISTS "recruiter_notes_candidate_id_room_candidates_id_fk";--> statement-breakpoint
ALTER TABLE "recruiter_notes" ADD CONSTRAINT "recruiter_notes_candidate_id_room_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."room_candidates"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "recruiter_notes" DROP CONSTRAINT IF EXISTS "recruiter_notes_session_id_interview_sessions_id_fk";--> statement-breakpoint
ALTER TABLE "recruiter_notes" ADD CONSTRAINT "recruiter_notes_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "recruiter_notes" DROP CONSTRAINT IF EXISTS "recruiter_notes_author_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "recruiter_notes" ADD CONSTRAINT "recruiter_notes_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "replay_events" DROP CONSTRAINT IF EXISTS "replay_events_session_id_interview_sessions_id_fk";--> statement-breakpoint
ALTER TABLE "replay_events" ADD CONSTRAINT "replay_events_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "room_candidates" DROP CONSTRAINT IF EXISTS "room_candidates_room_id_interview_rooms_id_fk";--> statement-breakpoint
ALTER TABLE "room_candidates" ADD CONSTRAINT "room_candidates_room_id_interview_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."interview_rooms"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "room_candidates" DROP CONSTRAINT IF EXISTS "room_candidates_session_id_interview_sessions_id_fk";--> statement-breakpoint
ALTER TABLE "room_candidates" ADD CONSTRAINT "room_candidates_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE SET NULL ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "session_recordings" DROP CONSTRAINT IF EXISTS "session_recordings_session_id_interview_sessions_id_fk";--> statement-breakpoint
ALTER TABLE "session_recordings" ADD CONSTRAINT "session_recordings_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "session_recordings" DROP CONSTRAINT IF EXISTS "session_recordings_organization_id_organizations_id_fk";--> statement-breakpoint
ALTER TABLE "session_recordings" ADD CONSTRAINT "session_recordings_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "session_recordings" DROP CONSTRAINT IF EXISTS "session_recordings_candidate_id_candidates_id_fk";--> statement-breakpoint
ALTER TABLE "session_recordings" ADD CONSTRAINT "session_recordings_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE CASCADE ON UPDATE NO ACTION;--> statement-breakpoint
ALTER TABLE "session_recordings" DROP CONSTRAINT IF EXISTS "session_recordings_room_id_interview_rooms_id_fk";--> statement-breakpoint
ALTER TABLE "session_recordings" ADD CONSTRAINT "session_recordings_room_id_interview_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."interview_rooms"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
