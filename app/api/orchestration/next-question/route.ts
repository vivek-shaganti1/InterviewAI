import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { interviewSessions, candidates, candidateResumes, roomCandidates, interviewRooms } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { generateNextQuestion } from "@/lib/orchestration/questionGraph";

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

        // Securely load context from DB to prevent client-side bypass/tampering
        let roomConfig: any = null;
        let resumeText = "";
        let jobDescription = "";
        
        try {
            const [sessionRes, roomRes] = await Promise.all([
                db.select({
                    resume: candidateResumes
                })
                .from(interviewSessions)
                .leftJoin(candidates, eq(interviewSessions.candidateId, candidates.id))
                .leftJoin(candidateResumes, eq(candidates.id, candidateResumes.candidateId))
                .where(eq(interviewSessions.id, session.id))
                .limit(1),
                
                db.select({
                    roomConfig: interviewRooms.roomConfig
                })
                .from(roomCandidates)
                .innerJoin(interviewRooms, eq(roomCandidates.roomId, interviewRooms.id))
                .where(eq(roomCandidates.sessionId, session.id))
                .limit(1)
            ]);

            if (sessionRes.length > 0 && sessionRes[0].resume) {
                resumeText = sessionRes[0].resume.rawText || "";
            }
            if (roomRes.length > 0 && roomRes[0].roomConfig) {
                roomConfig = roomRes[0].roomConfig;
                jobDescription = roomConfig.jobDescription || "";
            }
        } catch (dbErr) {
            console.error("Error fetching context from DB in next-question:", dbErr);
        }

        const nextQuestion = await generateNextQuestion(session, blueprint || null, roomConfig, resumeText, jobDescription);

        return NextResponse.json({
            success: true,
            nextQuestion,
        });

    } catch (error: any) {
        console.error("Orchestration API error:", error);
        return NextResponse.json(
            { error: error.message || "Failed to generate next question" },
            { status: 500 }
        );
    }
}
