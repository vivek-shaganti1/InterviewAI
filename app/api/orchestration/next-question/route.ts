import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { interviewSessions, candidates, candidateResumes, roomCandidates, interviewRooms, evaluationReports } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { generateNextQuestion } from "@/lib/orchestration/questionGraph";
import { requireSessionAccess } from "@/lib/auth/api-guard";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { session, blueprint } = body;

        if (!session || !session.id) {
            return NextResponse.json(
                { error: "Interview session state and valid session ID are required" },
                { status: 400 }
            );
        }

        // AuthZ: generation pulls the candidate's resume and room config from the DB.
        const access = await requireSessionAccess(session.id);
        if (access.response) return access.response;

        // Securely load context from DB to prevent client-side bypass/tampering
        let roomConfig: any = null;
        let resumeData: any = null;
        let jobDescription = "";
        let evaluations: any[] = [];
        
        try {
            const [sessionRes, roomRes, evalRes] = await Promise.all([
                db.select({
                    resume: candidateResumes
                })
                .from(interviewSessions)
                .leftJoin(candidates, eq(interviewSessions.candidateId, candidates.id))
                .leftJoin(candidateResumes, eq(candidates.id, candidateResumes.candidateId))
                .where(eq(interviewSessions.id, session.id))
                .limit(1),
                
                db.select({
                    roomConfig: interviewRooms.roomConfig,
                    status: interviewRooms.status
                })
                .from(roomCandidates)
                .innerJoin(interviewRooms, eq(roomCandidates.roomId, interviewRooms.id))
                .where(eq(roomCandidates.sessionId, session.id))
                .limit(1),

                db.select()
                .from(evaluationReports)
                .where(eq(evaluationReports.sessionId, session.id))
                .orderBy(desc(evaluationReports.createdAt))
            ]);

            if (sessionRes.length > 0 && sessionRes[0].resume) {
                resumeData = sessionRes[0].resume;
            }
            if (roomRes.length > 0) {
                if (roomRes[0].status === 'paused') {
                    return NextResponse.json({ success: false, error: "ROOM_PAUSED" });
                }
                if (roomRes[0].roomConfig) {
                    roomConfig = roomRes[0].roomConfig;
                    jobDescription = roomConfig.jobDescription || "";
                }
            }
            if (evalRes) {
                evaluations = evalRes;
            }
        } catch (dbErr) {
            console.error("Error fetching context from DB in next-question:", dbErr);
        }

        // TASK 3: VERIFY CONTEXT ARRIVES
        const missingContext = [];
        if (!resumeData?.rawText) missingContext.push("resumeText is empty");
        if (!jobDescription) missingContext.push("jobDescription is empty");
        if (!roomConfig) missingContext.push("roomConfig is empty");
        
        if (missingContext.length > 0) {
            console.warn(`[CONTEXT_WARNING] Next question generated with missing context: ${missingContext.join(", ")}`);
        }

        const nextQuestion = await generateNextQuestion(session, blueprint || null, roomConfig, resumeData, jobDescription, evaluations);

        return NextResponse.json({
            success: true,
            nextQuestion,
        });

    } catch (error) {
        console.error("Orchestration API error:", error);
        return NextResponse.json(
            { error: "Failed to generate next question" },
            { status: 500 }
        );
    }
}
