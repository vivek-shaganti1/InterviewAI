import { NextResponse } from "next/server";
import Groq from "groq-sdk";
import { z } from "zod";

export const runtime = "nodejs";

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY || "gsk_dummy_key_for_build",
});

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

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { reviews, candidateProfile } = body;

        if (!reviews || !Array.isArray(reviews)) {
            return NextResponse.json({ error: "Missing or invalid reviews array" }, { status: 400 });
        }

        const prompt = `
You are a FAANG Engineering Hiring Manager.
You are evaluating a candidate's overall performance in a multi-question adaptive coding round.

Here is the candidate's profile context:
${JSON.stringify(candidateProfile || {})}

Here are the individual question AI reviews from the round:
${JSON.stringify(reviews, null, 2)}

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

        const response = await groq.chat.completions.create({
            model: "llama-3.3-70b-versatile",
            messages: [{ role: "system", content: prompt }],
            response_format: { type: "json_object" },
            temperature: 0.1,
        });

        const evaluation = CodingRoundEvaluationSchema.parse(JSON.parse(response.choices[0]?.message?.content || "{}"));

        return NextResponse.json({ success: true, evaluation });

    } catch (error: any) {
        console.error("Coding Round Evaluation Error:", error);
        return NextResponse.json({ error: error.message || "Failed to generate evaluation" }, { status: 500 });
    }
}
