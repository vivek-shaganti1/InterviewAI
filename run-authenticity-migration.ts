import "./lib/db/env-setup";
import { db } from "./lib/db/adapters/postgres";
import { sql } from "drizzle-orm";

async function runMigration() {
  console.log("Starting SQL migration for authenticity tracking...");
  try {
    await db.execute(sql`
      ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "authenticity_score" integer;
    `);
    console.log("Added authenticity_score column.");

    await db.execute(sql`
      ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "truth_confidence_score" integer;
    `);
    console.log("Added truth_confidence_score column.");

    await db.execute(sql`
      ALTER TABLE "hiring_decisions" ADD COLUMN IF NOT EXISTS "contradiction_list" jsonb;
    `);
    console.log("Added contradiction_list column.");

    console.log("SQL migration completed successfully!");
  } catch (err) {
    console.error("Migration failed:", err);
  }
}

runMigration();
