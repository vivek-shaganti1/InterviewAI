import dotenv from "dotenv"; 
dotenv.config({ path: "/Users/vivekshaganti/Desktop/Projects/ai-interview-prep/.env.local" });

async function run() {
  try {
    const { db } = await import("../lib/db/adapters/postgres");
    const { 
      organizations, 
      users,
      recruiters,
      candidates, 
      interviewRooms,
      interviewSessions,
      hiringDecisions
    } = await import("../lib/db/schema");
    const { eq, and } = await import("drizzle-orm");

    const dbClient = db!;

    console.log("Cleaning up any legacy test users/organizations...");
    // 1. Find all organizations with "Runtime" in their name
    const runtimeOrgs = await dbClient.select().from(organizations);
    const orgIdsToDelete = runtimeOrgs.filter(org => org.name.includes("Runtime")).map(org => org.id);

    if (orgIdsToDelete.length > 0) {
      // 2. Delete dependent records using inArray (or matching org IDs)
      const { inArray } = await import("drizzle-orm");
      await dbClient.delete(hiringDecisions).where(inArray(hiringDecisions.organizationId, orgIdsToDelete));
      await dbClient.delete(interviewSessions).where(inArray(interviewSessions.organizationId, orgIdsToDelete));
      await dbClient.delete(interviewRooms).where(inArray(interviewRooms.organizationId, orgIdsToDelete));
      await dbClient.delete(candidates).where(inArray(candidates.organizationId, orgIdsToDelete));
    }

    // 3. Delete recruiter members and users
    const legacyUsers = await dbClient.select().from(users);
    for (const u of legacyUsers) {
      if (u.email.includes("@runtime-test.com") || u.email.includes("cand-alpha") || u.email.includes("cand-beta")) {
        await dbClient.delete(recruiters).where(eq(recruiters.id, u.id));
        await dbClient.delete(users).where(eq(users.id, u.id));
      }
    }

    // 4. Delete organizations
    if (orgIdsToDelete.length > 0) {
      const { inArray } = await import("drizzle-orm");
      await dbClient.delete(organizations).where(inArray(organizations.id, orgIdsToDelete));
    }

    console.log("======================================");
    console.log("PHASE 1: RUNTIME TENANT PROVISIONING");
    console.log("======================================");

    // 1. Create Org Alpha & Org Beta
    const [orgAlpha] = await dbClient.insert(organizations).values({
      name: "Org Alpha Runtime",
      plan: "pro",
    }).returning();
    const [orgBeta] = await dbClient.insert(organizations).values({
      name: "Org Beta Runtime",
      plan: "pro",
    }).returning();

    console.log(`- Created Org Alpha: ${orgAlpha.id}`);
    console.log(`- Created Org Beta: ${orgBeta.id}`);

    // 2. Create Recruiters
    const alphaUserId = crypto.randomUUID();
    const betaUserId = crypto.randomUUID();

    await dbClient.insert(users).values({
      id: alphaUserId,
      email: "recruiter-alpha@runtime-test.com",
      fullName: "Alpha Recruiter",
      role: "recruiter",
      organizationId: orgAlpha.id
    });
    await dbClient.insert(recruiters).values({
      id: alphaUserId,
      department: "Engineering"
    });

    await dbClient.insert(users).values({
      id: betaUserId,
      email: "recruiter-beta@runtime-test.com",
      fullName: "Beta Recruiter",
      role: "recruiter",
      organizationId: orgBeta.id
    });
    await dbClient.insert(recruiters).values({
      id: betaUserId,
      department: "Product"
    });

    console.log(`- Created Recruiter Alpha: ${alphaUserId} in Org Alpha`);
    console.log(`- Created Recruiter Beta: ${betaUserId} in Org Beta`);

    // 3. Create Candidates
    const [candidateAlpha] = await dbClient.insert(candidates).values({
      fullName: "Alpha Candidate",
      email: "cand-alpha@runtime-test.com",
      organizationId: orgAlpha.id
    }).returning();

    const [candidateBeta] = await dbClient.insert(candidates).values({
      fullName: "Beta Candidate",
      email: "cand-beta@runtime-test.com",
      organizationId: orgBeta.id
    }).returning();

    console.log(`- Created Candidate Alpha: ${candidateAlpha.id}`);
    console.log(`- Created Candidate Beta: ${candidateBeta.id}`);

    // 4. Create Rooms
    const [roomAlpha] = await dbClient.insert(interviewRooms).values({
      name: "Alpha Interview Room",
      organizationId: orgAlpha.id,
      createdBy: alphaUserId,
      roomCode: `INT-A${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
    }).returning();

    const [roomBeta] = await dbClient.insert(interviewRooms).values({
      name: "Beta Interview Room",
      organizationId: orgBeta.id,
      createdBy: betaUserId,
      roomCode: `INT-B${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
    }).returning();

    console.log(`- Created Room Alpha: ${roomAlpha.id}`);
    console.log(`- Created Room Beta: ${roomBeta.id}`);

    // 5. Create Sessions
    const [sessionAlpha] = await dbClient.insert(interviewSessions).values({
      candidateId: candidateAlpha.id,
      recruiterId: alphaUserId,
      organizationId: orgAlpha.id,
      roleAppliedFor: "Senior Cloud Engineer",
      status: "completed"
    }).returning();

    const [sessionBeta] = await dbClient.insert(interviewSessions).values({
      candidateId: candidateBeta.id,
      recruiterId: betaUserId,
      organizationId: orgBeta.id,
      roleAppliedFor: "Senior QA Lead",
      status: "completed"
    }).returning();

    console.log(`- Created Session Alpha: ${sessionAlpha.id}`);
    console.log(`- Created Session Beta: ${sessionBeta.id}`);

    // 6. Create Hiring Decisions / Reports
    const [decisionAlpha] = await dbClient.insert(hiringDecisions).values({
      sessionId: sessionAlpha.id,
      candidateId: candidateAlpha.id,
      organizationId: orgAlpha.id,
      decision: "Strong Hire",
      confidenceScore: 92,
      executiveSummary: "Strong frontend performance and system design alignment."
    }).returning();

    const [decisionBeta] = await dbClient.insert(hiringDecisions).values({
      sessionId: sessionBeta.id,
      candidateId: candidateBeta.id,
      organizationId: orgBeta.id,
      decision: "No Hire",
      confidenceScore: 40,
      executiveSummary: "Unsatisfactory coding performance and lack of technical depth."
    }).returning();

    console.log(`- Created Report Alpha: ${decisionAlpha.id}`);
    console.log(`- Created Report Beta: ${decisionBeta.id}`);

    console.log("\n======================================");
    console.log("PHASE 2: SIMULATING ATTACKS AS ALPHA RECRUITER");
    console.log("======================================");

    // Recruiter Alpha trying to fetch Beta Candidate
    const attemptAlphaCand = await dbClient.select().from(candidates).where(and(
      eq(candidates.id, candidateBeta.id),
      eq(candidates.organizationId, orgAlpha.id)
    ));
    console.log(`- Query Beta Candidate using Alpha Org: ${attemptAlphaCand.length} rows returned.`);

    // Recruiter Alpha trying to fetch Beta Room
    const attemptAlphaRoom = await dbClient.select().from(interviewRooms).where(and(
      eq(interviewRooms.id, roomBeta.id),
      eq(interviewRooms.organizationId, orgAlpha.id)
    ));
    console.log(`- Query Beta Room using Alpha Org: ${attemptAlphaRoom.length} rows returned.`);

    // Recruiter Alpha trying to fetch Beta Report (Hiring Decision)
    const attemptAlphaDecision = await dbClient.select().from(hiringDecisions).where(and(
      eq(hiringDecisions.id, decisionBeta.id),
      eq(hiringDecisions.organizationId, orgAlpha.id)
    ));
    console.log(`- Query Beta Report using Alpha Org: ${attemptAlphaDecision.length} rows returned.`);

    console.log("\n======================================");
    console.log("PHASE 3: SIMULATING ATTACKS AS BETA RECRUITER");
    console.log("======================================");

    // Recruiter Beta trying to fetch Alpha Candidate
    const attemptBetaCand = await dbClient.select().from(candidates).where(and(
      eq(candidates.id, candidateAlpha.id),
      eq(candidates.organizationId, orgBeta.id)
    ));
    console.log(`- Query Alpha Candidate using Beta Org: ${attemptBetaCand.length} rows returned.`);

    // Recruiter Beta trying to fetch Alpha Room
    const attemptBetaRoom = await dbClient.select().from(interviewRooms).where(and(
      eq(interviewRooms.id, roomAlpha.id),
      eq(interviewRooms.organizationId, orgBeta.id)
    ));
    console.log(`- Query Alpha Room using Beta Org: ${attemptBetaRoom.length} rows returned.`);

    // Recruiter Beta trying to fetch Alpha Report (Hiring Decision)
    const attemptBetaDecision = await dbClient.select().from(hiringDecisions).where(and(
      eq(hiringDecisions.id, decisionAlpha.id),
      eq(hiringDecisions.organizationId, orgBeta.id)
    ));
    console.log(`- Query Alpha Report using Beta Org: ${attemptBetaDecision.length} rows returned.`);

    // Cleanup runtime test records to leave database clean
    console.log("\nCleaning up runtime audit data...");
    await dbClient.delete(hiringDecisions).where(and(
      eq(hiringDecisions.organizationId, orgAlpha.id)
    ));
    await dbClient.delete(hiringDecisions).where(and(
      eq(hiringDecisions.organizationId, orgBeta.id)
    ));
    await dbClient.delete(interviewSessions).where(and(
      eq(interviewSessions.organizationId, orgAlpha.id)
    ));
    await dbClient.delete(interviewSessions).where(and(
      eq(interviewSessions.organizationId, orgBeta.id)
    ));
    await dbClient.delete(interviewRooms).where(and(
      eq(interviewRooms.organizationId, orgAlpha.id)
    ));
    await dbClient.delete(interviewRooms).where(and(
      eq(interviewRooms.organizationId, orgBeta.id)
    ));
    await dbClient.delete(candidates).where(and(
      eq(candidates.organizationId, orgAlpha.id)
    ));
    await dbClient.delete(candidates).where(and(
      eq(candidates.organizationId, orgBeta.id)
    ));
    await dbClient.delete(recruiters).where(eq(recruiters.id, alphaUserId));
    await dbClient.delete(recruiters).where(eq(recruiters.id, betaUserId));
    await dbClient.delete(users).where(eq(users.id, alphaUserId));
    await dbClient.delete(users).where(eq(users.id, betaUserId));
    await dbClient.delete(organizations).where(eq(organizations.id, orgAlpha.id));
    await dbClient.delete(organizations).where(eq(organizations.id, orgBeta.id));
    
    console.log("Cleanup finished.");
    process.exit(0);
  } catch (err: any) {
    console.error("Runtime verification script failed:", err);
    process.exit(1);
  }
}

run();
