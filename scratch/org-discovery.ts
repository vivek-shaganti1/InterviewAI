import dotenv from "dotenv"; 
dotenv.config({ path: "/Users/vivekshaganti/Desktop/Projects/ai-interview-prep/.env.local" });

async function run() {
  try {
    const { db } = await import("../lib/db/adapters/postgres");
    const { 
      organizations, 
      organizationMembers, 
      users
    } = await import("../lib/db/schema");
    const { eq } = await import("drizzle-orm");

    const dbClient = db!;

    console.log("=== PHASE 1: ORGANIZATION DISCOVERY ===");

    const orgList = await dbClient.select().from(organizations);
    const usersList = await dbClient.select().from(users);
    const membersList = await dbClient.select().from(organizationMembers);

    console.log(`\nTotals:`);
    console.log(`- Total Organizations: ${orgList.length}`);
    console.log(`- Total Users: ${usersList.length}`);
    console.log(`- Total Organization Members: ${membersList.length}`);

    console.log(`\nMapping Table:`);
    const mapping = [];
    for (const org of orgList) {
      const owner = usersList.find(u => u.id === org.ownerId);
      const members = membersList.filter(m => m.organizationId === org.id);
      mapping.push({
        orgName: org.name,
        orgId: org.id,
        ownerEmail: owner ? owner.email : "NULL/NO OWNER",
        memberCount: members.length
      });
    }
    console.log(JSON.stringify(mapping, null, 2));

    process.exit(0);
  } catch (err: any) {
    console.error("Discovery failed:", err);
    process.exit(1);
  }
}

run();
