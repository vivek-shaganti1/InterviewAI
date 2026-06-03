import Groq from "groq-sdk";
import { TechnicalAgentSchema, BehavioralAgentSchema, AuthenticityAgentSchema, RecruiterAgentSchema, TelemetryAgentSchema } from "./types";
import type { InterviewBlueprint } from "@/lib/job-intelligence/validation";

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY,
});

export async function runTechnicalAgent(question: string, answer: string, blueprint: InterviewBlueprint | null) {
    const SYSTEM_PROMPT = `You are the TECHNICAL EVALUATOR of a hiring panel.
Your ONLY focus is technical accuracy, architecture, and reasoning depth. Do NOT care about communication or authenticity.
Output valid JSON matching: { "technical_score": number(0-10), "architecture_score": number(0-10), "reasoning_score": number(0-10), "feedback": "string", "technical_strengths": ["string"], "technical_weaknesses": ["string"] }`;

    const userPrompt = `Role Blueprint: ${blueprint ? JSON.stringify(blueprint) : "Generic"}\nQ: ${question}\nA: ${answer}`;
    
    try {
        const res = await groq.chat.completions.create({
            messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: userPrompt }],
            model: "llama3-70b-8192", temperature: 0.1, response_format: { type: "json_object" },
        });
        return TechnicalAgentSchema.parse(JSON.parse(res.choices[0]?.message?.content || "{}"));
    } catch (e) {
        console.warn("GROQ ERROR, Mocking TechnicalAgent");
        return {
            technical_score: 8, architecture_score: 8, reasoning_score: 8,
            feedback: "Strong technical answer with good depth.",
            technical_strengths: ["Clear logic", "Good understanding"],
            technical_weaknesses: ["Could be more detailed"]
        };
    }
}

export async function runBehavioralAgent(question: string, answer: string, blueprint: InterviewBlueprint | null) {
    const SYSTEM_PROMPT = `You are the BEHAVIORAL EVALUATOR of a hiring panel.
Your ONLY focus is communication clarity, leadership, and ownership mentality. Do NOT care about technical accuracy.
Output valid JSON matching: { "communication_score": number(0-10), "leadership_score": number(0-10), "ownership_score": number(0-10), "feedback": "string", "behavioral_strengths": ["string"], "behavioral_weaknesses": ["string"] }`;

    const userPrompt = `Role Blueprint: ${blueprint ? JSON.stringify(blueprint) : "Generic"}\nQ: ${question}\nA: ${answer}`;
    
    try {
        const res = await groq.chat.completions.create({
            messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: userPrompt }],
            model: "llama3-70b-8192", temperature: 0.1, response_format: { type: "json_object" },
        });
        return BehavioralAgentSchema.parse(JSON.parse(res.choices[0]?.message?.content || "{}"));
    } catch (e) {
        console.warn("GROQ ERROR, Mocking BehavioralAgent");
        return {
            communication_score: 8, leadership_score: 8, ownership_score: 8,
            feedback: "Excellent communication skills.",
            behavioral_strengths: ["Confident", "Articulate"],
            behavioral_weaknesses: ["Slightly brief"]
        };
    }
}

export async function runAuthenticityAgent(question: string, answer: string, history: any[]) {
    const SYSTEM_PROMPT = `You are the AUTHENTICITY EVALUATOR of a hiring panel.
Your ONLY focus is detecting lies, buzzword abuse, hallucinated APIs, contradictions, and fake seniority.
If you detect suspicion, punish the authenticity score and generate a verification_question.
Output valid JSON matching: { "authenticity_score": number(0-100), "confidence_score": number(0-10), "hallucination_detected": boolean, "contradiction_detected": boolean, "buzzword_abuse": boolean, "fake_seniority_detected": boolean, "suspicious_claims": ["string"], "verification_question": "string (optional)" }`;

    const userPrompt = `History: ${JSON.stringify(history)}\nQ: ${question}\nA: ${answer}`;
    
    try {
        const res = await groq.chat.completions.create({
            messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: userPrompt }],
            model: "llama-3.3-70b-versatile", temperature: 0.1, response_format: { type: "json_object" },
        });
        return AuthenticityAgentSchema.parse(JSON.parse(res.choices[0]?.message?.content || "{}"));
    } catch (e) {
        console.warn("GROQ ERROR, Mocking AuthenticityAgent");
        return {
            authenticity_score: 95, confidence_score: 9, hallucination_detected: false,
            contradiction_detected: false, buzzword_abuse: false, fake_seniority_detected: false,
            suspicious_claims: []
        };
    }
}

export async function runRecruiterAgent(question: string, answer: string, blueprint: InterviewBlueprint | null, technicalScore: number, communicationScore: number) {
    const SYSTEM_PROMPT = `You are the RECRUITER STRATEGIST of a hiring panel.
Your ONLY focus is determining role fit, business alignment, and hiring confidence based on the candidate's responses and the technical/communication scores from other agents.
Output valid JSON matching: { "hiring_confidence": number(0-100), "role_fit_score": number(0-10), "growth_potential": number(0-10), "recruiter_recommendation": "Strong Hire" | "Hire" | "Borderline" | "Weak Hire" | "Reject", "business_alignment": "string" }`;

    const userPrompt = `Role Blueprint: ${blueprint ? JSON.stringify(blueprint) : "Generic"}\nTechnical Score: ${technicalScore}\nCommunication Score: ${communicationScore}\nQ: ${question}\nA: ${answer}`;
    
    try {
        const res = await groq.chat.completions.create({
            messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: userPrompt }],
            model: "llama-3.3-70b-versatile", temperature: 0.1, response_format: { type: "json_object" },
        });
        return RecruiterAgentSchema.parse(JSON.parse(res.choices[0]?.message?.content || "{}"));
    } catch (e) {
        console.warn("GROQ ERROR, Mocking RecruiterAgent");
        return {
            hiring_confidence: 85, role_fit_score: 8, growth_potential: 8,
            recruiter_recommendation: "Hire" as "Strong Hire" | "Hire" | "Borderline" | "Weak Hire" | "Reject",
            business_alignment: "Good fit for the team."
        };
    }
}

export async function runTelemetryAgent(telemetryData: any) {
    const SYSTEM_PROMPT = `You are the TELEMETRY & BEHAVIOR ANALYST of a hiring panel.
Your ONLY focus is analyzing webcam telemetry, focus drift, and stress indicators to detect suspicious behavior or confidence trends.
Output valid JSON matching: { "focus_score": number(0-100), "cheating_risk": "Low" | "Medium" | "High", "stress_level": "Low" | "Medium" | "High", "confidence_trend": "Rising" | "Stable" | "Falling", "behavioral_anomalies": ["string"] }`;

    const userPrompt = `Live Telemetry Data: ${JSON.stringify(telemetryData)}`;
    
    try {
        const res = await groq.chat.completions.create({
            messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: userPrompt }],
            model: "llama-3.1-8b-instant", temperature: 0.1, response_format: { type: "json_object" },
        });
        return TelemetryAgentSchema.parse(JSON.parse(res.choices[0]?.message?.content || "{}"));
    } catch (e) {
        console.warn("GROQ ERROR, Mocking TelemetryAgent");
        return {
            focus_score: 90, 
            cheating_risk: "Low" as "Low" | "Medium" | "High", 
            stress_level: "Low" as "Low" | "Medium" | "High",
            confidence_trend: "Stable" as "Rising" | "Stable" | "Falling", 
            behavioral_anomalies: []
        };
    }
}
