import { getGroqClient } from "@/lib/groqClient";
import { EvaluationResultSchema, EvaluationResult } from "./validation";
import { describeAiFailure, DEGRADED_NOTICE } from "./degradation";

// Only the recent turns are needed to spot contradictions; sending the whole
// interview grows the prompt without bound.
const MAX_HISTORY_TURNS = 10;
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
${history.length > 0 ? JSON.stringify(history.slice(-MAX_HISTORY_TURNS).map(h => ({ q: h.question, a: h.answer })), null, 2) : "None (First Question)"}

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
            max_tokens: 1500,
            response_format: { type: "json_object" },
        });

        const responseContent = chatCompletion.choices[0]?.message?.content || "{}";
        
        const parsedJson = JSON.parse(responseContent);
        return EvaluationResultSchema.parse(parsedJson);
    } catch (error: any) {
        const reason = describeAiFailure(error, "evaluateAnswer");

        // DEGRADED RESULT — deliberately carries no scores, no rating and no
        // evidence. Previously this branch returned an invented "Strong" 8/10
        // pass with fabricated praise, which was persisted and emailed to
        // recruiters as a genuine assessment.
        return {
            technical_score: 0,
            communication_score: 0,
            architecture_score: 0,
            confidence_score: 0,
            authenticity_score: 0,
            leadership_score: 0,
            reasoning_score: 0,
            final_rating: "Unavailable",
            semantic_analysis: {
                reasoning_quality: DEGRADED_NOTICE,
                conceptual_understanding: DEGRADED_NOTICE,
                structured_thinking: DEGRADED_NOTICE,
                hallucination_detected: false,
                contradiction_detected: false,
                buzzword_abuse: false,
                fake_seniority_detected: false
            },
            strengths: [],
            weaknesses: [],
            suspicious_claims: [],
            improvement_suggestions: [],
            confidence_analysis: DEGRADED_NOTICE,
            verification_question: null,
            degraded: true,
            status: "unavailable",
            degraded_reason: reason,
        };
    }
}
