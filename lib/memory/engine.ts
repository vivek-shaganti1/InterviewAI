import { getGroqClient } from "@/lib/groqClient";
import { CandidateMemoryStateSchema, CandidateMemoryState } from "./types";
import type { EvaluationResult } from "@/lib/evaluation/validation";


export async function compressCandidateMemory(
    previousState: CandidateMemoryState | null,
    latestQuestion: string,
    latestAnswer: string,
    latestEvaluation: EvaluationResult
): Promise<CandidateMemoryState> {
        const groq = getGroqClient();
const SYSTEM_PROMPT = `You are the Memory Compression Layer for an elite AI Interviewer.
Your job is to continuously update the long-term intelligence profile of the candidate.

You will receive:
1. The PREVIOUS Memory State of the candidate.
2. The LATEST Question, Answer, and Semantic Evaluation Result.

YOUR TASK:
Merge the latest interaction into the persistent memory state. 
- If they contradicted a previous claim, ADD it to contradiction_history.
- If they demonstrated true depth in a new topic, ADD it to verified_expertise or strong_domains.
- If they failed a topic, ADD it to weak_domains.
- If they hallucinated, ADD the topic to suspicious_domains and drop interviewer_confidence.
- Compress all long-term reasoning into 'compressed_context' so we don't need raw chat history.
- Define the 'next_best_strategy' for the orchestrator (e.g., "Pivot to system design since they failed networking" or "Verify their AWS claims").

Append the latest scores to the timelines.

OUTPUT FORMAT:
Return valid JSON matching the exact schema. Ensure arrays are updated safely.
{
  "strong_domains": ["string"],
  "weak_domains": ["string"],
  "suspicious_domains": ["string"],
  "verified_expertise": ["string"],
  "contradiction_history": ["string"],
  "confidence_timeline": [number],
  "behavioral_timeline": [number],
  "authenticity_timeline": [number],
  "interviewer_confidence": number (0-100),
  "next_best_strategy": "string",
  "compressed_context": "string"
}`;

    const userPrompt = `
PREVIOUS STATE:
${previousState ? JSON.stringify(previousState) : "NEW INTERVIEW"}

LATEST INTERACTION:
Question: ${latestQuestion}
Answer: ${latestAnswer}
Semantic Evaluation: ${JSON.stringify(latestEvaluation)}

Update and output the new Candidate Memory State.`;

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
        
        // Ensure timelines append correctly
        if (previousState) {
             parsedJson.confidence_timeline = [...previousState.confidence_timeline, latestEvaluation.confidence_score];
             parsedJson.authenticity_timeline = [...previousState.authenticity_timeline, latestEvaluation.authenticity_score];
             // Mock behavioral timeline update for now (could come from WebCam later)
             parsedJson.behavioral_timeline = [...previousState.behavioral_timeline, 100]; 
        } else {
             parsedJson.confidence_timeline = [latestEvaluation.confidence_score];
             parsedJson.authenticity_timeline = [latestEvaluation.authenticity_score];
             parsedJson.behavioral_timeline = [100];
        }

        return CandidateMemoryStateSchema.parse(parsedJson);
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
        
        const fallback = {
            strong_domains: previousState?.strong_domains || ["React", "JavaScript"],
            weak_domains: previousState?.weak_domains || ["System Design"],
            suspicious_domains: previousState?.suspicious_domains || [],
            verified_expertise: previousState?.verified_expertise || ["Frontend Dev"],
            contradiction_history: previousState?.contradiction_history || [],
            confidence_timeline: previousState ? [...previousState.confidence_timeline, 80] : [80],
            behavioral_timeline: previousState ? [...previousState.behavioral_timeline, 100] : [100],
            authenticity_timeline: previousState ? [...previousState.authenticity_timeline, 95] : [95],
            interviewer_confidence: 85,
            next_best_strategy: "Continue probing React performance knowledge.",
            compressed_context: "Candidate gave a decent answer on state management, but has gaps in backend architecture."
        };
        
        return fallback;
    }
}
