import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { interviewSessions, candidates, candidateResumes, evaluationReports, interviewRooms, roomCandidates, replayEvents } from "@/lib/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { planInterview } from "@/lib/agents/plannerAgent";

export const runtime = "nodejs";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { sessionId } = body;

        if (!sessionId) {
            return NextResponse.json({ error: "Session ID is required" }, { status: 400 });
        }

        // 1. Fetch Session
        const sessionRes = await db.select().from(interviewSessions).where(eq(interviewSessions.id, sessionId)).limit(1);
        if (sessionRes.length === 0) {
            return NextResponse.json({ error: "Session not found" }, { status: 404 });
        }
        const session = sessionRes[0];

        // 2. Fetch Candidate & Resume
        const candidateRes = await db.select().from(candidates).where(eq(candidates.id, session.candidateId)).limit(1);
        const candidate = candidateRes[0] || null;

        let resumeText = "";
        if (candidate) {
            const resumeRows = await db.select().from(candidateResumes).where(eq(candidateResumes.candidateId, candidate.id)).limit(1);
            if (resumeRows.length > 0) {
                resumeText = resumeRows[0].rawText;
            }
        }

        // 3. Fetch Room Config
        const roomRes = await db.select({
            roomConfig: interviewRooms.roomConfig,
            name: interviewRooms.name
        })
        .from(roomCandidates)
        .innerJoin(interviewRooms, eq(roomCandidates.roomId, interviewRooms.id))
        .where(eq(roomCandidates.sessionId, sessionId))
        .limit(1);

        let roomConfig: any = null;
        let jobDescription = "";
        let roleClassification = session.roleAppliedFor;
        let difficulty = "Medium";
        let strictness = 50;
        let weights = { technical: 50, communication: 25, architecture: 25 };
        let calibrationProfile = "FAANG";

        if (roomRes.length > 0) {
            roomConfig = roomRes[0].roomConfig;
            if (roomConfig) {
                jobDescription = roomConfig.jobDescription || "";
                if (roomConfig.roleTitle) roleClassification = roomConfig.roleTitle;
                else if (roomConfig.role) roleClassification = roomConfig.role;
                
                if (roomConfig.difficulty) difficulty = roomConfig.difficulty;
                if (roomConfig.codingDifficulty && !roomConfig.difficulty) difficulty = roomConfig.codingDifficulty;
            }
        }
        
        console.log(`[STAGE 1] Load Session Info:`);
        console.log(`  Session ID: ${sessionId}`);
        console.log(`  Candidate ID: ${candidate?.id || "None"}`);
        console.log(`  Role Classification: ${roleClassification}`);
        console.log(`  Difficulty: ${difficulty}`);
        console.log(`  JD Length: ${jobDescription.length}`);
        console.log(`  Resume Length: ${resumeText.length}`);
        console.log(`  Mode: ${roomConfig?.interviewType || "unknown"}`);
        console.log(`  RoomConfig Keys: ${roomConfig ? Object.keys(roomConfig).join(", ") : "None"}`);

        // 4. Fetch Evaluation Reports (History)
        const reports = await db.select().from(evaluationReports)
            .where(eq(evaluationReports.sessionId, sessionId))
            .orderBy(evaluationReports.createdAt);

        const history = reports.map(r => ({
            question: r.question,
            answer: r.answer,
            score: r.technicalScore
        }));

        // 5. Generate / Retrieve Blueprint
        let blueprint = null;
        if (jobDescription || resumeText) {
            try {
                blueprint = await planInterview({
                    resumeText,
                    jobDescription,
                    roleClassification,
                    difficulty,
                    strictness,
                    weights,
                    calibrationProfile
                });
            } catch (bpErr) {
                console.error("Failed to plan blueprint in load-session:", bpErr);
            }
        }

        const evaluations = reports.map(r => ({
            technical_score: r.technicalScore,
            communication_score: r.communicationScore,
            architecture_score: r.architectureScore,
            authenticity_score: r.authenticityScore,
            suspicious_claims: r.suspiciousClaims as any,
            strengths: r.strengths as any,
            weaknesses: r.weaknesses as any,
            semantic_analysis: {
                reasoning_quality: r.strengths ? `Strengths: ${(r.strengths as string[]).join(", ")}. Weaknesses: ${(r.weaknesses as string[]).join(", ")}` : "Evaluated answer",
                hallucination_detected: false
            }
        }));

        // 5.5 Fetch latest autosaved state
        const autosaves = await db.select()
            .from(replayEvents)
            .where(and(eq(replayEvents.sessionId, sessionId), eq(replayEvents.eventType, "autosave")))
            .orderBy(desc(replayEvents.createdAt))
            .limit(1);
            
        let savedState = null;
        if (autosaves.length > 0) {
            savedState = autosaves[0].metadata;
        }

        // 6. Return reconstructed state
        return NextResponse.json({
            success: true,
            session: {
                id: session.id,
                state: session.state || "INTRODUCTION",
                question_count: history.length,
                time_elapsed_seconds: 0, // client handles timer tracking
                candidate_performance_score: 50, // default placeholder
                history
            },
            candidateName: candidate ? candidate.fullName : "Candidate",
            candidateEmail: candidate ? candidate.email : "",
            blueprint,
            roomConfig,
            role: roleClassification,
            jobDescription,
            resumeText,
            questions: history.map(h => h.question),
            evaluations,
            savedState
        });

    } catch (error: any) {
        console.error("Load session API error:", error);
        return NextResponse.json({ error: error.message || "Failed to load session" }, { status: 500 });
    }
}
