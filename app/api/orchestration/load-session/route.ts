import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { interviewSessions, candidates, candidateResumes, evaluationReports, interviewRooms, roomCandidates } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { planInterview } from "@/lib/agents/plannerAgent";
import { requireSessionAccess } from "@/lib/auth/api-guard";

export const runtime = "nodejs";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { sessionId } = body;

        if (!sessionId) {
            return NextResponse.json({ error: "Session ID is required" }, { status: 400 });
        }

        // AuthZ: this payload contains the candidate's raw resume text, room
        // configuration and every evaluation. Only the candidate themselves or a
        // member of the owning organization may read it.
        const auth = await requireSessionAccess(sessionId);
        if (auth.response) return auth.response;

        // 1. Fetch Session, Candidate, Resume, Room Config and Evaluation Reports in parallel
        const [sessionRes, roomRes, reports] = await Promise.all([
            db.select({
                session: interviewSessions,
                candidate: candidates,
                resume: candidateResumes
            })
            .from(interviewSessions)
            .leftJoin(candidates, eq(interviewSessions.candidateId, candidates.id))
            .leftJoin(candidateResumes, eq(candidates.id, candidateResumes.candidateId))
            .where(eq(interviewSessions.id, sessionId))
            .limit(1),
            
            db.select({
                roomConfig: interviewRooms.roomConfig,
                name: interviewRooms.name,
                status: interviewRooms.status
            })
            .from(roomCandidates)
            .innerJoin(interviewRooms, eq(roomCandidates.roomId, interviewRooms.id))
            .where(eq(roomCandidates.sessionId, sessionId))
            .limit(1),

            db.select().from(evaluationReports)
                .where(eq(evaluationReports.sessionId, sessionId))
                .orderBy(evaluationReports.createdAt)
        ]);

        if (sessionRes.length === 0) {
            return NextResponse.json({ error: "Session not found" }, { status: 404 });
        }
        const session = sessionRes[0].session;
        const candidate = sessionRes[0].candidate;
        const resumeText = sessionRes[0].resume?.rawText || "";

        let roomConfig: any = null;
        let jobDescription = "";
        let roleClassification = session.roleAppliedFor;
        let difficulty = "Medium";
        let strictness = 50;
        let weights = { technical: 50, communication: 25, architecture: 25 };
        let calibrationProfile = "FAANG";

        if (roomRes.length > 0) {
            if (roomRes[0].status === 'paused') {
                return NextResponse.json({ error: "ROOM_PAUSED" }, { status: 403 });
            }
            roomConfig = roomRes[0].roomConfig;
            if (roomConfig) {
                jobDescription = roomConfig.jobDescription || "";
                if (roomConfig.roleTitle) roleClassification = roomConfig.roleTitle;
                if (roomConfig.difficulty) difficulty = roomConfig.difficulty;
                if (roomConfig.codingDifficulty && !roomConfig.difficulty) difficulty = roomConfig.codingDifficulty;
            }
        }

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

        // 6. Return reconstructed state
        return NextResponse.json({
            success: true,
            session: {
                id: session.id,
                state: session.state || "INTRODUCTION",
                question_count: history.length,
                time_elapsed_seconds: 0, // client handles timer tracking
                candidate_performance_score: 50, // default placeholder
                history,
                startedAt: session.startedAt
            },
            candidateName: candidate ? candidate.fullName : "Candidate",
            candidateEmail: candidate ? candidate.email : "",
            blueprint,
            roomConfig,
            role: roleClassification,
            jobDescription,
            resumeText,
            questions: history.map(h => h.question),
            evaluations
        });

    } catch (error) {
        console.error("Load session API error:", error);
        return NextResponse.json({ error: "Failed to load session" }, { status: 500 });
    }
}
