import { NextResponse } from "next/server";
import { getGroqClient } from "@/lib/groqClient";
import { db } from "@/lib/db/adapters/postgres";
import { codingQuestions, interviewSessions, interviewRooms } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { requireSessionAccess } from "@/lib/auth/api-guard";

export const runtime = "nodejs";


export async function POST(req: Request) {
        const groq = getGroqClient();
try {
        const body = await req.json();
        const { sessionId, previousScore, baseDifficulty, categories, roleTitle, resumeProfile } = body;

        if (!sessionId) {
            return NextResponse.json({ success: false, error: "Missing sessionId" }, { status: 400 });
        }

        // AuthZ: unauthenticated LLM run + DB write keyed on a caller-supplied
        // sessionId.
        const auth = await requireSessionAccess(sessionId);
        if (auth.response) return auth.response;

        // Adaptive Difficulty Logic
        let currentDifficulty = baseDifficulty || "Medium";
        if (currentDifficulty === "Mixed") {
            currentDifficulty = "Medium";
        }
        
        if (previousScore !== undefined) {
            if (previousScore > 85) {
                currentDifficulty = "Hard";
            } else if (previousScore < 50) {
                currentDifficulty = "Easy";
            } else {
                currentDifficulty = "Medium";
            }
        }

        const categoryStr = categories && categories.length > 0 ? categories.join(", ") : "Algorithms, Data Structures";

        const prompt = `
You are an expert FAANG Senior Software Engineer conducting a technical coding interview.

Role: ${roleTitle || "Software Engineer"}
Allowed Categories: ${categoryStr}
Target Difficulty: ${currentDifficulty}
${resumeProfile ? `Candidate Skills: ${resumeProfile.skills?.join(", ")}\nCandidate Experience: ${JSON.stringify(resumeProfile.experience)}` : ""}

Generate a high-quality coding interview question.
Ensure the difficulty strictly matches the target. 
If Easy: arrays, strings, basic logic. 
If Medium: hash maps, two pointers, sliding window, basic DP, trees. 
If Hard: graphs, advanced DP, trie, complex system design coding.

IMPORTANT: If the candidate has specific skills (e.g., React, Python, Data Engineering), you may tailor the problem context to their domain (e.g., processing a stream of sensor data for Python backend, or parsing a DOM tree for React), but the core algorithmic challenge must remain.

Return ONLY a valid JSON object matching the exact schema below. No markdown formatting outside the JSON, no backticks, no explanations.

JSON Schema:
{
  "title": "string (Question title)",
  "description": "string (Detailed problem statement with examples and constraints)",
  "category": "string (One of the allowed categories)",
  "difficulty": "string (${currentDifficulty})",
  "timeLimitMinutes": number (Recommended time limit, 15 to 45),
  "functionSignature": "string (e.g. 'function solve(nums, target) {')",
  "testCases": [
    {
      "input": "string (e.g. '[2,7,11,15], 9')",
      "expectedOutput": "string (e.g. '[0,1]')"
    }
  ]
}
`;

        const response = await groq.chat.completions.create({
            model: "gpt-oss-120b",
            messages: [{ role: "user", content: prompt }],
            response_format: { type: "json_object" },
            temperature: 0.7,
        });
        
        const rawResult = response.choices[0]?.message?.content || "{}";
        let parsedQuestion;
        try {
            parsedQuestion = JSON.parse(rawResult);
        } catch (parseError) {
            console.error("Failed to parse question JSON:", rawResult);
            return NextResponse.json({ success: false, error: "AI failed to return valid JSON" }, { status: 500 });
        }

        // Save to DB
        let savedQuestionId = null;
        try {
            const [newQ] = await db.insert(codingQuestions).values({
                sessionId: auth.access.sessionId,
                questionText: JSON.stringify(parsedQuestion),
                category: parsedQuestion.category,
                difficulty: parsedQuestion.difficulty,
                timeLimitMinutes: parsedQuestion.timeLimitMinutes,
            }).returning({ id: codingQuestions.id });
            savedQuestionId = newQ.id;
        } catch (dbError) {
            console.error("Failed to persist coding question to DB", dbError);
        }

        return NextResponse.json({
            success: true,
            question: {
                ...parsedQuestion,
                id: savedQuestionId
            }
        });
    } catch (error) {
        console.error("Question Gen Error", error);
        return NextResponse.json({ success: false, error: "Question generation failed" }, { status: 500 });
    }
}
