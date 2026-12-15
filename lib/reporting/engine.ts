import { getGroqClient } from "@/lib/groqClient";
import { RecruiterReportSchema, RecruiterReport } from "./types";
import { describeAiFailure, DEGRADED_NOTICE } from "@/lib/evaluation/degradation";


/** Stress and confidence fields come from head position only, so they are not evidence. */
export function withoutHeadPositionGuesses(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(withoutHeadPositionGuesses);
    if (!value || typeof value !== "object" || value instanceof Date) return value;
    return Object.fromEntries(
        Object.entries(value)
            .filter(([key]) => !/stress|confidence/i.test(key))
            .map(([key, v]) => [key, withoutHeadPositionGuesses(v)])
    );
}

export async function generateRecruiterReport(
    interviewTranscript: any[],
    evaluationScores: any[],
    behavioralTelemetry: any
): Promise<RecruiterReport> {
        const groq = getGroqClient();
const SYSTEM_PROMPT = `You are a Principal Tech Recruiter generating a final hiring decision report.
You will be provided with:
1. The full interview transcript
2. Semantic Evaluation Scores per question
3. Behavioral Telemetry (webcam focus estimate, integrity events). It says nothing about stress, confidence or emotion: do not infer them.

Your job is to aggregate this into a Recruiter-ready executive report.

Rules for Recommendation:
- Strong Hire: Excellent technicals, high communication, zero cheating risk.
- Hire: Good technicals, minor flaws.
- Borderline: Struggled technically but good communication, or vice versa.
- Weak Hire: Poor performance but maybe some potential.
- Reject: High cheating risk OR very poor technical performance OR massive contradictions.

Answers listed as unscored could not be evaluated. Do not treat them as weak answers.

OUTPUT FORMAT:
Return valid JSON exactly matching this schema:
{
  "executive_summary": "string",
  "technical_capability": "string",
  "communication_quality": "string",
  "leadership_indicators": "string",
  "risk_assessment": "string",
  "candidate_strengths": ["string"],
  "weakness_areas": ["string"],
  "hiring_confidence": number (0-100),
  "role_fit": "string",
  "recommendation": "Strong Hire" | "Hire" | "Borderline" | "Weak Hire" | "Reject"
}`;

    const userPrompt = `
INTERVIEW TRANSCRIPT:
${JSON.stringify(interviewTranscript)}

EVALUATION SCORES:
${JSON.stringify(evaluationScores.map((e) => (e?.degraded === true ? { unscored: true } : e)))}

BEHAVIORAL TELEMETRY:
${JSON.stringify(withoutHeadPositionGuesses(behavioralTelemetry))}

Generate the final Recruiter Report.`;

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
        return RecruiterReportSchema.parse(parsedJson);
    } catch (error: any) {
        const reason = describeAiFailure(error, "generateRecruiterReport");

        // DEGRADED REPORT — no recommendation, no confidence, no invented
        // skills. This branch previously returned a hardcoded "Hire" at 85%
        // confidence with fabricated strengths, which recruiters received as a
        // genuine report.
        return {
            executive_summary: DEGRADED_NOTICE,
            technical_capability: DEGRADED_NOTICE,
            communication_quality: DEGRADED_NOTICE,
            leadership_indicators: DEGRADED_NOTICE,
            risk_assessment: `${DEGRADED_NOTICE} Integrity and cheating risk were NOT assessed.`,
            candidate_strengths: [],
            weakness_areas: [],
            hiring_confidence: null,
            role_fit: "Unavailable",
            recommendation: "Unavailable",
            degraded: true,
            status: "unavailable",
            degraded_reason: reason,
        };
    }
}
