import { NextResponse } from "next/server";
import { generateJobIntelligence } from "@/lib/job-intelligence/engine";

export const runtime = "edge";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { jdText, candidateIntelligence } = body;

        if (!jdText) {
            return NextResponse.json(
                { error: "No Job Description provided" },
                { status: 400 }
            );
        }

        const blueprint = await generateJobIntelligence(jdText, candidateIntelligence || null);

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
