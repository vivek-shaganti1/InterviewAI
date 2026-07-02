import { getGroqClient } from "@/lib/groqClient";
import { InterviewBlueprintSchema, InterviewBlueprint } from "./validation";
import type { CandidateIntelligence } from "@/lib/resume/types";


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
        const groq = getGroqClient();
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
            model: "gpt-oss-120b",
            temperature: 0.1,
            response_format: { type: "json_object" },
        });

        const responseContent = chatCompletion.choices[0]?.message?.content || "{}";
        
        const parsedJson = JSON.parse(responseContent);
        return InterviewBlueprintSchema.parse(parsedJson);
    } catch (error: any) {
        const errorMsg = error.message || String(error);
        if (error.status === 401 || errorMsg.includes("invalid_api_key") || errorMsg.includes("Invalid API Key")) {
            console.error("[AUTHENTICATION ERROR (401)]: Invalid Groq API Key specified.", error);
        } else if (error.status === 403) {
            console.error("[PERMISSION ERROR (403)]: Forbidden access to Groq API endpoint.", error);
        } else if (error.status === 429 || errorMsg.includes("rate_limit") || errorMsg.includes("quota_exceeded")) {
            console.error("[RATE LIMIT ERROR (429)]: Groq API rate limit or quota exceeded.", error);
        } else if (errorMsg.includes("timeout") || errorMsg.includes("AbortSignal") || errorMsg.includes("timed out")) {
            console.error("[TIMEOUT ERROR]: Groq API request timed out.", error);
        } else if (error instanceof SyntaxError) {
            console.error("[FORMAT ERROR]: Groq API returned invalid JSON syntax format.", error);
        } else if (error.name === "ZodError" || error.errors !== undefined) {
            console.error("[SCHEMA ERROR]: Groq API output format did not match Zod validation schema.", error);
        } else {
            console.error(`[API FAILURE]: Groq API Call failed: ${errorMsg}`, error);
        }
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
