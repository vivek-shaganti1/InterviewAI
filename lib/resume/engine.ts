import { getGroqClient } from "@/lib/groqClient";
import { CandidateIntelligenceSchema, CandidateIntelligence } from "./validation";


const SYSTEM_PROMPT = `You are a Senior Technical Recruiter and Expert Fraud Analyst. 
Your job is to deeply analyze a candidate's resume text and extract structured intelligence.

Analyze the resume for:
1. Core details (name, contact, education, experience, projects).
2. Deep skill analysis (weighted from 1-100 based on usage/depth).
3. Project depth (architecture complexity, originality, technical depth).
4. Authenticity (detect keyword stuffing, buzzword abuse, unrealistic timelines).

OUTPUT FORMAT:
You MUST output ONLY valid JSON matching the following schema exactly. Do not include markdown code blocks like \`\`\`json. Output raw JSON.

Schema:
{
  "candidate_profile": {
    "name": "string",
    "email": "string",
    "phone": "string",
    "skills": ["string"],
    "technologies": ["string"],
    "education": [{"degree": "string", "institution": "string", "year": "string"}],
    "experience": [{"role": "string", "company": "string", "duration": "string", "highlights": ["string"]}],
    "projects": [{"name": "string", "description": "string", "technologies": ["string"]}]
  },
  "strengths": ["string"],
  "weaknesses": ["string"],
  "probable_role_fit": "string",
  "skill_weights": { "SkillName": 85, "OtherSkill": 40 },
  "project_depth": {
    "architecture_complexity": "High|Medium|Low",
    "originality": "High|Medium|Low",
    "technical_depth": "High|Medium|Low",
    "production_readiness": boolean
  },
  "authenticity_score": {
    "score": number (0-100),
    "flags": ["string"]
  }
}
`;

export class ResumeIntelligenceError extends Error {
    constructor(message: string, readonly cause?: unknown) {
        super(message);
        this.name = "ResumeIntelligenceError";
    }
}

/**
 * Extracts structured intelligence from resume text.
 *
 * This used to return a hardcoded fictional profile whenever the model call or
 * schema validation failed — "TechCorp", "Tech University", a fabricated phone
 * number, an invented authenticity score of 88, and a fixed React/TypeScript
 * skill set. The caller could not distinguish that from a real parse, so the
 * fabricated row was written to `candidate_resumes` and every downstream
 * interview question was generated against a candidate who does not exist.
 *
 * It now retries once on transient failures and otherwise throws. Refusing to
 * parse is recoverable; silently inventing a candidate is not.
 */
export async function generateResumeIntelligence(resumeText: string): Promise<CandidateIntelligence> {
    const groq = getGroqClient();

    const attempt = async (): Promise<CandidateIntelligence> => {
        const chatCompletion = await groq.chat.completions.create({
            messages: [
                { role: "system", content: SYSTEM_PROMPT },
                { role: "user", content: `Here is the candidate's resume text:\n\n${resumeText}` }
            ],
            model: "gpt-oss-120b",
            temperature: 0.1,
            // Reasoning tokens on gpt-oss count against this budget; a full
            // resume extraction needs real headroom or the JSON is truncated.
            max_tokens: 4096,
            response_format: { type: "json_object" },
        });

        const responseContent = chatCompletion.choices[0]?.message?.content || "";
        if (!responseContent.trim()) {
            throw new Error("Model returned an empty completion");
        }
        return CandidateIntelligenceSchema.parse(JSON.parse(responseContent));
    };

    try {
        return await attempt();
    } catch (firstError: any) {
        logResumeFailure(firstError, "attempt 1");

        // A 401/403 is a configuration fault: retrying burns time and cannot succeed.
        if (firstError?.status === 401 || firstError?.status === 403) {
            throw new ResumeIntelligenceError(
                "Resume parsing is misconfigured (provider rejected the credentials).",
                firstError
            );
        }

        try {
            return await attempt();
        } catch (secondError: any) {
            logResumeFailure(secondError, "attempt 2");
            throw new ResumeIntelligenceError(
                "Resume parsing failed. The resume was not analysed and nothing was saved.",
                secondError
            );
        }
    }
}

function logResumeFailure(error: any, label: string) {
    const errorMsg = error?.message || String(error);
    if (error?.status === 401 || errorMsg.includes("invalid_api_key") || errorMsg.includes("Invalid API Key")) {
        console.error(`[RESUME ${label}] AUTHENTICATION ERROR (401): Invalid Groq API key.`, error);
    } else if (error?.status === 403) {
        console.error(`[RESUME ${label}] PERMISSION ERROR (403): Forbidden access to Groq API.`, error);
    } else if (error?.status === 429 || errorMsg.includes("rate_limit") || errorMsg.includes("quota_exceeded")) {
        console.error(`[RESUME ${label}] RATE LIMIT (429): Groq quota exceeded.`, error);
    } else if (errorMsg.includes("timeout") || errorMsg.includes("AbortSignal") || errorMsg.includes("timed out")) {
        console.error(`[RESUME ${label}] TIMEOUT: Groq request timed out.`, error);
    } else if (error instanceof SyntaxError) {
        console.error(`[RESUME ${label}] FORMAT ERROR: model returned invalid JSON.`, error);
    } else if (error?.name === "ZodError") {
        console.error(`[RESUME ${label}] SCHEMA ERROR: output did not match the expected schema.`, error);
    } else {
        console.error(`[RESUME ${label}] API FAILURE: ${errorMsg}`, error);
    }
}
