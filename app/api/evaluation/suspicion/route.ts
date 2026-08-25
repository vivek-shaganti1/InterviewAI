import { NextResponse } from "next/server";
import { getGroqClient } from "@/lib/groqClient";
import { z } from "zod";
import { requireSessionAccess, requireUser } from "@/lib/auth/api-guard";

export const runtime = "nodejs";


const SuspicionSchema = z.object({
    suspicionScore: z.number(),
    riskLevel: z.string(),
    explanation: z.string(),
    flags: z.array(z.string())
});

export async function POST(req: Request) {
        const groq = getGroqClient();
try {
        const body = await req.json();
        const { telemetryEvents, interviewDuration, questionsAsked, sessionId } = body;

        if (!telemetryEvents || !Array.isArray(telemetryEvents)) {
            return NextResponse.json({ error: "Invalid telemetry events" }, { status: 400 });
        }

        // AuthZ/AuthN: LLM-backed proctoring analysis.
        if (sessionId) {
            const access = await requireSessionAccess(sessionId);
            if (access.response) return access.response;
        } else {
            const userAuth = await requireUser();
            if (userAuth.response) return userAuth.response;
        }

        const prompt = `
You are an advanced AI Proctoring and Anti-Cheating Engine for an Enterprise Coding Interview platform.

Analyze the following telemetry events from a candidate's session.
Telemetry includes: tab switches, window blurs, copy/pastes, screen-share interruptions, and latency in answering.

Telemetry Events:
${JSON.stringify(telemetryEvents, null, 2)}

Context:
Interview Duration: ${interviewDuration} minutes
Questions Asked: ${questionsAsked}

Generate a Suspicion Score (0 to 100) where 100 is "Definite Cheating".
Classify the Risk Level as: "Low", "Medium", "High", or "Critical".
Provide a brief explanation of the risks.
Provide an array of specific flags (e.g. "Frequent tab switching immediately after question presented").

Output MUST be valid JSON strictly matching the schema:
{
  "suspicionScore": number,
  "riskLevel": string,
  "explanation": string,
  "flags": [string]
}
`;

        const response = await groq.chat.completions.create({
            model: "gpt-oss-120b",
            messages: [{ role: "system", content: prompt }],
            response_format: { type: "json_object" },
            temperature: 0.1,
        });

        const suspicionData = SuspicionSchema.parse(JSON.parse(response.choices[0]?.message?.content || "{}"));

        return NextResponse.json({ success: true, analysis: suspicionData });

    } catch (error) {
        console.error("Suspicion Engine Error:", error);
        return NextResponse.json({ error: "Failed to analyze telemetry" }, { status: 500 });
    }
}
