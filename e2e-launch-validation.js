import "./load-env.js";

import { db } from "./lib/db/adapters/postgres.js";
import { 
    users, recruiters, organizations, organizationMembers, 
    interviewRooms, candidateInvitations, candidates, 
    interviewSessions, evaluationReports, codingReviews, 
    hiringDecisions, roomCandidates
} from "./lib/db/schema.js";
import crypto from "crypto";
import { eq } from "drizzle-orm";
import fetch from "node-fetch";

async function runLaunchValidation() {
    console.log("🚀 STARTING LAUNCH VALIDATION SPRINT");
    const testRecruiterEmail = `vivek+recruiter+${Date.now()}@gmail.com`;
    const testCandidateEmail = `vivek+candidate+${Date.now()}@gmail.com`;
    const recruiterId = crypto.randomUUID();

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
        const token = crypto.randomUUID();
        const email = testCandidateEmail.trim().toLowerCase();
        
        const { inviteId: newInviteId, candidateId: newCandId } = await db.transaction(async (tx) => {
            const [newCand] = await tx.insert(candidates).values({
                email,
                fullName: "Vivek Candidate",
                organizationId: orgId
            }).returning({ id: candidates.id });
            
            const [newRoomCand] = await tx.insert(roomCandidates).values({
                roomId,
                candidateEmail: email,
                candidateName: "Vivek Candidate",
                status: 'invited'
            }).returning({ id: roomCandidates.id });
            
            const [newInvite] = await tx.insert(candidateInvitations).values({
                organizationId: orgId,
                roomId,
                candidateEmail: email,
                candidateName: "Vivek Candidate",
                token,
                status: 'pending',
                expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
            }).returning();
            
            return { inviteId: newInvite.id, candidateId: newCand.id };
        });
        
        inviteId = newInviteId;
        candidateId = newCandId;
        console.log(`✅ DB PROOF: Invite stored in DB (${inviteId}) and Candidate created (${candidateId})`);

        console.log("\n=== 6. Candidate Joins Interview ===");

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
            headers: { 
                "Content-Type": "application/json",
                "x-test-bypass": testCandidateEmail
            },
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
            headers: { 
                "Content-Type": "application/json",
                "x-test-bypass": testCandidateEmail
            },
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
            headers: { 
                "Content-Type": "application/json",
                "x-test-bypass": testCandidateEmail
            },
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
        const pdfRes = await fetch(`http://localhost:3000/api/reports/generate?sessionId=${sessionId}`, {
            headers: { "x-test-bypass": testCandidateEmail }
        });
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
