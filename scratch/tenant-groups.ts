import dotenv from "dotenv"; 
dotenv.config({ path: "/Users/vivekshaganti/Desktop/Projects/ai-interview-prep/.env.local" });

async function run() {
  try {
    const { db } = await import("../lib/db/adapters/postgres");
    const { 
      organizationMembers, 
      candidates, 
      interviewRooms
    } = await import("../lib/db/schema");
    const { sql } = await import("drizzle-orm");

    const dbClient = db!;

    console.log("=== SQL TENANCY GROUP COUNTS ===");

    // 1. organization_members group counts
    const membersGroup = await dbClient.select({
      orgId: organizationMembers.organizationId,
      count: sql<number>`count(*)`
    })
    .from(organizationMembers)
    .groupBy(organizationMembers.organizationId);

    console.log("\nMembers per organization_id:");
    console.log(JSON.stringify(membersGroup, null, 2));

    // 2. candidates group counts
    const candidatesGroup = await dbClient.select({
      orgId: candidates.organizationId,
      count: sql<number>`count(*)`
    })
    .from(candidates)
    .groupBy(candidates.organizationId);

    console.log("\nCandidates per organization_id:");
    console.log(JSON.stringify(candidatesGroup, null, 2));

    // 3. interview_rooms group counts
    const roomsGroup = await dbClient.select({
      orgId: interviewRooms.organizationId,
      count: sql<number>`count(*)`
    })
    .from(interviewRooms)
    .groupBy(interviewRooms.organizationId);

    console.log("\nInterview Rooms per organization_id:");
    console.log(JSON.stringify(roomsGroup, null, 2));

    process.exit(0);
  } catch (err: any) {
    console.error("Group counts script failed:", err);
    process.exit(1);
  }
}

run();
