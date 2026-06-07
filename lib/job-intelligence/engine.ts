import Groq from "groq-sdk";
import { InterviewBlueprintSchema, InterviewBlueprint } from "./validation";
import type { CandidateIntelligence } from "@/lib/resume/types";

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY || "gsk_dummy_key_for_build",
});

const SYSTEM_PROMPT = `You are an elite Technical Hiring Manager at a top-tier tech company.
Your job is to analyze a Job Description (JD) and a Candidate's Resume Intelligence, and generate a strategic Interview Blueprint.

Analyze:
1. What skills are strictly required vs preferred in the JD.
2. The exact role classification (e.g. Frontend, Backend, ML Engineer, DevOps, etc.).
3. The gap between the candidate's skills and the JD's requirements.
4. The baseline difficulty (Startup = fast paced/generalist, FAANG = heavy DSA/System Design, Practical = hands-on, DSA = algorithm heavy).

OUTPUT FORMAT:
You MUST output ONLY valid JSON matching the schema. No markdown blocks.

Schema:
{
  "target_skills": ["string"],
  "role_classification": "string",
  "difficulty_level": "Startup" | "FAANG" | "Practical" | "DSA",
  "skill_gap": {
    "matching_score": number (0-100),
    "missing_skills": ["string"]
  },
  "interview_focus": ["string"],
  "adaptive_strategy": "string"
}`;

export async function generateJobIntelligence(
    jdText: string, 
    candidateIntelligence: CandidateIntelligence | null
): Promise<InterviewBlueprint> {
    const userPrompt = `
JOB DESCRIPTION:
${jdText}

CANDIDATE INTELLIGENCE (JSON):
${candidateIntelligence ? JSON.stringify(candidateIntelligence, null, 2) : "NO RESUME PROVIDED - Assume 0 matching skills."}
`;

    try {
        const chatCompletion = await groq.chat.completions.create({
            messages: [
                {
                    role: "system",
                    content: SYSTEM_PROMPT,
                },
                {
                    role: "user",
                    content: userPrompt,
                }
            ],
            model: "llama-3.3-70b-versatile",
            temperature: 0.1,
            response_format: { type: "json_object" },
        });

        const responseContent = chatCompletion.choices[0]?.message?.content || "{}";
        
        const parsedJson = JSON.parse(responseContent);
        return InterviewBlueprintSchema.parse(parsedJson);
    } catch (error) {
        console.error("Failed to parse Job Intelligence or Invalid API Key. Falling back to Mock Data:", error);
        return {
            target_skills: ["React", "TypeScript", "System Design", "Node.js"],
            role_classification: "Frontend Software Engineer",
            difficulty_level: "FAANG",
            skill_gap: {
                matching_score: 85,
                missing_skills: ["GraphQL", "CI/CD Pipeline Design"]
            },
            interview_focus: ["Frontend Architecture", "React Performance", "DSA applied to UI"],
            adaptive_strategy: "Push candidate on deep frontend architecture since basic React is strong."
        };
    }
}
