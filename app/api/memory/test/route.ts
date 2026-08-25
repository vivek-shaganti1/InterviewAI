import { NextResponse } from "next/server";
import { compressCandidateMemory } from "@/lib/memory/engine";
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
        console.log("Running True Memory Engine Self-Test Suite...");

        // Turn 1: Candidate says they are an expert in React.
        const eval1 = {
            technical_score: 9,
            communication_score: 9,
            architecture_score: 8,
            confidence_score: 9,
            authenticity_score: 90,
            leadership_score: 5,
            reasoning_score: 8,
            final_rating: "Strong",
            semantic_analysis: {
                reasoning_quality: "Excellent deep dive into React fiber.",
                conceptual_understanding: "Deep",
                structured_thinking: "Good",
                hallucination_detected: false,
                contradiction_detected: false,
                buzzword_abuse: false,
                fake_seniority_detected: false
            },
            strengths: ["React internals"],
            weaknesses: [],
            suspicious_claims: [],
            improvement_suggestions: [],
            confidence_analysis: "High confidence."
        };

        const state1 = await compressCandidateMemory(
            null,
            "How does React work under the hood?",
            "React uses a fiber architecture to yield execution back to the main thread.",
            eval1 as any
        );

        // Turn 2: Candidate contradicts themselves about Node.js
        const eval2 = {
            technical_score: 2,
            communication_score: 5,
            architecture_score: 2,
            confidence_score: 4,
            authenticity_score: 30,
            leadership_score: 2,
            reasoning_score: 2,
            final_rating: "Weak",
            semantic_analysis: {
                reasoning_quality: "Contradicts previous claim of full stack mastery.",
                conceptual_understanding: "Poor",
                structured_thinking: "Poor",
                hallucination_detected: false,
                contradiction_detected: true,
                buzzword_abuse: false,
                fake_seniority_detected: false
            },
            strengths: [],
            weaknesses: ["Node.js event loop"],
            suspicious_claims: ["Claimed to be an expert in Node.js but doesn't know what libuv is."],
            improvement_suggestions: [],
            confidence_analysis: "Stuttering and low confidence."
        };

        const state2 = await compressCandidateMemory(
            state1,
            "Explain the Node.js event loop.",
            "Node is multi-threaded and creates a new thread for every request.",
            eval2 as any
        );

        return NextResponse.json({
            success: true,
            tests: {
                turn1_result: {
                    passed: state1.verified_expertise.length > 0 || state1.strong_domains.length > 0,
                    state: state1
                },
                turn2_result: {
                    passed: state2.contradiction_history.length > 0 || state2.suspicious_domains.length > 0,
                    authenticity_timeline: state2.authenticity_timeline,
                    state: state2
                }
            }
        });
    } catch (error: any) {
        return NextResponse.json({
            success: false,
            error: error.message
        }, { status: 500 });
    }
}
