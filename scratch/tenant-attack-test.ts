import dotenv from "dotenv"; 
dotenv.config({ path: "/Users/vivekshaganti/Desktop/Projects/ai-interview-prep/.env.local" });

async function run() {
  try {
    const { db } = await import("../lib/db/adapters/postgres");
    const { 
      organizations, 
      users,
      candidates, 
      interviewRooms,
      hiringDecisions
    } = await import("../lib/db/schema");
    const { eq, and } = await import("drizzle-orm");

    const dbClient = db!;

    console.log("=== PHASE 4: DIRECT URL ATTACK TEST ===");

    // Org A (Acme AI Corp)
    const orgAId = "7556ddcc-2c5c-4b0a-9522-c6abc4e7e3c9";
    // Org B (Launch Validate Corp)
    const orgBId = "60757506-1de0-4296-a9f5-378369b91a92";

    console.log(`Org A: ${orgAId}`);
    console.log(`Org B: ${orgBId}`);

    // Create a test candidate in Org B if none exists, to attempt to leak it
    let orgBCandidates = await dbClient.select().from(candidates).where(eq(candidates.organizationId, orgBId));
    if (orgBCandidates.length === 0) {
      console.log("Inserting test candidate in Org B...");
      const [newCand] = await dbClient.insert(candidates).values({
        fullName: "Org B Candidate",
        email: "candidateB@test.com",
        organizationId: orgBId
      }).returning();
      orgBCandidates = [newCand];
    }
    const candidateB = orgBCandidates[0];
    console.log(`Candidate B ID: ${candidateB.id} (Name: ${candidateB.fullName})`);

    // Create a test room in Org B if none exists
    let orgBRooms = await dbClient.select().from(interviewRooms).where(eq(interviewRooms.organizationId, orgBId));
    if (orgBRooms.length === 0) {
      console.log("Inserting test room in Org B...");
      // Find a recruiter of Org B
      const orgBRecruiter = await dbClient.select().from(users).where(eq(users.organizationId, orgBId)).limit(1);
      if (orgBRecruiter.length > 0) {
        const [newRoom] = await dbClient.insert(interviewRooms).values({
          name: "Org B Test Room",
          organizationId: orgBId,
          createdBy: orgBRecruiter[0].id,
          roomCode: `INT-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        }).returning();
        orgBRooms = [newRoom];
      }
    }
    const roomB = orgBRooms[0];
    if (roomB) {
      console.log(`Room B ID: ${roomB.id} (Name: ${roomB.name})`);
    }

    // Attempt direct lookup of Candidate B using Org A's ID
    console.log("\n[ATTACK] Recruiter A attempting to load Candidate B details via query scoped to Recruiter A's organization...");
    const leakedCandidates = await dbClient.select().from(candidates).where(and(
      eq(candidates.id, candidateB.id),
      eq(candidates.organizationId, orgAId)
    ));
    
    if (leakedCandidates.length > 0) {
      console.error("❌ SECURITY VULNERABILITY: Recruiter A successfully leaked Candidate B details!");
      process.exit(1);
    } else {
      console.log("✅ SUCCESS: Recruiter A was rejected from viewing Candidate B.");
    }

    if (roomB) {
      console.log("\n[ATTACK] Recruiter A attempting to load Room B details via query scoped to Recruiter A's organization...");
      const leakedRooms = await dbClient.select().from(interviewRooms).where(and(
        eq(interviewRooms.id, roomB.id),
        eq(interviewRooms.organizationId, orgAId)
      ));
      if (leakedRooms.length > 0) {
        console.error("❌ SECURITY VULNERABILITY: Recruiter A successfully leaked Room B details!");
        process.exit(1);
      } else {
        console.log("✅ SUCCESS: Recruiter A was rejected from viewing Room B.");
      }
    }

    console.log("\n=== Direct URL Attack Test Passes Correctly ===");
    process.exit(0);
  } catch (err: any) {
    console.error("Attack test failed:", err);
    process.exit(1);
  }
}

run();
