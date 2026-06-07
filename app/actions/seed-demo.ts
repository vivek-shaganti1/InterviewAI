import { db } from "@/lib/db/adapters/postgres";
import { 
    organizations,
    candidates,
    interviewSessions,
    behavioralTelemetry,
    evaluationReports,
    replayEvents,
    codingQuestions,
    codingAttempts,
    agentConsensusLogs,
    hiringDecisions
} from "@/lib/db/schema";
import { desc } from "drizzle-orm";

export async function seedDemoSessionIfEmpty() {
    try {
        const dbClient = db!;
        
        // Check if there's already any completed session
        const existing = await dbClient.select().from(interviewSessions).limit(1);
        if (existing.length > 0) {
            return; // DB not empty
        }

        console.log("Seeding demo database because it is empty...");

        // 1. Create Demo Organization
        const orgs = await dbClient.insert(organizations).values({
            name: "Cyberdyne Systems Demo",
            slug: "cyberdyne-demo",
            plan: "enterprise"
        }).returning();
        const orgId = orgs[0].id;

        // 2. Create Demo Candidate
        const cands = await dbClient.insert(candidates).values({
            email: "sarah.connor@example.com",
            fullName: "Sarah Connor",
            github: "sconnor-tech",
            organizationId: orgId
        }).returning();
        const candidateId = cands[0].id;

        // 3. Create Interview Session
        const sessions = await dbClient.insert(interviewSessions).values({
            candidateId: candidateId,
            organizationId: orgId,
            status: "completed",
            roleAppliedFor: "Senior Defense Systems Architect",
            overallScore: 92,
            startedAt: new Date(Date.now() - 600000), // 10 mins ago
            completedAt: new Date()
        }).returning();
        const sessionId = sessions[0].id;

        // 4. Insert Telemetry
        const telemetryPoints = [];
        for (let i = 0; i <= 600; i += 30) {
            telemetryPoints.push({
                sessionId,
                timestamp: new Date(Date.now() - 600000 + i * 1000),
                focusScore: 95 - Math.random() * 10,
                stressLevel: i > 300 && i < 400 ? "HIGH" : "LOW",
                cheatingRisk: "LOW",
                readingSuspicion: false,
                eyeContact: i > 300 && i < 340 ? "OFF-SCREEN" : "LOCKED"
            });
        }
        await dbClient.insert(behavioralTelemetry).values(telemetryPoints);

        // 5. Insert Evaluations
        await dbClient.insert(evaluationReports).values([
            {
                sessionId,
                question: "Explain how you would architect a globally distributed neural net with zero downtime deployment.",
                answer: "I would utilize a multi-region active-active deployment on Kubernetes, leveraging global load balancing. State would be synced via CRDTs for eventual consistency with low latency.",
                technicalScore: 95,
                communicationScore: 90,
                architectureScore: 98,
                authenticityScore: 99
            },
            {
                sessionId,
                question: "How do you handle security vulnerabilities in legacy T-800 series firmware?",
                answer: "We must isolate the core cognitive processor from the external network and implement strict hardware-level interrupt validation. Air-gapping is essential for these older models.",
                technicalScore: 88,
                communicationScore: 92,
                architectureScore: 85,
                authenticityScore: 96
            }
        ]);

        // 6. Insert Replay Events
        await dbClient.insert(replayEvents).values([
            {
                sessionId,
                eventType: "system",
                eventTimestamp: 0,
                metadata: { message: "Interview started" }
            },
            {
                sessionId,
                eventType: "telemetry",
                eventTimestamp: 310,
                metadata: { message: "Gaze diverted off-screen (duration: 3s)" }
            },
            {
                sessionId,
                eventType: "code",
                eventTimestamp: 450,
                metadata: { message: "Candidate started typing code block" }
            },
            {
                sessionId,
                eventType: "ai",
                eventTimestamp: 580,
                metadata: { message: "Agent Consensus panel reached STRONG HIRE" }
            }
        ]);

        // 7. Insert Coding Attempt
        const cq = await dbClient.insert(codingQuestions).values({
            sessionId,
            questionText: "Write a function to synchronize state between two active nodes.",
            category: "Distributed Systems",
            difficulty: "Hard"
        }).returning();
        
        await dbClient.insert(codingAttempts).values([
            {
                questionId: cq[0].id,
                sessionId,
                candidateId,
                sourceCode: "function syncNodes(nodeA, nodeB) {\n  // Initiating CRDT handshake\n  const stateA = nodeA.getState();\n  const stateB = nodeB.getState();\n  return CRDT.merge(stateA, stateB);\n}",
                language: "javascript",
            }
        ]);

        // 8. Insert Consensus
        await dbClient.insert(agentConsensusLogs).values({
            sessionId,
            techAgentNotes: "Exceptional system design knowledge. Clearly understands distributed architecture.",
            behavioralAgentNotes: "Intense but highly focused. Displayed leadership qualities.",
            authAgentNotes: "No signs of AI assistance. Candidate is genuine.",
            recruiterAgentDecision: "STRONG HIRE"
        });

        // 9. Insert Decision
        await dbClient.insert(hiringDecisions).values({
            sessionId,
            candidateId,
            organizationId: orgId,
            decision: "STRONG_HIRE",
            confidenceScore: 98,
            whyPassed: "Perfect architectural answers and genuine problem-solving skills.",
            whyFailed: "",
            executiveSummary: "Sarah is an exceptional candidate for the Defense Systems Architect role. She demonstrated deep knowledge of distributed systems and secure network isolation."
        });

        console.log("Demo session seeded successfully.");
    } catch (e) {
        console.error("Failed to seed demo session:", e);
    }
}
