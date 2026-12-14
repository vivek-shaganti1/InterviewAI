import { getGroqClient } from "@/lib/groqClient";
import { CandidateMemoryStateSchema, CandidateMemoryState } from "./types";
import { describeAiFailure, DEGRADED_NOTICE } from "@/lib/evaluation/degradation";
import type { EvaluationResult } from "@/lib/evaluation/validation";

function cleanScores(list: unknown): number[] {
    return Array.isArray(list) ? list.filter((n): n is number => typeof n === "number" && Number.isFinite(n)) : [];
}

function appendScore(list: unknown, value: unknown): number[] {
    const clean = cleanScores(list);
    const n = typeof value === "number" ? value : Number.NaN;
    return Number.isFinite(n) ? [...clean, n] : clean;
}

// Hard bounds so the "compression" layer's own input cannot grow without limit.
const MAX_MEMORY_LIST_ITEMS = 12;
const MAX_COMPRESSED_CONTEXT_CHARS = 1500;
const MAX_TURN_CHARS = 2000;

function truncate(text: string, max: number): string {
    if (!text) return "";
    return text.length > max ? `${text.slice(0, max)}... [truncated]` : text;
}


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

    // Token discipline: this is a compression layer, so its INPUT must not grow
    // monotonically with the interview. Bound every list and drop the raw
    // timelines (they are recomputed deterministically below, so the model
    // never needs to see them).
    const boundedPreviousState = previousState ? {
        strong_domains: previousState.strong_domains.slice(-MAX_MEMORY_LIST_ITEMS),
        weak_domains: previousState.weak_domains.slice(-MAX_MEMORY_LIST_ITEMS),
        suspicious_domains: previousState.suspicious_domains.slice(-MAX_MEMORY_LIST_ITEMS),
        verified_expertise: previousState.verified_expertise.slice(-MAX_MEMORY_LIST_ITEMS),
        contradiction_history: previousState.contradiction_history.slice(-MAX_MEMORY_LIST_ITEMS),
        interviewer_confidence: previousState.interviewer_confidence,
        next_best_strategy: previousState.next_best_strategy,
        compressed_context: previousState.compressed_context.slice(-MAX_COMPRESSED_CONTEXT_CHARS)
    } : null;

    // Only the evaluation signals memory actually consumes, not the whole
    // evaluation object (which carries full narrative analysis per turn).
    const boundedEvaluation = {
        technical_score: latestEvaluation.technical_score,
        communication_score: latestEvaluation.communication_score,
        authenticity_score: latestEvaluation.authenticity_score,
        confidence_score: latestEvaluation.confidence_score,
        final_rating: latestEvaluation.final_rating,
        hallucination_detected: latestEvaluation.semantic_analysis?.hallucination_detected ?? false,
        contradiction_detected: latestEvaluation.semantic_analysis?.contradiction_detected ?? false,
        suspicious_claims: (latestEvaluation.suspicious_claims ?? []).slice(0, 5),
        strengths: (latestEvaluation.strengths ?? []).slice(0, 5),
        weaknesses: (latestEvaluation.weaknesses ?? []).slice(0, 5)
    };

    const userPrompt = `
PREVIOUS STATE (bounded):
${boundedPreviousState ? JSON.stringify(boundedPreviousState) : "NEW INTERVIEW"}

LATEST INTERACTION:
Question: ${truncate(latestQuestion, MAX_TURN_CHARS)}
Answer: ${truncate(latestAnswer, MAX_TURN_CHARS)}
Semantic Evaluation: ${JSON.stringify(boundedEvaluation)}

Keep 'compressed_context' under ${MAX_COMPRESSED_CONTEXT_CHARS} characters and each array under ${MAX_MEMORY_LIST_ITEMS} items.
Do NOT output the timelines; they are computed deterministically by the caller.

Update and output the new Candidate Memory State.`;

    try {
        const chatCompletion = await groq.chat.completions.create({
            messages: [
                { role: "system", content: SYSTEM_PROMPT },
                { role: "user", content: userPrompt }
            ],
            model: "gpt-oss-120b",
            temperature: 0.1,
            max_tokens: 1200,
            response_format: { type: "json_object" },
        });

        const responseContent = chatCompletion.choices[0]?.message?.content || "{}";
        
        const parsedJson = JSON.parse(responseContent);
        
        // Timelines carry only real numbers. A coding review has no
        // confidence/authenticity score, and appending `undefined` stored a
        // null that made every later parse fail, so memory stayed degraded for
        // the rest of the interview. The behavioral timeline used to append a
        // constant 100 each turn; it is left unchanged until a real signal feeds it.
        parsedJson.confidence_timeline = appendScore(previousState?.confidence_timeline, latestEvaluation?.confidence_score);
        parsedJson.authenticity_timeline = appendScore(previousState?.authenticity_timeline, latestEvaluation?.authenticity_score);
        parsedJson.behavioral_timeline = cleanScores(previousState?.behavioral_timeline);

        return CandidateMemoryStateSchema.parse(parsedJson);
    } catch (error: any) {
        const reason = describeAiFailure(error, "compressCandidateMemory");

        // DEGRADED STATE — carry the previously verified memory forward
        // untouched and invent nothing. This branch previously asserted
        // strong_domains ["React","JavaScript"] and verified_expertise
        // ["Frontend Dev"] for candidates who had never been assessed on them.
        // The timelines still append the REAL scores from this turn's
        // evaluation, since those are inputs rather than fabrications.
        const degraded: CandidateMemoryState = {
            strong_domains: previousState?.strong_domains ?? [],
            weak_domains: previousState?.weak_domains ?? [],
            suspicious_domains: previousState?.suspicious_domains ?? [],
            verified_expertise: previousState?.verified_expertise ?? [],
            contradiction_history: previousState?.contradiction_history ?? [],
            confidence_timeline: appendScore(previousState?.confidence_timeline, latestEvaluation?.confidence_score),
            behavioral_timeline: cleanScores(previousState?.behavioral_timeline),
            authenticity_timeline: appendScore(previousState?.authenticity_timeline, latestEvaluation?.authenticity_score),
            interviewer_confidence: previousState?.interviewer_confidence ?? 0,
            next_best_strategy: `${DEGRADED_NOTICE} No strategy was derived for the next question.`,
            compressed_context: previousState?.compressed_context
                ? `${previousState.compressed_context}\n[NOT MERGED] The latest answer could not be compressed into memory (${reason}).`
                : `${DEGRADED_NOTICE} No candidate profile has been built yet.`,
            degraded: true,
            status: "unavailable",
            degraded_reason: reason
        };

        return degraded;
    }
}
