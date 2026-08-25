import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/api-guard";

export const runtime = "nodejs";

export async function POST(req: Request) {
    // Debug/self-test route: runs real LLM/provider chains. Never exposed in
    // production, and authenticated everywhere else.
    if (process.env.NODE_ENV === "production") {
        return new NextResponse(null, { status: 404 });
    }
    const debugAuth = await requireUser();
    if (debugAuth.response) return debugAuth.response;

    try {
        const body = await req.json();
        const { transcript, durationMinutes } = body;

        // Telemetry Calculation Logic (Matching the frontend hook)
        const HESITATION_MARKERS = ["uh", "um", "like", "you know", "sort of", "kind of"];
        
        const wordCount = transcript.trim().split(/\s+/).length;
        let hesitationCount = 0;

        const lowerTranscript = transcript.toLowerCase();
        HESITATION_MARKERS.forEach(marker => {
            const regex = new RegExp(`\\b${marker}\\b`, "g");
            const match = lowerTranscript.match(regex);
            if (match) {
                hesitationCount += match.length;
            }
        });

        const speechPace = durationMinutes > 0 ? Math.round(wordCount / durationMinutes) : 0;
        const voiceConfidenceScore = Math.max(0, 100 - (hesitationCount * 5));

        return NextResponse.json({
            success: true,
            telemetry: {
                wordCount,
                hesitationCount,
                speechPace,
                voiceConfidenceScore,
                analysis: {
                    paceCategory: speechPace > 120 ? "Fast" : speechPace > 60 ? "Normal" : "Slow",
                    confidenceCategory: voiceConfidenceScore > 80 ? "Strong" : voiceConfidenceScore > 50 ? "Moderate" : "Nervous"
                }
            }
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
