import { ModelAbstractionLayer } from "@/lib/orchestration/modelAbstraction";
import { TechnicalAgentSchema, BehavioralAgentSchema, AuthenticityAgentSchema, RecruiterAgentSchema, TelemetryAgentSchema } from "./types";
import type { TechnicalAgentResponse, BehavioralAgentResponse, AuthenticityAgentResponse, RecruiterAgentResponse, TelemetryAgentResponse } from "./types";
import type { InterviewBlueprint } from "@/lib/agents/plannerAgent";
import { z } from "zod";

/** Only recent turns are needed to spot contradictions. */
const MAX_HISTORY_TURNS = 10;
/** Per-turn text sent to the panel agents. */
const MAX_TURN_CHARS = 4000;

/**
 * Room config is operator-supplied and reaches us unvalidated. Interpolating it
 * raw meant a room with `gradingStrictness: 99` put "99/10" into the prompt.
 */
export function clampStrictness(value: unknown, fallback = 7): number {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(10, Math.max(1, Math.round(n)));
}

function truncate(text: string, max = MAX_TURN_CHARS): string {
    if (!text) return "";
    return text.length > max ? `${text.slice(0, max)}... [truncated]` : text;
}

/**
 * The evaluators only need to know what the role is targeting and which phase
 * the current question belongs to. Embedding the whole blueprint (every
 * question, every coding problem, every test case) into every per-answer call
 * multiplied prompt cost by the size of the interview for no added signal.
 */
function summarizeBlueprintForQuestion(blueprint: InterviewBlueprint | null, question: string): string {
    if (!blueprint) return "Generic Software Engineer role.";

    const buckets: Array<[string, string[]]> = [
        ["warmup", blueprint.warmup_questions ?? []],
        ["technical", blueprint.technical_questions ?? []],
        ["system_design", blueprint.system_design_questions ?? []],
        ["behavioral", blueprint.behavioral_questions ?? []]
    ];

    const phase = buckets.find(([, questions]) => questions.some(q => q === question))?.[0] ?? "unspecified";

    return JSON.stringify({
        target_skills: (blueprint.target_skills ?? []).slice(0, 15),
        phase,
        difficulty_progression: (blueprint.difficulty_progression ?? []).slice(0, 10)
    });
}

/** Bounded, flattened conversation history for the authenticity agent. */
function summarizeHistory(history: any[]): string {
    if (!Array.isArray(history) || history.length === 0) return "None (first question).";
    return JSON.stringify(
        history.slice(-MAX_HISTORY_TURNS).map(h => ({
            q: truncate(h?.question ?? h?.q ?? "", 500),
            a: truncate(h?.answer ?? h?.a ?? "", 1000)
        }))
    );
}

function describeError(e: unknown): string {
    if (e instanceof Error) return e.message;
    try { return JSON.stringify(e); } catch { return String(e); }
}

/**
 * Runs one model call and, if the output cannot be parsed/validated, makes ONE
 * repair attempt that feeds the parse error back to the model.
 *
 * The previous implementation re-issued the identical prompt at the identical
 * temperature with no error feedback, so a schema mismatch failed identically
 * twice at double the cost.
 */
async function executeWithRetryAndFallback<T>(
    taskName: string,
    prompt: any[],
    schema: any,
    fallbackObj: T,
    options: { maxTokens?: number } = {}
): Promise<T> {
    let messages = prompt;
    let lastError: unknown = null;
    let lastRaw = "";

    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const responseText = await ModelAbstractionLayer.executeCompletion(messages, {
                responseFormat: "json_object",
                maxTokens: options.maxTokens
            });
            lastRaw = responseText;
            const cleanContent = responseText.replace(/```json\n?|\n?```/g, "").trim();
            const parsed = JSON.parse(cleanContent);
            return schema ? schema.parse(parsed) : parsed;
        } catch (e) {
            lastError = e;
            console.warn(`[${taskName}] Attempt ${attempt} failed:`, describeError(e));

            // Rate limited: the prompt was fine, so a "repair" turn only adds
            // tokens to a budget that is already exhausted. Wait for the window
            // Groq names (capped) and resend the same prompt.
            const msg = describeError(e);
            if (/\[429\]/.test(msg)) {
                const m = msg.match(/try again in ([\d.]+)(ms|s)/i);
                const waitMs = m ? Math.ceil(Number(m[1]) * (m[2].toLowerCase() === "s" ? 1000 : 1)) : 2000;
                if (attempt === 1 && waitMs <= 8000) {
                    await new Promise((r) => setTimeout(r, waitMs + 150));
                    continue;
                }
                break;
            }

            if (attempt === 1) {
                // Repair turn: show the model its own output and the exact error.
                messages = [
                    ...prompt,
                    { role: "assistant", content: truncate(lastRaw, 2000) },
                    {
                        role: "user",
                        content: `That response could not be used. Error: ${truncate(describeError(e), 800)}\n\nReturn ONLY a single valid JSON object matching the schema exactly. No prose, no markdown fences, no missing fields.`
                    }
                ];
            }
        }
    }

    console.error(`[${taskName}] All attempts failed, returning flagged degraded result.`, describeError(lastError));
    return fallbackObj;
}

const AI_UNAVAILABLE = "AI evaluation unavailable — this dimension was not assessed.";

export async function runTechnicalAgent(question: string, answer: string, blueprint: InterviewBlueprint | null, gradingStrictness: unknown = 7) {
    const strictness = clampStrictness(gradingStrictness);
    const SYSTEM_PROMPT = `You are the TECHNICAL EVALUATOR of a hiring panel.
    Your ONLY focus is technical accuracy, architecture, and reasoning depth. Do NOT care about communication or authenticity.
    AI Grading Strictness: ${strictness}/10. (1 = very lenient, 10 = extremely harsh and pedantic. Evaluate technical depth, accuracy, and trade-offs strictly according to this level.)
    Output valid JSON matching: { "technical_score": number(0-10), "architecture_score": number(0-10), "reasoning_score": number(0-10), "feedback": "string", "technical_strengths": ["string"], "technical_weaknesses": ["string"] }`;

    const userPrompt = `Role Context: ${summarizeBlueprintForQuestion(blueprint, question)}\nQ: ${truncate(question)}\nA: ${truncate(answer)}`;

    return executeWithRetryAndFallback(
        "TechnicalAgent",
        [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt }
        ],
        TechnicalAgentSchema,
        {
            technical_score: 0,
            architecture_score: 0,
            reasoning_score: 0,
            feedback: AI_UNAVAILABLE,
            technical_strengths: [],
            technical_weaknesses: [],
            degraded: true
        } as TechnicalAgentResponse,
        { maxTokens: 700 }
    );
}

export async function runBehavioralAgent(question: string, answer: string, blueprint: InterviewBlueprint | null, gradingStrictness: unknown = 7) {
    const strictness = clampStrictness(gradingStrictness);
    const SYSTEM_PROMPT = `You are the BEHAVIORAL EVALUATOR of a hiring panel.
    Your ONLY focus is communication clarity, leadership, and ownership mentality. Do NOT care about technical accuracy.
    AI Grading Strictness: ${strictness}/10. (1 = very lenient, 10 = extremely harsh and pedantic. Evaluate response structure and alignment with STAR method strictly according to this level.)
    Output valid JSON matching: { "communication_score": number(0-10), "leadership_score": number(0-10), "ownership_score": number(0-10), "feedback": "string", "behavioral_strengths": ["string"], "behavioral_weaknesses": ["string"] }`;

    const userPrompt = `Role Context: ${summarizeBlueprintForQuestion(blueprint, question)}\nQ: ${truncate(question)}\nA: ${truncate(answer)}`;

    return executeWithRetryAndFallback(
        "BehavioralAgent",
        [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt }
        ],
        BehavioralAgentSchema,
        {
            communication_score: 0,
            leadership_score: 0,
            ownership_score: 0,
            feedback: AI_UNAVAILABLE,
            behavioral_strengths: [],
            behavioral_weaknesses: [],
            degraded: true
        } as BehavioralAgentResponse,
        { maxTokens: 700 }
    );
}

export async function runAuthenticityAgent(question: string, answer: string, history: any[], gradingStrictness: unknown = 7) {
    const strictness = clampStrictness(gradingStrictness);
    const SYSTEM_PROMPT = `You are the AUTHENTICITY EVALUATOR of a hiring panel.
    Your ONLY focus is detecting lies, buzzword abuse, hallucinated APIs, contradictions, and fake seniority.
    AI Grading Strictness: ${strictness}/10. (1 = very lenient, 10 = extremely harsh. Punish score significantly if any fake claims are found.)
    If you detect suspicion, punish the authenticity score and generate a verification_question.
    Output valid JSON matching: { "authenticity_score": number(0-100), "confidence_score": number(0-10), "hallucination_detected": boolean, "contradiction_detected": boolean, "buzzword_abuse": boolean, "fake_seniority_detected": boolean, "suspicious_claims": ["string"], "verification_question": "string (optional)" }`;

    const userPrompt = `Recent History (last ${MAX_HISTORY_TURNS} turns): ${summarizeHistory(history)}\nQ: ${truncate(question)}\nA: ${truncate(answer)}`;

    return executeWithRetryAndFallback(
        "AuthenticityAgent",
        [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt }
        ],
        AuthenticityAgentSchema,
        {
            // No misconduct is asserted on failure, and no clean bill of health
            // is granted either — the degraded flag says it was not checked.
            authenticity_score: 0,
            confidence_score: 0,
            hallucination_detected: false,
            contradiction_detected: false,
            buzzword_abuse: false,
            fake_seniority_detected: false,
            suspicious_claims: [],
            degraded: true
        } as AuthenticityAgentResponse,
        { maxTokens: 700 }
    );
}

export async function runRecruiterAgent(question: string, answer: string, blueprint: InterviewBlueprint | null, technicalScore: number, communicationScore: number) {
    const SYSTEM_PROMPT = `You are the RECRUITER STRATEGIST of a hiring panel.
    Your ONLY focus is determining role fit, business alignment, and hiring confidence based on the candidate's responses and the technical/communication scores from other agents.
    Output valid JSON matching: { "hiring_confidence": number(0-100), "role_fit_score": number(0-10), "growth_potential": number(0-10), "recruiter_recommendation": "Strong Hire" | "Hire" | "Borderline" | "Weak Hire" | "Reject", "business_alignment": "string" }`;

    const userPrompt = `Role Context: ${summarizeBlueprintForQuestion(blueprint, question)}\nTechnical Score: ${technicalScore}\nCommunication Score: ${communicationScore}\nQ: ${truncate(question)}\nA: ${truncate(answer)}`;

    return executeWithRetryAndFallback(
        "RecruiterAgent",
        [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt }
        ],
        RecruiterAgentSchema,
        {
            hiring_confidence: 0,
            role_fit_score: 0,
            growth_potential: 0,
            recruiter_recommendation: "Unavailable" as const,
            business_alignment: AI_UNAVAILABLE,
            degraded: true
        } as RecruiterAgentResponse,
        { maxTokens: 500 }
    );
}

export async function runTelemetryAgent(telemetryData: any, cheatingSensitivity: unknown = 8): Promise<TelemetryAgentResponse> {
    // Deterministic. This used to send three numbers to the LLM on every
    // answer, which cost a full call against the per-minute token budget and
    // added nothing a rule cannot do. Same output shape as before.
    const sensitivity = clampStrictness(cheatingSensitivity, 8);
    const focusInput = telemetryData?.focus_score;
    const rawFocus = focusInput == null || focusInput === "" ? NaN : Number(focusInput);
    if (!Number.isFinite(rawFocus)) {
        return {
            focus_score: 0,
            cheating_risk: "Unknown",
            stress_level: "Unknown",
            confidence_trend: "Unknown",
            behavioral_anomalies: ["No camera telemetry for this answer."],
            degraded: true,
        } as TelemetryAgentResponse;
    }
    const focus = Math.max(0, Math.min(100, Math.round(rawFocus)));
    const reportedRisk = String(telemetryData?.cheating_risk ?? "Low");
    // Higher sensitivity raises the focus level below which drift is flagged.
    const driftThreshold = 40 + sensitivity * 4; // 44..80
    const anomalies: string[] = [];
    let risk: "Low" | "Medium" | "High" = "Low";
    if (reportedRisk === "High") {
        risk = "High";
        anomalies.push("Proctoring reported high cheating risk (reading pattern or paste).");
    } else if (focus < driftThreshold - 20) {
        risk = "High";
        anomalies.push(`Sustained gaze drift: focus ${focus}%.`);
    } else if (focus < driftThreshold) {
        risk = "Medium";
        anomalies.push(`Intermittent gaze drift: focus ${focus}%.`);
    }
    const stressRaw = String(telemetryData?.stress_level ?? "Low");
    const stress = (["Low", "Medium", "High"].includes(stressRaw) ? stressRaw : "Low") as "Low" | "Medium" | "High";
    return TelemetryAgentSchema.parse({
        focus_score: focus,
        cheating_risk: risk,
        stress_level: stress,
        confidence_trend: "Stable",
        behavioral_anomalies: anomalies,
    });
}

/** Validated shape of the grounding evaluator's JSON output (MAJOR 3). */
export const GroundingEvaluatorSchema = z.object({
    score: z.number().min(0).max(100),
    evidence_reasoning: z.string().min(1)
});

export interface GroundingResult {
    rubric: string;
    /**
     * Undefined when the evaluation did not complete. Deliberately not 0 or
     * null: callers must be able to tell "not assessed" from "scored zero",
     * and `Number(undefined)` is NaN, which fails a finite check rather than
     * silently reading as a real score.
     */
    score?: number;
    reasoning: string;
    degraded: boolean;
    degraded_reason: string | null;
}

export async function runGroundingEvaluator(question: string, answer: string, blueprint: any): Promise<GroundingResult> {
    const rubricPrompt = `You are a Principal Software Engineer.
    Given the target question and target skills from the interview blueprint, generate a detailed 3-point grading rubric that covers:
    1. Technical accuracy of key concepts.
    2. Depth of architectural trade-offs.
    3. Standard industry best practices/pitfalls.

    Question: ${truncate(question)}
    Role Context: ${summarizeBlueprintForQuestion(blueprint ?? null, question)}

    Return a concise, paragraph-based expected answer rubric.`;

    let rubric = "";
    let rubricFailed = false;
    try {
        rubric = await ModelAbstractionLayer.executeCompletion(
            [{ role: "user", content: rubricPrompt }],
            { maxTokens: 600 }
        );
    } catch (err) {
        console.error("Failed to generate rubric:", describeError(err));
        rubricFailed = true;
    }

    if (!rubric?.trim()) {
        // No generic stand-in rubric: an invented rubric would be persisted as
        // the "expected answer" the candidate was graded against.
        rubric = "";
        rubricFailed = true;
    }

    if (rubricFailed) {
        return {
            rubric: "",
            score: undefined,
            reasoning: `${AI_UNAVAILABLE} No grading rubric could be generated, so the answer was not graded against one.`,
            degraded: true,
            degraded_reason: "Rubric generation failed."
        };
    }

    const gradingPrompt = `You are a Principal Software Engineer acting as a Grounding Evaluator.
    Compare the candidate's answer against the expected rubric.
    Evaluate:
    1. Did the candidate address all aspects of the rubric?
    2. Technical Accuracy (0-100)
    3. Depth & Clarity (0-100)

    Expected Rubric:
    ${rubric}

    Candidate Answer:
    ${truncate(answer)}

    Return a valid JSON object matching:
    {
      "score": number (0-100),
      "evidence_reasoning": "Detailed, paragraph explanation of the score based on the rubric elements met or missed."
    }
    `;

    // Sentinel rather than a plausible-looking object, so we can tell a real
    // result from a failure without inspecting the numbers.
    const FAILED = { score: null as number | null, evidence_reasoning: null as string | null };

    const parsed = await executeWithRetryAndFallback<{ score: number | null; evidence_reasoning: string | null }>(
        "GroundingEvaluator",
        [{ role: "user", content: gradingPrompt }],
        GroundingEvaluatorSchema,
        FAILED,
        { maxTokens: 700 }
    );

    if (parsed.score === null || parsed.evidence_reasoning === null) {
        return {
            rubric,
            score: undefined,
            reasoning: `${AI_UNAVAILABLE} The answer was not graded against the rubric.`,
            degraded: true,
            degraded_reason: "Grounding evaluation failed schema validation after a repair attempt."
        };
    }

    // MAJOR 4: the success path now returns the SAME shape the caller persists.
    // Previously `rubric` and `reasoning` existed only on the fallback object,
    // so the stored evidence chain was populated only when the AI FAILED.
    return {
        rubric,
        score: parsed.score,
        reasoning: parsed.evidence_reasoning,
        degraded: false,
        degraded_reason: null
    };
}
