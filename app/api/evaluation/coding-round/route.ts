import { NextResponse } from "next/server";
import { getGroqClient } from "@/lib/groqClient";
import { z } from "zod";
import { requireSessionAccess, requireUser } from "@/lib/auth/api-guard";
import { db } from "@/lib/db/adapters/postgres";
import { codingReviews } from "@/lib/db/schema";
import { asc, eq } from "drizzle-orm";

export const runtime = "nodejs";


const CodingRoundEvaluationSchema = z.object({
    overall_coding_score: z.number(),
    difficulty_reached: z.string(),
    strongest_area: z.string(),
    weakest_area: z.string(),
    hiring_signal: z.string(),
    summary: z.string(),
    per_question_analysis: z.array(z.object({
        question_number: z.number(),
        difficulty: z.string(),
        score: z.number(),
        feedback: z.string()
    }))
});

type RoundEvaluation = z.infer<typeof CodingRoundEvaluationSchema>;

/**
 * Deterministic aggregation used when the LLM is unavailable. Built only from
 * stored measurements (test pass rates, measured complexity verdicts, review
 * scores); degraded reviews are excluded, mirroring the decision route.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- stored jsonb reviews
function deterministicRoundEvaluation(reviews: any[]): RoundEvaluation & { degraded: boolean; basis: string } {
    const usable = reviews.filter((r) => r && !r.degraded);
    const perQ = usable.map((r, i) => {
        const tr = r.test_results && !r.test_results.unavailable ? r.test_results : null;
        const cx = r.complexity_analysis;
        const score = Number(r.overall_score ?? 0);
        return {
            question_number: i + 1,
            difficulty: String(r.problem?.difficulty || "Unknown"),
            score,
            feedback: [
                r.problem?.title ? `${r.problem.title}:` : "",
                tr ? `${tr.passed}/${tr.total} tests passed.` : "No executed tests.",
                cx?.measured ? `Time ${cx.timeVerdict} (${cx.candidate?.estimatedTime ? `O(${cx.candidate.estimatedTime})` : "n/a"} vs ${cx.optimal?.time}).` : "",
            ].filter(Boolean).join(" "),
        };
    });
    const avg = perQ.length ? Math.round(perQ.reduce((a, q) => a + q.score, 0) / perQ.length) : 0;
    const order = ["Easy", "Medium", "Hard"];
    const reached = perQ.reduce((best, q) => (order.indexOf(q.difficulty) > order.indexOf(best) ? q.difficulty : best), "Easy");
    const corr = usable.map((r) => Number(r.correctness_score ?? 0));
    const time = usable.map((r) => Number(r.time_complexity_score ?? 0));
    const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
    const strongest = mean(corr) >= mean(time) ? "Correctness" : "Time complexity";
    const weakest = strongest === "Correctness" ? "Time complexity" : "Correctness";
    const signal = !perQ.length ? "No Hire" : avg >= 85 ? "Strong Hire" : avg >= 70 ? "Hire" : avg >= 55 ? "Lean Hire" : avg >= 35 ? "No Hire" : "Strong No Hire";
    return {
        overall_coding_score: avg,
        difficulty_reached: reached,
        strongest_area: strongest,
        weakest_area: weakest,
        hiring_signal: perQ.length ? signal : "No Hire",
        summary: perQ.length
            ? `Deterministic summary (AI aggregation unavailable): ${perQ.length} scored coding question(s), average ${avg}/100, highest difficulty ${reached}.`
            : "No scored coding submissions: there is no evidence to aggregate.",
        per_question_analysis: perQ,
        degraded: true,
        basis: "deterministic: stored test results and measured complexity",
    };
}

export async function POST(req: Request) {
try {
        const body = await req.json();
        const { candidateProfile, sessionId } = body;
        let { reviews } = body;

        // AuthZ/AuthN: aggregation of a candidate's coding round. It returns a
        // hiring signal, so candidates may not call it.
        if (sessionId) {
            const access = await requireSessionAccess(sessionId);
            if (access.response) return access.response;
            if (access.access.via === "candidate") {
                return NextResponse.json({ error: "Forbidden" }, { status: 403 });
            }
            // Use the stored reviews (with real test results), not client-supplied ones.
            const rows = await db.select({ aiReview: codingReviews.aiReview }).from(codingReviews)
                .where(eq(codingReviews.sessionId, access.access.sessionId)).orderBy(asc(codingReviews.createdAt));
            reviews = rows.map((r) => r.aiReview).filter(Boolean);
        } else {
            const userAuth = await requireUser();
            if (userAuth.response) return userAuth.response;
        }

        if (!reviews || !Array.isArray(reviews)) {
            return NextResponse.json({ error: "Missing or invalid reviews array" }, { status: 400 });
        }

        // Keep the prompt to evidence: drop per-test detail and raw timings.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- stored jsonb reviews
        const compactReviews = reviews.map((r: any) => ({
            problem: r?.problem ?? null,
            degraded: !!r?.degraded,
            status: r?.status,
            scores: {
                overall: r?.overall_score, correctness: r?.correctness_score, time: r?.time_complexity_score,
                space: r?.space_complexity_score, quality: r?.code_quality_score, explanation: r?.explanation_score,
            },
            tests: r?.test_results && !r.test_results.unavailable
                ? { passed: r.test_results.passed, total: r.test_results.total, hiddenPassed: r.test_results.hiddenPassed, hiddenTotal: r.test_results.hiddenTotal }
                : null,
            measured_complexity: r?.complexity_analysis?.summary ?? null,
            notes: r?.correctness_details,
        }));

        const prompt = `
You are a FAANG Engineering Hiring Manager.
You are evaluating a candidate's overall performance in a multi-question adaptive coding round.

Here is the candidate's profile context:
${JSON.stringify(candidateProfile || {})}

Here are the individual question AI reviews from the round:
${JSON.stringify(compactReviews, null, 2)}

Analyze the progression. Did they struggle on Easy but ace Medium? Did they fail Hard? 
Aggregate their abilities in: correctness, complexity, problem-solving, and code quality.

Return a strictly formatted JSON object matching this schema:
{
  "overall_coding_score": number (0-100),
  "difficulty_reached": string ("Easy", "Medium", "Hard"),
  "strongest_area": string,
  "weakest_area": string,
  "hiring_signal": string ("Strong Hire", "Hire", "Lean Hire", "No Hire", "Strong No Hire"),
  "summary": string (A 2-3 sentence executive summary for the recruiter),
  "per_question_analysis": [
    {
      "question_number": number,
      "difficulty": string,
      "score": number,
      "feedback": string (1-sentence summary of how they did on this question)
    }
  ]
}
`;

        try {
            const groq = getGroqClient();
            const response = await groq.chat.completions.create({
                model: "gpt-oss-120b",
                messages: [{ role: "system", content: prompt }],
                response_format: { type: "json_object" },
                temperature: 0.1,
            });
            const evaluation = CodingRoundEvaluationSchema.parse(JSON.parse(response.choices[0]?.message?.content || "{}"));
            return NextResponse.json({ success: true, evaluation });
        } catch (aiErr) {
            console.error("Coding round AI aggregation failed; using deterministic summary:", aiErr);
            return NextResponse.json({ success: true, evaluation: deterministicRoundEvaluation(reviews) });
        }

    } catch (error) {
        console.error("Coding Round Evaluation Error:", error);
        return NextResponse.json({ error: "Failed to generate evaluation" }, { status: 500 });
    }
}
