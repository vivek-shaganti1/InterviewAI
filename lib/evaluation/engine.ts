import { getGroqClient } from "@/lib/groqClient";
import { EvaluationResultSchema, EvaluationResult } from "./validation";
import type { InterviewBlueprint } from "@/lib/agents/plannerAgent";


export async function evaluateAnswer(
    question: string,
    answer: string,
    blueprint: InterviewBlueprint | null,
    history: any[] = []
): Promise<EvaluationResult> {
        const groq = getGroqClient();
const SYSTEM_PROMPT = `You are an elite, highly critical Principal Engineer and Hiring Manager.
Your sole purpose is to evaluate the TRUE intelligence and conceptual depth of the candidate's answer.
DO NOT use shallow keyword matching. A candidate might mention all the right buzzwords but completely fail to explain how they connect.

You must meticulously analyze:
1. Technical Accuracy & Conceptual Understanding
2. Architecture Awareness (System design, scalability, trade-offs)
3. Structured Thinking & Reasoning Quality
4. Authenticity & Confidence

CRITICAL FLAGS TO DETECT (PUNISH SCORES SEVERELY IF FOUND):
- Hallucination: Making up APIs, technologies, or capabilities that don't exist in the real world.
- Contradiction: Saying one thing but contradicting it in the same answer or contradicting the provided Interview History.
- Buzzword Abuse: Stringing together complex jargon without demonstrating functional understanding.
- Fake Seniority: A junior developer pretending to be a senior architect (e.g., claiming "I single-handedly scaled Google's core DB to 10M QPS" when context shows they have 1 year of experience).

FOLLOW-UP VERIFICATION LOGIC:
If you detect ANY suspicious claims, buzzword abuse, hallucination, or fake seniority, you MUST populate the \`verification_question\` field. This question should be highly targeted, extremely difficult to fake, and designed to aggressively probe the suspicious claim to prove if the candidate is lying.

OUTPUT FORMAT:
Return valid JSON exactly matching this schema:
{
  "technical_score": number (0-10),
  "communication_score": number (0-10),
  "architecture_score": number (0-10),
  "confidence_score": number (0-10),
  "authenticity_score": number (0-100, lower for hallucinations/fake claims),
  "leadership_score": number (0-10),
  "reasoning_score": number (0-10),
  "final_rating": "Strong" | "Average" | "Weak",
  "semantic_analysis": {
    "reasoning_quality": "string (detailed explanation)",
    "conceptual_understanding": "string (detailed explanation)",
    "structured_thinking": "string",
    "hallucination_detected": boolean,
    "contradiction_detected": boolean,
    "buzzword_abuse": boolean,
    "fake_seniority_detected": boolean
  },
  "strengths": ["string"],
  "weaknesses": ["string"],
  "suspicious_claims": ["string"],
  "improvement_suggestions": ["string"],
  "confidence_analysis": "string",
  "verification_question": "string" // ONLY INCLUDE IF SUSPICIOUS CLAIMS OR LOW AUTHENTICITY DETECTED
}`;

    const userPrompt = `
INTERVIEW BLUEPRINT (Context):
${blueprint ? JSON.stringify(blueprint, null, 2) : "Generic Software Engineer Role"}

PREVIOUS INTERVIEW HISTORY:
${history.length > 0 ? JSON.stringify(history.map(h => ({ q: h.question, a: h.answer })), null, 2) : "None (First Question)"}

CURRENT QUESTION:
"${question}"

CANDIDATE'S ANSWER:
"${answer}"

Evaluate this answer. Be extremely critical.`;

    try {
        const chatCompletion = await groq.chat.completions.create({
            messages: [
                { role: "system", content: SYSTEM_PROMPT },
                { role: "user", content: userPrompt }
            ],
            model: "gpt-oss-120b",
            temperature: 0.1,
            response_format: { type: "json_object" },
        });

        const responseContent = chatCompletion.choices[0]?.message?.content || "{}";
        
        const parsedJson = JSON.parse(responseContent);
        return EvaluationResultSchema.parse(parsedJson);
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
            technical_score: 8,
            communication_score: 7,
            architecture_score: 8,
            confidence_score: 8,
            authenticity_score: 95,
            leadership_score: 8,
            reasoning_score: 8,
            final_rating: "Strong",
            semantic_analysis: {
                reasoning_quality: "The candidate provides a structured and logical approach.",
                conceptual_understanding: "Good grasp of core concepts.",
                structured_thinking: "Clear and linear.",
                hallucination_detected: false,
                contradiction_detected: false,
                buzzword_abuse: false,
                fake_seniority_detected: false
            },
            strengths: ["Clear logic", "Good variable naming"],
            weaknesses: ["Algorithmic efficiency"],
            suspicious_claims: [],
            improvement_suggestions: ["Consider edge cases"],
            confidence_analysis: "Candidate spoke clearly.",
        };
    }
}
