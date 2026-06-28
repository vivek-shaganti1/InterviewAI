import "./lib/db/env-setup";
import { db } from "./lib/db/adapters/postgres";
import { sql } from "drizzle-orm";

async function runMigration() {
  console.log("Starting SQL migration for security audit logs...");
  try {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "security_audit_logs" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid,
        "user_email" text,
        "organization_id" uuid REFERENCES "organizations"("id") ON DELETE SET NULL,
        "action" text NOT NULL,
        "target_type" text,
        "target_id" text,
        "severity" text NOT NULL DEFAULT 'info',
        "metadata" jsonb,
        "ip_address" text,
        "user_agent" text,
        "created_at" timestamp NOT NULL DEFAULT now()
      );
    `);
    console.log("Created security_audit_logs table successfully.");

    // Enable RLS for security audit logs table
    await db.execute(sql`
      ALTER TABLE "security_audit_logs" ENABLE ROW LEVEL SECURITY;
    `);
    console.log("Enabled Row Level Security on security_audit_logs.");

    // Add RLS policy for security audit logs - allow organization managers and admins to select
    // their organization's audit logs, and service role to write
    await db.execute(sql`
      DROP POLICY IF EXISTS "Allow authenticated org members to read audit logs" ON "security_audit_logs";
      CREATE POLICY "Allow authenticated org members to read audit logs" ON "security_audit_logs"
        FOR SELECT
        TO authenticated
        USING (
          organization_id IN (
            SELECT organization_id FROM organization_members WHERE user_id = auth.uid()
          )
        );
    `);
    console.log("Created RLS policies on security_audit_logs.");

    console.log("SQL migration completed successfully!");
  } catch (err) {
    console.error("Migration failed:", err);
  }
}

runMigration();
