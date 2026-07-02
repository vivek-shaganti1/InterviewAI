import { NextResponse } from "next/server";
import { generateNextQuestion } from "@/lib/orchestration/questionGraph";
import { getSessionDetails } from "@/app/enterprise/actions/telemetry";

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

        // Securely load roomConfig from DB to prevent client-side bypass/tampering
        let roomConfig = null;
        try {
            const sessionDetails = await getSessionDetails(session.id);
            if (sessionDetails.data && sessionDetails.data.roomConfig) {
                roomConfig = sessionDetails.data.roomConfig;
            }
        } catch (dbErr) {
            console.error("Error fetching room config from DB in next-question:", dbErr);
        }

        const nextQuestion = await generateNextQuestion(session, blueprint || null, roomConfig);

        return NextResponse.json({
            success: true,
            nextQuestion,
        });

    } catch (error: any) {
        console.error("Orchestration API error:", error);
        let message = error.message || "Failed to generate next question";
        
        if (
            message.includes("Cognitive Governor") || 
            message.includes("InterviewPlanner") || 
            message.includes("Agent")
        ) {
            message = "We encountered a temporary disruption while crafting your interview experience. Please try again or wait a moment while we reconnect.";
        }
        
        return NextResponse.json(
            { error: message },
            { status: 500 }
        );
    }
}
