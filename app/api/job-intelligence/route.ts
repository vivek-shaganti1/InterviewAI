import { NextResponse } from "next/server";
import { planInterview } from "@/lib/agents/plannerAgent";
import { db } from "@/lib/db/adapters/postgres";
import { interviewSessions, interviewRooms, organizations } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { jdText, candidateIntelligence, sessionId } = body;

        if (!jdText) {
            return NextResponse.json(
                { error: "No Job Description provided" },
                { status: 400 }
            );
        }

        // Standard default parameters
        let difficulty = "Medium";
        let strictness = 50;
        let weights = { technical: 50, communication: 25, architecture: 25 };
        let calibrationProfile = "FAANG";
        let roleClassification = "Software Engineer";

        if (sessionId) {
            try {
                const sessionRes = await db.select().from(interviewSessions).where(eq(interviewSessions.id, sessionId)).limit(1);
                if (sessionRes.length > 0) {
                    const session = sessionRes[0];
                    roleClassification = session.roleAppliedFor || roleClassification;

                    // Fetch org config
                    const orgRes = await db.select().from(organizations).where(eq(organizations.id, session.organizationId)).limit(1);
                    if (orgRes.length > 0 && orgRes[0].aiConfiguration) {
                        const orgConf = orgRes[0].aiConfiguration as any;
                        difficulty = orgConf.difficulty || difficulty;
                        strictness = orgConf.strictness ?? strictness;
                        if (orgConf.weights) weights = orgConf.weights;
                    }

                    // Try to fetch room calibration details
                    const roomCandidateRes = await db.select().from(interviewRooms)
                        .where(eq(interviewRooms.organizationId, session.organizationId)).limit(1);
                    if (roomCandidateRes.length > 0) {
                        const room = roomCandidateRes[0];
                        const roomConfig = room.roomConfig as any;
                        if (roomConfig) {
                            calibrationProfile = roomConfig.calibrationProfile || calibrationProfile;
                            if (roomConfig.codingDifficulty) difficulty = roomConfig.codingDifficulty;
                        }
                    }
                }
            } catch (dbErr) {
                console.error("Database query failed in job-intelligence, using default settings:", dbErr);
            }
        }

        const blueprint = await planInterview({
            resumeText: candidateIntelligence?.rawText || "",
            jobDescription: jdText,
            roleClassification,
            difficulty,
            strictness,
            weights,
            calibrationProfile
        });

        return NextResponse.json({
            success: true,
            blueprint,
        });

    } catch (error: any) {
        console.error("Job Intelligence API error:", error);
        return NextResponse.json(
            { error: error.message || "Job intelligence generation failed" },
            { status: 500 }
        );
    }
}

