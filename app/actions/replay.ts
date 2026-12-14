"use server";

import { db } from "@/lib/db/adapters/postgres";
import { 
    interviewSessions, 
    candidates, 
    behavioralTelemetry, 
    evaluationReports, 
    replayEvents, 
    codingAttempts, 
    agentConsensusLogs,
    hiringDecisions
} from "@/lib/db/schema";
import { eq, desc, and } from "drizzle-orm";

export async function getReplaySessionAction(customSessionId?: string) {
    try {
        // (No demo seeding here: a production read path must never create
        // a demo organization.)
        const dbClient = db!;

        // Authenticate user & resolve organization
        const { createClient } = await import("@/lib/supabase/server");
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return { success: false, error: "Unauthorized" };

        const { users } = await import("@/lib/db/schema");
        const userRecs = await dbClient.select().from(users).where(eq(users.id, user.id)).limit(1);
        const userRec = userRecs[0];
        if (!userRec || !userRec.organizationId) {
            return { success: false, error: "No organization found" };
        }
        const orgId = userRec.organizationId;

        // 1. Find the session within user's organization
        let sessionRec = null;
        if (customSessionId) {
            const sessions = await dbClient.select().from(interviewSessions).where(and(
                eq(interviewSessions.id, customSessionId),
                eq(interviewSessions.organizationId, orgId)
            )).limit(1);
            if (sessions.length > 0) {
                sessionRec = sessions[0];
            }
        }

        // A specific session was asked for and is not in this organization:
        // say so. Falling back showed another candidate's interview under
        // this URL.
        if (customSessionId && !sessionRec) {
            return { success: false, error: "Session not found" };
        }

        // No session id given: fall back to the organization's latest session.
        if (!sessionRec) {
            const sessions = await dbClient.select()
                .from(interviewSessions)
                .where(eq(interviewSessions.organizationId, orgId))
                .orderBy(desc(interviewSessions.startedAt))
                .limit(5);
            
            // Look for any completed session
            sessionRec = sessions.find(s => s.status === "completed") || sessions[0];
        }

        if (!sessionRec) {
            // Return null or fallback data
            return { success: false, error: "No sessions found in database." };
        }

        const sessionId = sessionRec.id;

        // 2. Fetch Candidate
        const candidateRecs = await dbClient.select().from(candidates).where(eq(candidates.id, sessionRec.candidateId)).limit(1);
        const candidate = candidateRecs[0] || { fullName: "Sarah Connor", email: "sarah.connor@example.com" };

        // 3. Fetch Telemetry
        const telemetry = await dbClient.select().from(behavioralTelemetry).where(eq(behavioralTelemetry.sessionId, sessionId));

        // 4. Fetch Evaluation Reports (Transcripts/Questions)
        const evals = await dbClient.select().from(evaluationReports).where(eq(evaluationReports.sessionId, sessionId));

        // 5. Fetch Replay Events
        const events = await dbClient.select().from(replayEvents).where(eq(replayEvents.sessionId, sessionId));

        // 6. Fetch Coding Attempts
        const coding = await dbClient.select().from(codingAttempts).where(eq(codingAttempts.sessionId, sessionId));

        // 7. Fetch Consensus Logs
        const consensus = await dbClient.select().from(agentConsensusLogs).where(eq(agentConsensusLogs.sessionId, sessionId));

        // 8. Fetch Hiring Decision
        const decision = await dbClient.select().from(hiringDecisions).where(eq(hiringDecisions.sessionId, sessionId)).limit(1);

        return {
            success: true,
            session: {
                id: sessionRec.id,
                roleAppliedFor: sessionRec.roleAppliedFor,
                status: sessionRec.status,
                overallScore: sessionRec.overallScore,
                startedAt: sessionRec.startedAt,
                completedAt: sessionRec.completedAt,
            },
            candidate: {
                fullName: candidate.fullName,
                email: candidate.email,
                github: candidate.github,
            },
            telemetry: telemetry.map(t => ({
                focusScore: t.focusScore,
                stressLevel: t.stressLevel,
                cheatingRisk: t.cheatingRisk,
                eyeContact: t.eyeContact,
                readingSuspicion: t.readingSuspicion,
                timestamp: t.timestamp
            })),
            evaluations: evals.map(e => ({
                question: e.question,
                answer: e.answer,
                technicalScore: e.technicalScore,
                communicationScore: e.communicationScore,
                architectureScore: e.architectureScore,
                authenticityScore: e.authenticityScore,
                strengths: e.strengths,
                weaknesses: e.weaknesses,
                suspiciousClaims: e.suspiciousClaims,
            })),
            events: events.map(ev => ({
                eventType: ev.eventType,
                eventTimestamp: ev.eventTimestamp,
                metadata: ev.metadata
            })),
            coding: coding.map(c => ({
                sourceCode: c.sourceCode,
                language: c.language,
                createdAt: c.createdAt
            })),
            consensus: consensus.map(c => ({
                techAgentNotes: c.techAgentNotes,
                behavioralAgentNotes: c.behavioralAgentNotes,
                authAgentNotes: c.authAgentNotes,
                recruiterAgentDecision: c.recruiterAgentDecision,
            })),
            decision: decision[0] ? {
                decision: decision[0].decision,
                confidenceScore: decision[0].confidenceScore,
                executiveSummary: decision[0].executiveSummary,
                whyPassed: decision[0].whyPassed,
                whyFailed: decision[0].whyFailed,
            } : null
        };

    } catch (e: any) {
        console.error("Error in getReplaySessionAction:", e);
        return { success: false, error: e.message };
    }
}
