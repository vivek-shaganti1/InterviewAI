import { NextResponse } from "next/server";
import { compressCandidateMemory } from "@/lib/memory/engine";
import { requireSessionAccess, requireUser } from "@/lib/auth/api-guard";
import { db } from "@/lib/db/adapters/postgres";
import { candidateMemoryStates } from "@/lib/db/schema";
import { and, desc, eq, gt } from "drizzle-orm";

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

        // The browser keeps the memory only in React state, so a reload lost
        // it. Fall back to the last stored snapshot for this session.
        let prior = previousState || null;
        let iteration = 1;
        if (sessionId) {
            const last = await db.select()
                .from(candidateMemoryStates)
                .where(and(eq(candidateMemoryStates.sessionId, sessionId), gt(candidateMemoryStates.iteration, 0)))
                .orderBy(desc(candidateMemoryStates.iteration))
                .limit(1);
            if (last[0]) {
                iteration = last[0].iteration + 1;
                if (!prior) {
                    try { prior = JSON.parse(last[0].compressedState); } catch { /* corrupt snapshot: start fresh */ }
                }
            }
        }

        const newState = await compressCandidateMemory(
            prior,
            latestQuestion,
            latestAnswer,
            latestEvaluation
        );

        // Persist the snapshot so the question generator can read it
        // (the Memory agent's output was previously never used) and so it
        // survives a reload. Iteration 0 is reserved for the interview plan.
        if (sessionId) {
            try {
                await db.insert(candidateMemoryStates).values({
                    sessionId,
                    compressedState: JSON.stringify(newState),
                    iteration,
                });
            } catch (persistErr) {
                console.error("Memory snapshot persist failed:", persistErr);
            }
        }
        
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
