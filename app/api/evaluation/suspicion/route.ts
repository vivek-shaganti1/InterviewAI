import { NextResponse } from "next/server";
import Groq from "groq-sdk";
import { z } from "zod";

export const runtime = "nodejs";

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY || "gsk_dummy_key_for_build",
});

const SuspicionSchema = z.object({
    suspicionScore: z.number(),
    riskLevel: z.string(),
    explanation: z.string(),
    flags: z.array(z.string())
});

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { telemetryEvents, interviewDuration, questionsAsked } = body;

        if (!telemetryEvents || !Array.isArray(telemetryEvents)) {
            return NextResponse.json({ error: "Invalid telemetry events" }, { status: 400 });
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
            model: "llama-3.3-70b-versatile",
            messages: [{ role: "system", content: prompt }],
            response_format: { type: "json_object" },
            temperature: 0.1,
        });

        const suspicionData = SuspicionSchema.parse(JSON.parse(response.choices[0]?.message?.content || "{}"));

        return NextResponse.json({ success: true, analysis: suspicionData });

    } catch (error: any) {
        console.error("Suspicion Engine Error:", error);
        return NextResponse.json({ error: error.message || "Failed to analyze telemetry" }, { status: 500 });
    }
}
