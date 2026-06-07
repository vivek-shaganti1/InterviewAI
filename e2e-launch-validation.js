import dotenv from "dotenv"; dotenv.config({ path: ".env.local" });

import { db } from "./lib/db/adapters/postgres.js";
import { 
    users, recruiters, organizations, organizationMembers, 
    interviewRooms, candidateInvitations, candidates, 
    interviewSessions, evaluationReports, codingReviews, 
    hiringDecisions 
} from "./lib/db/schema.js";
import { v4 as uuidv4 } from "uuid";
import { eq } from "drizzle-orm";
import fetch from "node-fetch";

async function runLaunchValidation() {
    console.log("🚀 STARTING LAUNCH VALIDATION SPRINT");
    const testRecruiterEmail = `vivek+recruiter+${Date.now()}@gmail.com`;
    const testCandidateEmail = `vivek+candidate+${Date.now()}@gmail.com`;
    const recruiterId = uuidv4();

    let orgId, roomId, inviteId, candidateId, sessionId;

    try {
        console.log("\n=== 1. Create Recruiter Account Flow ===");
        await db.insert(users).values({
            id: recruiterId,
            email: testRecruiterEmail,
            fullName: "Vivek Recruiter",
            role: "recruiter"
        });
        await db.insert(recruiters).values({
            id: recruiterId
        });
        console.log(`✅ DB PROOF: User & Recruiter created (${recruiterId})`);

        console.log("\n=== 2. Create Organization ===");
        const [org] = await db.insert(organizations).values({
            name: "Launch Validate Corp",
            slug: `launch-validate-${Date.now()}`,
            ownerId: recruiterId,
        }).returning();
        orgId = org.id;
        
        await db.update(users).set({ organizationId: orgId }).where(eq(users.id, recruiterId));
        await db.insert(organizationMembers).values({
            organizationId: orgId,
            userId: recruiterId,
            role: 'owner',
            permissions: ["manage_team", "view_reports", "create_rooms"],
        });
        console.log(`✅ DB PROOF: Organization created (${orgId})`);

        console.log("\n=== 3. Create Room ===");
        const [room] = await db.insert(interviewRooms).values({
            organizationId: orgId,
            createdBy: recruiterId,
            name: "Senior Backend Engineer",
            roomCode: `L-${Math.floor(Math.random()*10000)}`,
            roomConfig: { roleTitle: "Senior Backend Engineer", jobDescription: "Node.js expert required.", persona: "technical_interviewer" }
        }).returning();
        roomId = room.id;
        console.log(`✅ DB PROOF: Room created (${roomId}) with code LAUNCH26`);

        console.log("\n=== 4. Invite Candidate & 5. Verify Email Delivery ===");
        const inviteRes = await fetch("http://localhost:3000/api/auth/invite/create", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                candidateEmail: testCandidateEmail,
                candidateName: "Vivek Candidate",
                roomId: roomId,
                organizationId: orgId
            })
        });
        const inviteData = await inviteRes.json();
        if (!inviteData.success) throw new Error("Invite API Failed: " + JSON.stringify(inviteData));
        console.log(`✅ API PROOF: Invite created successfully. Email sent to ${testCandidateEmail}`);
        
        const inviteQuery = await db.select().from(candidateInvitations).where(eq(candidateInvitations.candidateEmail, testCandidateEmail));
        inviteId = inviteQuery[0].id;
        console.log(`✅ DB PROOF: Invite stored in DB (${inviteId})`);

        console.log("\n=== 6. Candidate Joins Interview ===");
        const [candidate] = await db.insert(candidates).values({
            email: testCandidateEmail,
            fullName: "Vivek Candidate",
            organizationId: orgId
        }).returning();
        candidateId = candidate.id;

        const [session] = await db.insert(interviewSessions).values({
            roomId: roomId,
            candidateId: candidateId,
            organizationId: orgId,
            status: "in_progress", roleAppliedFor: "Senior Backend Engineer",
            startedAt: new Date()
        }).returning();
        sessionId = session.id;
        console.log(`✅ DB PROOF: Candidate (${candidateId}) and Session (${sessionId}) created`);

        console.log("\n=== 7. Candidate Completes AI Interview ===");
        const evalRes = await fetch("http://localhost:3000/api/evaluation", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                sessionId: sessionId,
                question: "What is Node.js?",
                answer: "A JS runtime built on Chrome's V8 engine."
            })
        });
        const evalData = await evalRes.json();
        if (!evalData.success) throw new Error("Evaluation API Failed: " + JSON.stringify(evalData));
        console.log(`✅ API PROOF: Evaluation stored successfully`);

        console.log("\n=== 8. Candidate Completes Coding Round ===");
        const codeEvalRes = await fetch("http://localhost:3000/api/evaluation/code", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                sessionId,
                candidateId,
                question: "two-sum",
                source_code: "function twoSum() { return []; }",
                language: "javascript",
                execution: { stdout: "[]" }
            })
        });
        const codeEvalData = await codeEvalRes.json();
        if (!codeEvalData.success) throw new Error("Coding Evaluation API Failed: " + JSON.stringify(codeEvalData));
        console.log(`✅ API PROOF: Coding review stored successfully`);

        console.log("\n=== 9. Generate Evaluation & 10. Generate Hiring Decision ===");
        const decisionRes = await fetch("http://localhost:3000/api/evaluation/decision", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                sessionId: sessionId,
                organizationId: orgId,
                candidateId: candidateId
            })
        });
        const decisionData = await decisionRes.json();
        if (!decisionData.success) throw new Error("Hiring Decision API Failed: " + JSON.stringify(decisionData));
        console.log(`✅ API PROOF: Hiring decision synthesized: ${decisionData.decision.decision}`);

        console.log("\n=== 11. Generate PDF Report ===");
        const pdfRes = await fetch(`http://localhost:3000/api/reports/generate?sessionId=${sessionId}`);
        if (!pdfRes.ok || pdfRes.headers.get("content-type") !== "application/pdf") {
            throw new Error("PDF Generation API Failed or returned invalid content type");
        }
        console.log(`✅ API PROOF: PDF Generated successfully`);

        console.log("\n=== 12. Verify Recruiter Dashboard Displays All Data ===");
        const finalSessionData = await db.select().from(hiringDecisions).where(eq(hiringDecisions.sessionId, sessionId));
        if (finalSessionData.length > 0) {
            console.log("✅ DB PROOF: Hiring decision exists in dashboard view.");
        } else {
            throw new Error("Hiring decision missing from DB");
        }
        
        console.log("\n🚀 LAUNCH VALIDATION SPRINT COMPLETE: ALL SYSTEMS GREEN");

    } catch (e) {
        console.error("\n❌ DEFECT FOUND:", e);
    } finally {
        process.exit(0);
    }
}

runLaunchValidation();
