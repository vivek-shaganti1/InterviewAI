import { db } from "./lib/db/adapters/postgres.js";
import { users, recruiters, organizations, organizationMembers, interviewRooms } from "./lib/db/schema.js";
import { v4 as uuidv4 } from "uuid";
import { eq } from "drizzle-orm";

async function verify() {
    console.log("--- 1. RECRUITER SIGNUP FLOW ---");
    const testUserId = uuidv4();
    const testEmail = "test-recruiter-audit@acme.com";

    try {
        // Mock Supabase Auth signup
        console.log("Testing: create new recruiter");
        await db.transaction(async (tx) => {
            await tx.insert(users).values({
                id: testUserId,
                email: testEmail,
                fullName: "Test Audit Recruiter",
                role: "recruiter"
            });
            await tx.insert(recruiters).values({
                id: testUserId
            });
        });
        console.log("✅ User and recruiter created.");

        // Mock Onboarding
        console.log("Testing: create organization & first room");
        const orgName = "Audit Corp " + Math.floor(Math.random() * 1000);
        let orgId: string = "";
        
        await db.transaction(async (tx) => {
            const [org] = await tx.insert(organizations).values({
                name: orgName,
                slug: orgName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                ownerId: testUserId,
            }).returning();
            orgId = org.id;

            await tx.update(users).set({ organizationId: org.id }).where(eq(users.id, testUserId));

            await tx.insert(organizationMembers).values({
                organizationId: org.id,
                userId: testUserId,
                role: 'owner',
                permissions: ["manage_team", "view_reports", "create_rooms"],
            });

            await tx.insert(interviewRooms).values({
                organizationId: org.id,
                createdBy: testUserId,
                name: "Software Engineer",
                roomCode: Math.random().toString(36).substring(2, 8).toUpperCase(),
                roomConfig: { roleTitle: "SE", jobDescription: "Test", persona: "technical_interviewer" }
            });

            if (!org.ownerId) throw new Error("Owner ID is missing");
        });
        console.log("✅ Organization, Members, and Room created.");

        // Cleanup
        await db.delete(interviewRooms).where(eq(interviewRooms.createdBy, testUserId));
        await db.delete(organizationMembers).where(eq(organizationMembers.userId, testUserId));
        await db.delete(users).where(eq(users.id, testUserId)); // cascade deletes recruiter hopefully, actually let's delete recruiters first
        await db.delete(recruiters).where(eq(recruiters.id, testUserId));
        await db.delete(users).where(eq(users.id, testUserId));
        await db.delete(organizations).where(eq(organizations.id, orgId));

        console.log("WORKING");
    } catch (e: any) {
        console.error("BROKEN:", e.message);
    }
    process.exit(0);
}

verify();
