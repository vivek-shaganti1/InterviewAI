import { NextResponse } from "next/server";
import { compressCandidateMemory } from "@/lib/memory/engine";

export const runtime = "edge";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { previousState, latestQuestion, latestAnswer, latestEvaluation } = body;

        if (!latestQuestion || !latestAnswer || !latestEvaluation) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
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
    } catch (error: any) {
        console.error("Memory Compression error:", error);
        return NextResponse.json(
            { error: error.message || "Failed to compress memory" },
            { status: 500 }
        );
    }
}
