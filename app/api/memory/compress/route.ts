import { NextResponse } from "next/server";
import { compressCandidateMemory } from "@/lib/memory/engine";
import { requireSessionAccess } from "@/lib/auth/api-guard";
import { db } from "@/lib/db/adapters/postgres";
import { candidateMemoryStates, evaluationReports } from "@/lib/db/schema";
import { and, desc, eq, gt } from "drizzle-orm";
import { loadProgress } from "@/lib/orchestration/sessionStore";

export const runtime = "nodejs";

/**
 * Update the Memory agent's profile with the latest saved answer. The answer,
 * its evaluation and the previous profile are read from the database; the
 * request carries only the session id. Runs at most once per answer.
 */
export async function POST(req: Request) {
    try {
        const { sessionId } = await req.json();
        const access = await requireSessionAccess(sessionId);
        if (access.response) return access.response;

        const progress = await loadProgress(sessionId);
        const latest = progress.history[progress.history.length - 1];
        if (!latest) return NextResponse.json({ success: true });

        const [last] = await db.select().from(candidateMemoryStates)
            .where(and(eq(candidateMemoryStates.sessionId, sessionId), gt(candidateMemoryStates.iteration, 0)))
            .orderBy(desc(candidateMemoryStates.iteration))
            .limit(1);
        const iteration = latest.index + 1;
        if (last && last.iteration >= iteration) return NextResponse.json({ success: true });

        let prior = null;
        if (last) {
            try { prior = JSON.parse(last.compressedState); } catch { /* corrupt snapshot: start fresh */ }
        }

        const [report] = await db.select().from(evaluationReports)
            .where(and(eq(evaluationReports.sessionId, sessionId), eq(evaluationReports.answer, latest.answer)))
            .orderBy(desc(evaluationReports.createdAt)).limit(1);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- partial evaluation is accepted by the engine
        const evaluation: any = report
            ? {
                technical_score: latest.score ?? undefined,
                communication_score: latest.score === null ? undefined : report.communicationScore,
                authenticity_score: latest.score === null ? undefined : report.authenticityScore,
                strengths: report.strengths,
                weaknesses: report.weaknesses,
                suspicious_claims: report.suspiciousClaims,
            }
            : { coding_tests_passed_out_of_10: latest.score };

        const newState = await compressCandidateMemory(prior, latest.question, latest.answer, evaluation);
        await db.insert(candidateMemoryStates).values({ sessionId, compressedState: JSON.stringify(newState), iteration });
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Memory Compression error:", error);
        return NextResponse.json({ success: false, error: "Failed to compress memory" }, { status: 500 });
    }
}
