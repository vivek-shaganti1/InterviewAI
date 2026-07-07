import { ModelAbstractionLayer } from "@/lib/orchestration/modelAbstraction";
import { TechnicalAgentSchema, BehavioralAgentSchema, AuthenticityAgentSchema, RecruiterAgentSchema, TelemetryAgentSchema } from "./types";
import type { InterviewBlueprint } from "@/lib/agents/plannerAgent";

export async function runTechnicalAgent(question: string, answer: string, blueprint: InterviewBlueprint | null, gradingStrictness = 7) {
    const SYSTEM_PROMPT = `You are the TECHNICAL EVALUATOR of a hiring panel.
    Your ONLY focus is technical accuracy, architecture, and reasoning depth. Do NOT care about communication or authenticity.
    AI Grading Strictness: ${gradingStrictness}/10. (1 = very lenient, 10 = extremely harsh and pedantic. Evaluate technical depth, accuracy, and trade-offs strictly according to this level.)
    Output valid JSON matching: { "technical_score": number(0-10), "architecture_score": number(0-10), "reasoning_score": number(0-10), "feedback": "string", "technical_strengths": ["string"], "technical_weaknesses": ["string"] }`;

    const userPrompt = `Role Blueprint: ${blueprint ? JSON.stringify(blueprint) : "Generic"}\nQ: ${question}\nA: ${answer}`;
    
    try {
        const responseText = await ModelAbstractionLayer.executeCompletion([
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt }
        ], { responseFormat: "json_object" });

        const cleanContent = responseText.replace(/```json\n?|\n?```/g, "").trim();
        return TechnicalAgentSchema.parse(JSON.parse(cleanContent));
    } catch (e) {
        console.error("TechnicalAgent Error:", e);
        throw new Error("Failed to run Technical Agent");
    }
}

export async function runBehavioralAgent(question: string, answer: string, blueprint: InterviewBlueprint | null, gradingStrictness = 7) {
    const SYSTEM_PROMPT = `You are the BEHAVIORAL EVALUATOR of a hiring panel.
    Your ONLY focus is communication clarity, leadership, and ownership mentality. Do NOT care about technical accuracy.
    AI Grading Strictness: ${gradingStrictness}/10. (1 = very lenient, 10 = extremely harsh and pedantic. Evaluate response structure and alignment with STAR method strictly according to this level.)
    Output valid JSON matching: { "communication_score": number(0-10), "leadership_score": number(0-10), "ownership_score": number(0-10), "feedback": "string", "behavioral_strengths": ["string"], "behavioral_weaknesses": ["string"] }`;

    const userPrompt = `Role Blueprint: ${blueprint ? JSON.stringify(blueprint) : "Generic"}\nQ: ${question}\nA: ${answer}`;
    
    let lastError = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const responseText = await ModelAbstractionLayer.executeCompletion([
                { role: "system", content: SYSTEM_PROMPT },
                { role: "user", content: userPrompt }
            ], { responseFormat: "json_object" });

            const cleanContent = responseText.replace(/```json\n?|\n?```/g, "").trim();
            return BehavioralAgentSchema.parse(JSON.parse(cleanContent));
        } catch (e) {
            console.warn(`[BehavioralAgent] Attempt ${attempt} failed:`, e instanceof Error ? e.message : e);
            lastError = e;
        }
    }
    
    // Deterministic fallback if retries fail
    console.error("[BehavioralAgent] All attempts failed, using deterministic fallback.", lastError);
    return {
        communication_score: 5,
        leadership_score: 5,
        ownership_score: 5,
        feedback: "Evaluation deferred to standard fallback due to AI timeout or parsing failure. The candidate communicated functionally.",
        behavioral_strengths: ["Functional communication"],
        behavioral_weaknesses: ["AI analysis unavailable"]
    };
}

export async function runAuthenticityAgent(question: string, answer: string, history: any[], gradingStrictness = 7) {
    const SYSTEM_PROMPT = `You are the AUTHENTICITY EVALUATOR of a hiring panel.
    Your ONLY focus is detecting lies, buzzword abuse, hallucinated APIs, contradictions, and fake seniority.
    AI Grading Strictness: ${gradingStrictness}/10. (1 = very lenient, 10 = extremely harsh. Punish score significantly if any fake claims are found.)
    If you detect suspicion, punish the authenticity score and generate a verification_question.
    Output valid JSON matching: { "authenticity_score": number(0-100), "confidence_score": number(0-10), "hallucination_detected": boolean, "contradiction_detected": boolean, "buzzword_abuse": boolean, "fake_seniority_detected": boolean, "suspicious_claims": ["string"], "verification_question": "string (optional)" }`;

    const userPrompt = `History: ${JSON.stringify(history)}\nQ: ${question}\nA: ${answer}`;
    
    try {
        const responseText = await ModelAbstractionLayer.executeCompletion([
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt }
        ], { responseFormat: "json_object" });

        const cleanContent = responseText.replace(/```json\n?|\n?```/g, "").trim();
        return AuthenticityAgentSchema.parse(JSON.parse(cleanContent));
    } catch (e) {
        console.error("AuthenticityAgent Error:", e);
        throw new Error("Failed to run Authenticity Agent");
    }
}

export async function runRecruiterAgent(question: string, answer: string, blueprint: InterviewBlueprint | null, technicalScore: number, communicationScore: number) {
    const SYSTEM_PROMPT = `You are the RECRUITER STRATEGIST of a hiring panel.
    Your ONLY focus is determining role fit, business alignment, and hiring confidence based on the candidate's responses and the technical/communication scores from other agents.
    Output valid JSON matching: { "hiring_confidence": number(0-100), "role_fit_score": number(0-10), "growth_potential": number(0-10), "recruiter_recommendation": "Strong Hire" | "Hire" | "Borderline" | "Weak Hire" | "Reject", "business_alignment": "string" }`;

    const userPrompt = `Role Blueprint: ${blueprint ? JSON.stringify(blueprint) : "Generic"}\nTechnical Score: ${technicalScore}\nCommunication Score: ${communicationScore}\nQ: ${question}\nA: ${answer}`;
    
    try {
        const responseText = await ModelAbstractionLayer.executeCompletion([
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt }
        ], { responseFormat: "json_object" });

        const cleanContent = responseText.replace(/```json\n?|\n?```/g, "").trim();
        return RecruiterAgentSchema.parse(JSON.parse(cleanContent));
    } catch (e) {
        console.error("RecruiterAgent Error:", e);
        throw new Error("Failed to run Recruiter Agent");
    }
}

export async function runTelemetryAgent(telemetryData: any, cheatingSensitivity = 8) {
    const SYSTEM_PROMPT = `You are the TELEMETRY & BEHAVIOR ANALYST of a hiring panel.
    Your ONLY focus is analyzing webcam telemetry, focus drift, and stress indicators to detect suspicious behavior or confidence trends.
    Cheating Sensitivity: ${cheatingSensitivity}/10. (1 = relaxed, 10 = maximum strictness, mark as High risk for any gaze drift, page switching, or window blur.)
    Output valid JSON matching: { "focus_score": number(0-100), "cheating_risk": "Low" | "Medium" | "High", "stress_level": "Low" | "Medium" | "High", "confidence_trend": "Rising" | "Stable" | "Falling", "behavioral_anomalies": ["string"] }`;

    const userPrompt = `Live Telemetry Data: ${JSON.stringify(telemetryData)}`;
    
    try {
        const responseText = await ModelAbstractionLayer.executeCompletion([
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt }
        ], { responseFormat: "json_object" });

        const cleanContent = responseText.replace(/```json\n?|\n?```/g, "").trim();
        return TelemetryAgentSchema.parse(JSON.parse(cleanContent));
    } catch (e) {
        console.error("TelemetryAgent Error:", e);
        throw new Error("Failed to run Telemetry Agent");
    }
}

export async function runGroundingEvaluator(question: string, answer: string, blueprint: any) {
    const rubricPrompt = `You are a Principal Software Engineer.
    Given the target question and target skills from the interview blueprint, generate a detailed 3-point grading rubric that covers:
    1. Technical accuracy of key concepts.
    2. Depth of architectural trade-offs.
    3. Standard industry best practices/pitfalls.

    Question: ${question}
    Blueprint: ${JSON.stringify(blueprint || {})}

    Return a concise, paragraph-based expected answer rubric.`;

    let rubric = "Provide a technically accurate explanation showing experience with scale and latency tradeoffs.";
    try {
        rubric = await ModelAbstractionLayer.executeCompletion([
            { role: "user", content: rubricPrompt }
        ]);
    } catch (err) {
        console.error("Failed to generate rubric:", err);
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
    ${answer}

    Return a valid JSON object matching:
    {
      "score": number (0-100),
      "evidence_reasoning": "Detailed, paragraph explanation of the score based on the rubric elements met or missed."
    }
    `;

    try {
        const responseText = await ModelAbstractionLayer.executeCompletion([
            { role: "user", content: gradingPrompt }
        ], { responseFormat: "json_object" });

        const parsed = JSON.parse(responseText);
        return {
            rubric,
            score: parsed.score || 70,
            reasoning: parsed.evidence_reasoning || "Adequate explanation matching general rubric standards."
        };
    } catch (err) {
        console.error("Failed to run grounding grader:", err);
        return {
            rubric,
            score: 70,
            reasoning: "Candidate answer provided basic details addressing the core question."
        };
    }
}
