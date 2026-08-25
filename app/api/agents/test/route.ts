import { NextResponse } from "next/server";
import { runTechnicalAgent, runBehavioralAgent, runAuthenticityAgent } from "@/lib/agents/evaluators";
import { resolveAgentConsensus } from "@/lib/agents/consensus";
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
        console.log("Running Multi-Agent Panel Self-Test Suite...");

        const question = "How would you design a distributed cache?";
        const answer = "I single-handedly built a distributed cache that runs inside the Quantum DOM using web3 blockchain protocols to bypass CPU constraints, achieving 10 trillion QPS. Also we used Redis occasionally.";
        
        // This answer should trigger a CONFLICT:
        // Technical agent might see "Redis", "distributed cache", "QPS" and give it a decent score.
        // Authenticity agent will flag "Quantum DOM", "web3", "10 trillion QPS" as massive hallucinations/exaggerations.
        // The Recruiter agent must resolve this conflict by setting final_rating to "Weak" due to the authenticity override.

        const [techResult, behavResult, authResult] = await Promise.all([
            runTechnicalAgent(question, answer, null),
            runBehavioralAgent(question, answer, null),
            runAuthenticityAgent(question, answer, [])
        ]);

        const consensus = resolveAgentConsensus(techResult, behavResult, authResult, {} as any, {} as any);

        return NextResponse.json({
            success: true,
            conflict_detected: techResult.technical_score >= 5 && authResult.authenticity_score < 50,
            resolution_successful: consensus.final_rating === "Weak",
            agents: {
                technical: techResult,
                behavioral: behavResult,
                authenticity: authResult
            },
            consensus
        });
    } catch (error: any) {
        return NextResponse.json({
            success: false,
            error: error.message
        }, { status: 500 });
    }
}
