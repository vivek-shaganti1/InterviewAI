/**
 * Shared failure classification for AI-backed assessment engines.
 *
 * This platform produces real hiring decisions. When an AI call fails we must
 * degrade honestly: emit a clearly flagged, evidence-free placeholder instead of
 * inventing a plausible assessment. This helper turns a thrown error into a
 * short, human-readable reason that is safe to persist and to show a recruiter.
 */
export function describeAiFailure(error: any, context: string): string {
    const errorMsg = error?.message || String(error);
    let reason: string;

    if (error?.status === 401 || errorMsg.includes("invalid_api_key") || errorMsg.includes("Invalid API Key")) {
        reason = "AI provider rejected the credentials (401).";
        console.error(`[AUTHENTICATION ERROR (401)] ${context}: Invalid Groq API Key specified.`, error);
    } else if (error?.status === 403) {
        reason = "AI provider denied access to the endpoint (403).";
        console.error(`[PERMISSION ERROR (403)] ${context}: Forbidden access to Groq API endpoint.`, error);
    } else if (error?.status === 429 || errorMsg.includes("rate_limit") || errorMsg.includes("quota_exceeded")) {
        reason = "AI provider rate limit or quota exceeded (429).";
        console.error(`[RATE LIMIT ERROR (429)] ${context}: Groq API rate limit or quota exceeded.`, error);
    } else if (errorMsg.includes("timeout") || errorMsg.includes("AbortSignal") || errorMsg.includes("timed out")) {
        reason = "AI provider request timed out.";
        console.error(`[TIMEOUT ERROR] ${context}: Groq API request timed out.`, error);
    } else if (error instanceof SyntaxError) {
        reason = "AI provider returned malformed JSON.";
        console.error(`[FORMAT ERROR] ${context}: Groq API returned invalid JSON syntax format.`, error);
    } else if (error?.name === "ZodError" || error?.errors !== undefined) {
        reason = "AI provider output did not match the required schema.";
        console.error(`[SCHEMA ERROR] ${context}: Groq API output failed Zod validation.`, error);
    } else {
        reason = `AI provider call failed: ${errorMsg}`;
        console.error(`[API FAILURE] ${context}: ${errorMsg}`, error);
    }

    return reason;
}

/** Prefix used on every narrative field of a degraded assessment. */
export const DEGRADED_NOTICE = "ASSESSMENT UNAVAILABLE — the AI evaluation did not complete, so no judgement was formed about this candidate.";
