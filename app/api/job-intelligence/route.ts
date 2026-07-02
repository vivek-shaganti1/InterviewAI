import { NextResponse } from "next/server";
import { planInterview } from "@/lib/agents/plannerAgent";
import { db } from "@/lib/db/adapters/postgres";
import { interviewSessions, interviewRooms, organizations, roomCandidates } from "@/lib/db/schema";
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

        let difficulty = "Medium";
        let strictness = 50;
        let weights = { technical: 50, communication: 25, architecture: 25 };
        let calibrationProfile = "FAANG";
        let roleClassification = "Software Engineer";
        let resolvedJdText = jdText;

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

                    // Fetch the exact room calibration details
                    const roomRes = await db.select({
                        roomConfig: interviewRooms.roomConfig,
                        name: interviewRooms.name
                    })
                    .from(roomCandidates)
                    .innerJoin(interviewRooms, eq(roomCandidates.roomId, interviewRooms.id))
                    .where(eq(roomCandidates.sessionId, sessionId))
                    .limit(1);

                    if (roomRes.length > 0) {
                        const room = roomRes[0];
                        const roomConfig = room.roomConfig as any;
                        if (roomConfig) {
                            calibrationProfile = roomConfig.calibrationProfile || calibrationProfile;
                            if (roomConfig.difficulty) difficulty = roomConfig.difficulty;
                            if (roomConfig.codingDifficulty && !roomConfig.difficulty) difficulty = roomConfig.codingDifficulty;
                            if (roomConfig.roleTitle) roleClassification = roomConfig.roleTitle;
                            if (roomConfig.jobDescription && !resolvedJdText) {
                                resolvedJdText = roomConfig.jobDescription;
                            }
                        }
                    }
                }
            } catch (dbErr) {
                console.error("Database query failed in job-intelligence, using default settings:", dbErr);
            }
        }

        if (!resolvedJdText) {
            return NextResponse.json(
                { error: "No Job Description provided" },
                { status: 400 }
            );
        }

        let blueprint;
        try {
            blueprint = await planInterview({
                resumeText: candidateIntelligence?.rawText || "",
                jobDescription: resolvedJdText,
                roleClassification,
                difficulty,
                strictness,
                weights,
                calibrationProfile
            });
        } catch (planErr: any) {
            console.warn(`[Recovery] Job Intelligence planner failed: ${planErr.message}. Yielding fallback blueprint.`);
            blueprint = {
                role_classification: roleClassification,
                coding_questions: []
            };
        }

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

