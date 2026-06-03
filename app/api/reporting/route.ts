import { NextResponse } from "next/server";
import { generateRecruiterReport } from "@/lib/reporting/engine";

export const runtime = "edge";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { session, telemetry } = body;

        if (!session) {
            return NextResponse.json({ error: "Session required" }, { status: 400 });
        }

        const transcript = session.history.map((h: any) => ({
            question: h.question,
            answer: h.answer
        }));

        const scores = session.history.map((h: any) => h.evaluation);

        const result = await generateRecruiterReport(transcript, scores, telemetry || {});
        
        return NextResponse.json({
            success: true,
            report: result
        });
    } catch (error: any) {
        console.error("Reporting error:", error);
        return NextResponse.json(
            { error: error.message || "Failed to generate report" },
            { status: 500 }
        );
    }
}
