import dotenv from "dotenv";
dotenv.config({ path: "/Users/vivekshaganti/Desktop/Projects/ai-interview-prep/.env.local" });

import { db } from "/Users/vivekshaganti/Desktop/Projects/ai-interview-prep/lib/db/adapters/postgres";
import { sql } from "drizzle-orm";

async function runMigration() {
  console.log("Starting SQL migration for integrity tracking...");
  try {
    // 1. Add integrity_status column to interview_sessions
    await db.execute(sql`
      ALTER TABLE "interview_sessions" ADD COLUMN IF NOT EXISTS "integrity_status" text DEFAULT 'GOOD';
    `);
    console.log("Added integrity_status column successfully.");

    // 2. Create assessment_integrity_events table
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "assessment_integrity_events" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid,
        "session_id" uuid NOT NULL REFERENCES "interview_sessions"("id") ON DELETE CASCADE,
        "event_type" text NOT NULL,
        "event_data" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "created_at" timestamp NOT NULL DEFAULT now()
      );
    `);
    console.log("Created assessment_integrity_events table successfully.");

    // 3. Create assessment_integrity_summary table
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "assessment_integrity_summary" (
        "session_id" uuid PRIMARY KEY REFERENCES "interview_sessions"("id") ON DELETE CASCADE,
        "user_id" uuid,
        "integrity_score" integer NOT NULL DEFAULT 100,
        "risk_level" text NOT NULL DEFAULT 'Low',
        "tab_switches" integer NOT NULL DEFAULT 0,
        "fullscreen_exits" integer NOT NULL DEFAULT 0,
        "copy_attempts" integer NOT NULL DEFAULT 0,
        "paste_attempts" integer NOT NULL DEFAULT 0,
        "focus_loss_duration" integer NOT NULL DEFAULT 0,
        "created_at" timestamp NOT NULL DEFAULT now(),
        "updated_at" timestamp NOT NULL DEFAULT now()
      );
    `);
    console.log("Created assessment_integrity_summary table successfully.");

    console.log("SQL migration completed successfully!");
  } catch (err) {
    console.error("Migration failed:", err);
  }
}

runMigration();
