import { NextResponse } from "next/server";
import { generateNextQuestion } from "@/lib/orchestration/questionGraph";
import { InterviewState } from "@/lib/orchestration/types";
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
        console.log("Running Orchestration Self-Test...");
        
        // Mock a session where candidate is doing extremely well (Performance: 95)
        const strongSession = {
            state: InterviewState.TECHNICAL,
            question_count: 5,
            time_elapsed_seconds: 600,
            candidate_performance_score: 95,
            history: [
                { question: "What is React?", answer: "A UI library based on virtual DOM.", score: 9 },
                { question: "Explain hooks.", answer: "They let you hook into React state lifecycle.", score: 9 }
            ]
        };

        const result = await generateNextQuestion(strongSession as any, null);
        
        return NextResponse.json({
            success: true,
            // Expected state transition: TECHNICAL -> SYSTEM_DESIGN (since count >= 5)
            transition_check: result.current_state === InterviewState.SYSTEM_DESIGN ? "PASS" : "FAIL",
            result
        });
    } catch (error: any) {
        return NextResponse.json({
            success: false,
            error: error.message
        }, { status: 500 });
    }
}
