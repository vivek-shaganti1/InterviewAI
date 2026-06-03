import { NextResponse } from "next/server";
import { generateNextQuestion } from "@/lib/orchestration/questionGraph";

export const runtime = "edge";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { session, blueprint, roomConfig } = body;

        if (!session) {
            return NextResponse.json(
                { error: "Interview session state is required" },
                { status: 400 }
            );
        }

        const nextQuestion = await generateNextQuestion(session, blueprint || null, roomConfig || null);

        return NextResponse.json({
            success: true,
            nextQuestion,
        });

    } catch (error: any) {
        console.error("Orchestration API error:", error);
        return NextResponse.json(
            { error: error.message || "Failed to generate next question" },
            { status: 500 }
        );
    }
}
