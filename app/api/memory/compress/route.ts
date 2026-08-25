import { NextResponse } from "next/server";
import { compressCandidateMemory } from "@/lib/memory/engine";
import { requireSessionAccess, requireUser } from "@/lib/auth/api-guard";

export const runtime = "nodejs";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { previousState, latestQuestion, latestAnswer, latestEvaluation, sessionId } = body;

        if (!latestQuestion || !latestAnswer || !latestEvaluation) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        // AuthZ/AuthN: LLM-backed endpoint, scoped to the session when known.
        if (sessionId) {
            const access = await requireSessionAccess(sessionId);
            if (access.response) return access.response;
        } else {
            const userAuth = await requireUser();
            if (userAuth.response) return userAuth.response;
        }

        const newState = await compressCandidateMemory(
            previousState || null,
            latestQuestion,
            latestAnswer,
            latestEvaluation
        );
        
        return NextResponse.json({
            success: true,
            memory: newState
        });
    } catch (error) {
        console.error("Memory Compression error:", error);
        return NextResponse.json(
            { error: "Failed to compress memory" },
            { status: 500 }
        );
    }
}
