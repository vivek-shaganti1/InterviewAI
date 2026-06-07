import dotenv from "dotenv"; 
dotenv.config({ path: "/Users/vivekshaganti/Desktop/Projects/ai-interview-prep/.env.local" });

async function run() {
  try {
    const { db } = await import("../lib/db/adapters/postgres");
    const { sql } = await import("drizzle-orm");

    const dbClient = db!;

    console.log("=== PHASE 6: ROW LEVEL SECURITY VERIFICATION ===");

    // Query RLS status for public tables
    const rlsStatus = await dbClient.execute(sql`
      SELECT tablename, rowsecurity 
      FROM pg_tables 
      WHERE schemaname = 'public'
      ORDER BY tablename;
    `);

    console.log("\nRLS Status per Table:");
    console.log(JSON.stringify(rlsStatus, null, 2));

    // Query active policies
    const activePolicies = await dbClient.execute(sql`
      SELECT tablename, policyname, cmd, roles, qual, with_check
      FROM pg_policies
      WHERE schemaname = 'public'
      ORDER BY tablename, policyname;
    `);

    console.log("\nActive Database Policies:");
    console.log(JSON.stringify(activePolicies, null, 2));

    process.exit(0);
  } catch (err: any) {
    console.error("RLS verification failed:", err);
    process.exit(1);
  }
}

run();
