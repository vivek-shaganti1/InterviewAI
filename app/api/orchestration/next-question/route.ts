import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { interviewSessions, candidates, candidateResumes, evaluationReports, candidateMemoryStates } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { generateNextQuestion } from "@/lib/orchestration/questionGraph";
import { requireSessionAccess } from "@/lib/auth/api-guard";
import { InterviewState } from "@/lib/orchestration/types";
import { isTimeUp, type IssuedQuestion } from "@/lib/orchestration/sessionState";
import { issueQuestion, loadProgress, loadSessionContext } from "@/lib/orchestration/sessionStore";

/** What the browser needs to show a question. No keywords, no hidden tests. */
function forBrowser(q: IssuedQuestion) {
    return {
        index: q.index,
        question_text: q.questionText,
        question_type: q.questionType,
        coding_metadata: q.codingMetadata ? { ...q.codingMetadata, hiddenTestCases: [] } : null,
        current_state: q.state ?? InterviewState.TECHNICAL,
    };
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        // Only the session id is taken from the request. The history, the plan
        // and the position in the interview come from the database.
        const sessionId = body?.sessionId ?? body?.session?.id;

        const access = await requireSessionAccess(sessionId);
        if (access.response) return access.response;
        if (access.access.via !== "candidate") {
            return NextResponse.json({ success: false, error: "Only the candidate can continue this interview." }, { status: 403 });
        }

        const [context, progress] = await Promise.all([loadSessionContext(sessionId), loadProgress(sessionId)]);
        if (!context) return NextResponse.json({ success: false, error: "Session not found" }, { status: 404 });
        if (context.status === "completed") return NextResponse.json({ success: false, error: "INTERVIEW_COMPLETED" }, { status: 409 });
        if (context.roomStatus === "paused") return NextResponse.json({ success: false, error: "ROOM_PAUSED" });
        if (isTimeUp(context.startedAt, context.roomConfig?.interviewDuration)) {
            return NextResponse.json({ success: false, error: "TIME_UP" }, { status: 409 });
        }
        // A question is already waiting for an answer: show that one again
        // (refresh, second tab, or a follow-up saved with the last answer).
        if (progress.pending) {
            return NextResponse.json({ success: true, nextQuestion: forBrowser(progress.pending) });
        }

        // Securely load context from DB to prevent client-side bypass/tampering
        const roomConfig: any = context.roomConfig ?? null;
        let resumeData: any = null;
        const jobDescription: string = roomConfig?.jobDescription || "";
        let evaluations: any[] = [];
        let candidateMemory: any = null;
        let blueprint: any = null;
        
        try {
            const [sessionRes, evalRes, memoryRes] = await Promise.all([
                db.select({
                    resume: candidateResumes
                })
                .from(interviewSessions)
                .leftJoin(candidates, eq(interviewSessions.candidateId, candidates.id))
                .leftJoin(candidateResumes, eq(candidates.id, candidateResumes.candidateId))
                .where(eq(interviewSessions.id, sessionId))
                .limit(1),
                
                db.select()
                .from(evaluationReports)
                .where(eq(evaluationReports.sessionId, sessionId))
                .orderBy(desc(evaluationReports.createdAt)),

                // Iteration 0 is the stored plan; the highest is the latest memory.
                db.select({ compressedState: candidateMemoryStates.compressedState, iteration: candidateMemoryStates.iteration })
                .from(candidateMemoryStates)
                .where(eq(candidateMemoryStates.sessionId, sessionId))
                .orderBy(desc(candidateMemoryStates.iteration)),
            ]);

            if (sessionRes.length > 0 && sessionRes[0].resume) {
                resumeData = sessionRes[0].resume;
            }
            if (evalRes) {
                // Loaded newest-first; the generator reads the tail of this
                // list as "most recent", so it must be oldest-first. It was
                // previously handed the three OLDEST answers.
                evaluations = [...evalRes].reverse();
            }
            const parse = (row?: { compressedState: string }) => {
                if (!row) return null;
                try { return JSON.parse(row.compressedState); } catch { return null; }
            };
            candidateMemory = parse(memoryRes.find((m) => m.iteration > 0));
            blueprint = parse(memoryRes.find((m) => m.iteration === 0));
        } catch (dbErr) {
            console.error("Error fetching context from DB in next-question:", dbErr);
        }

        // TASK 3: VERIFY CONTEXT ARRIVES
        const missingContext = [];
        if (!resumeData?.rawText) missingContext.push("resumeText is empty");
        if (!jobDescription) missingContext.push("jobDescription is empty");
        if (!roomConfig) missingContext.push("roomConfig is empty");
        
        if (missingContext.length > 0) {
            console.warn(`[CONTEXT_WARNING] Next question generated with missing context: ${missingContext.join(", ")}`);
        }

        const history = Array.from({ length: progress.nextIndex }, (_, i) => {
            const h = progress.history.find((x) => x.index === i);
            return { question: h?.question ?? "", answer: h?.answer ?? "", score: h?.score ?? null };
        });
        const nextQuestion = await generateNextQuestion(
            {
                id: sessionId,
                state: InterviewState.TECHNICAL,
                question_count: history.length,
                time_elapsed_seconds: 0,
                candidate_performance_score: 50,
                history,
            },
            blueprint, roomConfig, resumeData, jobDescription, evaluations, candidateMemory,
        );

        const issued = await issueQuestion(sessionId, {
            index: progress.nextIndex,
            questionText: nextQuestion.question_text,
            questionType: nextQuestion.question_type === "coding" ? "coding" : "text",
            codingMetadata: nextQuestion.coding_metadata ?? null,
            state: nextQuestion.current_state,
        });
        return NextResponse.json({ success: true, nextQuestion: forBrowser(issued) });

    } catch (error) {
        console.error("Orchestration API error:", error);
        return NextResponse.json(
            { error: "Failed to generate next question" },
            { status: 500 }
        );
    }
}
