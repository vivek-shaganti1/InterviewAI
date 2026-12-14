import { NextResponse } from "next/server";
import { generateRecruiterReport } from "@/lib/reporting/engine";
import { requireSessionAccess, requireUser } from "@/lib/auth/api-guard";

export const runtime = "nodejs";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { session, telemetry } = body;

        if (!session) {
            return NextResponse.json({ error: "Session required" }, { status: 400 });
        }

        // AuthZ/AuthN: recruiter reports are LLM-generated from transcript content.
        if (session.id) {
            const access = await requireSessionAccess(session.id);
            if (access.response) return access.response;
            // Recruiter reports are for the hiring team only.
            if (access.access.via === "candidate") {
                return NextResponse.json({ error: "Not available" }, { status: 403 });
            }
        } else {
            const userAuth = await requireUser();
            if (userAuth.response) return userAuth.response;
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
    } catch (error) {
        console.error("Reporting error:", error);
        return NextResponse.json(
            { error: "Failed to generate report" },
            { status: 500 }
        );
    }
}
