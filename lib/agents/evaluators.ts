import { getGroqClient } from "@/lib/groqClient";
import { TechnicalAgentSchema, BehavioralAgentSchema, AuthenticityAgentSchema, RecruiterAgentSchema, TelemetryAgentSchema } from "./types";
import type { InterviewBlueprint } from "@/lib/job-intelligence/validation";


export async function runTechnicalAgent(question: string, answer: string, blueprint: InterviewBlueprint | null, gradingStrictness = 7) {
        const groq = getGroqClient();
const SYSTEM_PROMPT = `You are the TECHNICAL EVALUATOR of a hiring panel.
Your ONLY focus is technical accuracy, architecture, and reasoning depth. Do NOT care about communication or authenticity.
AI Grading Strictness: ${gradingStrictness}/10. (1 = very lenient, 10 = extremely harsh and pedantic. Evaluate technical depth, accuracy, and trade-offs strictly according to this level.)
Output valid JSON matching: { "technical_score": number(0-10), "architecture_score": number(0-10), "reasoning_score": number(0-10), "feedback": "string", "technical_strengths": ["string"], "technical_weaknesses": ["string"] }`;

    const userPrompt = `Role Blueprint: ${blueprint ? JSON.stringify(blueprint) : "Generic"}\nQ: ${question}\nA: ${answer}`;
    
    try {
        const res = await groq.chat.completions.create({
            messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: userPrompt }],
            model: "llama-3.3-70b-versatile", temperature: 0.1, response_format: { type: "json_object" },
        });
        const content = res.choices[0]?.message?.content || "{}";
        const cleanContent = content.replace(/```json\n?|\n?```/g, "").trim();
        return TechnicalAgentSchema.parse(JSON.parse(cleanContent));
    } catch (e) {
        console.error("TechnicalAgent Error:", e);
        throw new Error("Failed to run Technical Agent");
    }
}

export async function runBehavioralAgent(question: string, answer: string, blueprint: InterviewBlueprint | null, gradingStrictness = 7) {
        const groq = getGroqClient();
const SYSTEM_PROMPT = `You are the BEHAVIORAL EVALUATOR of a hiring panel.
Your ONLY focus is communication clarity, leadership, and ownership mentality. Do NOT care about technical accuracy.
AI Grading Strictness: ${gradingStrictness}/10. (1 = very lenient, 10 = extremely harsh and pedantic. Evaluate response structure and alignment with STAR method strictly according to this level.)
Output valid JSON matching: { "communication_score": number(0-10), "leadership_score": number(0-10), "ownership_score": number(0-10), "feedback": "string", "behavioral_strengths": ["string"], "behavioral_weaknesses": ["string"] }`;

    const userPrompt = `Role Blueprint: ${blueprint ? JSON.stringify(blueprint) : "Generic"}\nQ: ${question}\nA: ${answer}`;
    
    try {
        const res = await groq.chat.completions.create({
            messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: userPrompt }],
            model: "llama-3.3-70b-versatile", temperature: 0.1, response_format: { type: "json_object" },
        });
        const content = res.choices[0]?.message?.content || "{}";
        const cleanContent = content.replace(/```json\n?|\n?```/g, "").trim();
        return BehavioralAgentSchema.parse(JSON.parse(cleanContent));
    } catch (e) {
        console.error("BehavioralAgent Error:", e);
        throw new Error("Failed to run Behavioral Agent");
    }
}

export async function runAuthenticityAgent(question: string, answer: string, history: any[], gradingStrictness = 7) {
        const groq = getGroqClient();
const SYSTEM_PROMPT = `You are the AUTHENTICITY EVALUATOR of a hiring panel.
Your ONLY focus is detecting lies, buzzword abuse, hallucinated APIs, contradictions, and fake seniority.
AI Grading Strictness: ${gradingStrictness}/10. (1 = very lenient, 10 = extremely harsh. Punish score significantly if any fake claims are found.)
If you detect suspicion, punish the authenticity score and generate a verification_question.
Output valid JSON matching: { "authenticity_score": number(0-100), "confidence_score": number(0-10), "hallucination_detected": boolean, "contradiction_detected": boolean, "buzzword_abuse": boolean, "fake_seniority_detected": boolean, "suspicious_claims": ["string"], "verification_question": "string (optional)" }`;

    const userPrompt = `History: ${JSON.stringify(history)}\nQ: ${question}\nA: ${answer}`;
    
    try {
        const res = await groq.chat.completions.create({
            messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: userPrompt }],
            model: "llama-3.3-70b-versatile", temperature: 0.1, response_format: { type: "json_object" },
        });
        const content = res.choices[0]?.message?.content || "{}";
        const cleanContent = content.replace(/```json\n?|\n?```/g, "").trim();
        return AuthenticityAgentSchema.parse(JSON.parse(cleanContent));
    } catch (e) {
        console.error("AuthenticityAgent Error:", e);
        throw new Error("Failed to run Authenticity Agent");
    }
}

export async function runRecruiterAgent(question: string, answer: string, blueprint: InterviewBlueprint | null, technicalScore: number, communicationScore: number) {
        const groq = getGroqClient();
const SYSTEM_PROMPT = `You are the RECRUITER STRATEGIST of a hiring panel.
Your ONLY focus is determining role fit, business alignment, and hiring confidence based on the candidate's responses and the technical/communication scores from other agents.
Output valid JSON matching: { "hiring_confidence": number(0-100), "role_fit_score": number(0-10), "growth_potential": number(0-10), "recruiter_recommendation": "Strong Hire" | "Hire" | "Borderline" | "Weak Hire" | "Reject", "business_alignment": "string" }`;

    const userPrompt = `Role Blueprint: ${blueprint ? JSON.stringify(blueprint) : "Generic"}\nTechnical Score: ${technicalScore}\nCommunication Score: ${communicationScore}\nQ: ${question}\nA: ${answer}`;
    
    try {
        const res = await groq.chat.completions.create({
            messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: userPrompt }],
            model: "llama-3.3-70b-versatile", temperature: 0.1, response_format: { type: "json_object" },
        });
        const content = res.choices[0]?.message?.content || "{}";
        const cleanContent = content.replace(/```json\n?|\n?```/g, "").trim();
        return RecruiterAgentSchema.parse(JSON.parse(cleanContent));
    } catch (e) {
        console.error("RecruiterAgent Error:", e);
        throw new Error("Failed to run Recruiter Agent");
    }
}

export async function runTelemetryAgent(telemetryData: any, cheatingSensitivity = 8) {
        const groq = getGroqClient();
const SYSTEM_PROMPT = `You are the TELEMETRY & BEHAVIOR ANALYST of a hiring panel.
Your ONLY focus is analyzing webcam telemetry, focus drift, and stress indicators to detect suspicious behavior or confidence trends.
Cheating Sensitivity: ${cheatingSensitivity}/10. (1 = relaxed, 10 = maximum strictness, mark as High risk for any gaze drift, page switching, or window blur.)
Output valid JSON matching: { "focus_score": number(0-100), "cheating_risk": "Low" | "Medium" | "High", "stress_level": "Low" | "Medium" | "High", "confidence_trend": "Rising" | "Stable" | "Falling", "behavioral_anomalies": ["string"] }`;

    const userPrompt = `Live Telemetry Data: ${JSON.stringify(telemetryData)}`;
    
    try {
        const res = await groq.chat.completions.create({
            messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: userPrompt }],
            model: "llama-3.1-8b-instant", temperature: 0.1, response_format: { type: "json_object" },
        });
        const content = res.choices[0]?.message?.content || "{}";
        const cleanContent = content.replace(/```json\n?|\n?```/g, "").trim();
        return TelemetryAgentSchema.parse(JSON.parse(cleanContent));
    } catch (e) {
        console.error("TelemetryAgent Error:", e);
        throw new Error("Failed to run Telemetry Agent");
    }
}
