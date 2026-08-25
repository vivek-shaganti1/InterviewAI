import { NextResponse } from "next/server";
import { generateRecruiterReport } from "@/lib/reporting/engine";
import { requireUser } from "@/lib/auth/api-guard";

export const runtime = "nodejs";

export async function GET(req: Request) {
    // Debug/self-test route: runs real LLM/provider chains. Never exposed in
    // production, and authenticated everywhere else.
    if (process.env.NODE_ENV === "production") {
        return new NextResponse(null, { status: 404 });
    }
    const debugAuth = await requireUser();
    if (debugAuth.response) return debugAuth.response;

    try {
        console.log("Running Reporting Engine Self-Test...");
        
        // Mock a terrible interview
        const transcript = [
            { question: "What is React?", answer: "React is a backend language." }
        ];
        const scores = [
            { technical_score: 1, communication_score: 5, authenticity_score: 90, final_rating: "Weak", semantic_analysis: { reasoning_quality: "Poor", hallucination_detected: false, contradiction_detected: false, buzzword_abuse: false } }
        ];
        const telemetry = { focus_score: 40, cheating_risk: 80, stress_level: 90 };

        const result = await generateRecruiterReport(transcript, scores, telemetry);
        
        return NextResponse.json({
            success: true,
            // We expect the AI to reject this candidate
            test_recommendation_reject: result.recommendation === "Reject" ? "PASS" : "FAIL",
            result
        });
    } catch (error: any) {
        return NextResponse.json({
            success: false,
            error: error.message
        }, { status: 500 });
    }
}
