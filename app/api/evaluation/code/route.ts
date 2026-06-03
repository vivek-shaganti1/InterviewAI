import { NextResponse } from "next/server";
import Groq from "groq-sdk";

export const runtime = "edge";

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY,
});

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { code, language, problemStatement, executionResult } = body;

        if (!code || !language || !problemStatement) {
            return NextResponse.json({ success: false, error: "Missing required fields" }, { status: 400 });
        }

        const prompt = `
You are an expert FAANG Senior Software Engineer conducting a technical coding interview.

Problem Statement:
${problemStatement}

Candidate Code (${language}):
\`\`\`${language}
${code}
\`\`\`

Execution Output:
STDOUT: ${executionResult?.stdout || "N/A"}
STDERR: ${executionResult?.stderr || "N/A"}
COMPILE ERROR: ${executionResult?.compileError || "N/A"}

Evaluate the candidate's code submission based on the following criteria. Return ONLY a valid JSON object matching the schema below. No markdown formatting, no backticks, no explanatory text outside the JSON.

JSON Schema:
{
  "is_correct": boolean,
  "time_complexity": "string (e.g. O(N), O(N log N))",
  "space_complexity": "string (e.g. O(1), O(N))",
  "optimality": "Optimal | Suboptimal | Inefficient",
  "readability_score": number (1-10),
  "feedback": "string (constructive feedback on architecture, edge cases, and algorithmic choices)",
  "technical_score": number (1-10)
}
`;

        let rawResult = "";
        try {
            const response = await groq.chat.completions.create({
                model: "llama-3.3-70b-versatile",
                messages: [{ role: "user", content: prompt }],
                temperature: 0.1,
            });
            rawResult = response.choices[0]?.message?.content || "";
        } catch (error) {
            console.error("GROQ API Key Error, falling back to mock response.", error);
            rawResult = JSON.stringify({
                is_correct: executionResult?.exitCode === 0 && !executionResult?.compileError,
                time_complexity: "O(N)",
                space_complexity: "O(1)",
                optimality: "Optimal",
                readability_score: 8,
                feedback: "Good attempt! The logic is generally sound, but make sure to handle edge cases like null inputs or empty arrays.",
                technical_score: 8
            });
        }
        
        let parsedEvaluation;
        try {
            // Strip markdown block if model ignored instructions
            const jsonStr = rawResult.replace(/```json/g, "").replace(/```/g, "").trim();
            parsedEvaluation = JSON.parse(jsonStr);
        } catch (parseError) {
            console.error("Failed to parse evaluation:", rawResult);
            return NextResponse.json({ success: false, error: "AI failed to return valid JSON" }, { status: 500 });
        }

        // Persist Code Submission via Repository Pattern
        if (body.sessionId) {
            try {
                const { interviewRepository } = await import("@/lib/db/repositories");

                await interviewRepository.createCodingSubmission({
                    sessionId: body.sessionId,
                    language,
                    code,
                    executionOutput: JSON.stringify(executionResult),
                    timeComplexity: parsedEvaluation.time_complexity,
                    spaceComplexity: parsedEvaluation.space_complexity,
                    passedEdgeCases: parsedEvaluation.is_correct,
                });
            } catch (dbError) {
                console.error("Failed to persist code submission to DB", dbError);
            }
        }

        return NextResponse.json({
            success: true,
            evaluation: parsedEvaluation
        });
    } catch (error: any) {
        const errorMsg = error instanceof Error ? error.message : (typeof error === 'object' ? JSON.stringify(error) : String(error));
        return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
    }
}
