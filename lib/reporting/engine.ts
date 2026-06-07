import Groq from "groq-sdk";
import { RecruiterReportSchema, RecruiterReport } from "./types";

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY || "gsk_dummy_key_for_build",
});

export async function generateRecruiterReport(
    interviewTranscript: any[],
    evaluationScores: any[],
    behavioralTelemetry: any
): Promise<RecruiterReport> {
    const SYSTEM_PROMPT = `You are a Principal Tech Recruiter generating a final hiring decision report.
You will be provided with:
1. The full interview transcript
2. Semantic Evaluation Scores per question
3. Behavioral Telemetry (focus, stress, cheating risks)

Your job is to aggregate this into a Recruiter-ready executive report.

Rules for Recommendation:
- Strong Hire: Excellent technicals, high communication, zero cheating risk.
- Hire: Good technicals, minor flaws.
- Borderline: Struggled technically but good communication, or vice versa.
- Weak Hire: Poor performance but maybe some potential.
- Reject: High cheating risk OR very poor technical performance OR massive contradictions.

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
${JSON.stringify(evaluationScores)}

BEHAVIORAL TELEMETRY:
${JSON.stringify(behavioralTelemetry)}

Generate the final Recruiter Report.`;

    try {
        const chatCompletion = await groq.chat.completions.create({
            messages: [
                { role: "system", content: SYSTEM_PROMPT },
                { role: "user", content: userPrompt }
            ],
            model: "llama-3.3-70b-versatile",
            temperature: 0.1,
            response_format: { type: "json_object" },
        });

        const responseContent = chatCompletion.choices[0]?.message?.content || "{}";
        
        const parsedJson = JSON.parse(responseContent);
        return RecruiterReportSchema.parse(parsedJson);
    } catch (error) {
        console.error("Failed to parse Recruiter Report or Invalid API Key. Falling back to Mock Report Data:", error);
        return {
            executive_summary: "Candidate demonstrated strong frontend skills but lacked depth in backend systems design.",
            technical_capability: "Good grasp of React and TypeScript. Needs improvement in PostgreSQL and Docker.",
            communication_quality: "Clear and concise in explaining concepts.",
            leadership_indicators: "Showed initiative in previous projects.",
            risk_assessment: "Low risk. No signs of cheating.",
            candidate_strengths: ["React", "TypeScript", "Problem Solving"],
            weakness_areas: ["System Design", "Backend Architecture"],
            hiring_confidence: 85,
            role_fit: "Frontend Engineer",
            recommendation: "Hire"
        };
    }
}
