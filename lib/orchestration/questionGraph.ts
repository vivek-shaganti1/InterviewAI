import Groq from "groq-sdk";
import { NextQuestionSchema, NextQuestion, InterviewSession, InterviewState } from "./types";
import type { InterviewBlueprint } from "@/lib/job-intelligence/validation";

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY || "gsk_dummy_key_for_build",
});

export async function generateNextQuestion(
    session: InterviewSession,
    blueprint: InterviewBlueprint | null,
    roomConfig?: any
): Promise<NextQuestion> {
    const currentState = session.state || InterviewState.INTRODUCTION;
    const historyLength = session.history ? session.history.length : 0;

    // 1. Question Count Enforcer
    const questionLimit = roomConfig?.questionCount ?? 5;
    if (historyLength >= questionLimit && currentState !== InterviewState.CLOSING) {
        return {
            current_state: InterviewState.CLOSING,
            question_text: "Thank you for taking the time to interview with us today. Do you have any questions for me about the role, the team, or next steps?",
            expected_answer_keywords: ["questions", "team", "role", "next steps"],
            complexity: 1,
            is_follow_up: false
        };
    }

    // 2. Count coding rounds in history
    const codingRoundsLimit = roomConfig?.numberOfCodingQuestions ?? 1;
    const codingRoundsCount = session.history ? session.history.filter(h => h.answer && h.answer.includes("[Code Submission")).length : 0;
    const codingRoundBanned = codingRoundsCount >= codingRoundsLimit;

    // 3. Extrapolate configuration parameters
    const dsaFocus = roomConfig?.dsaFocus ?? 20;
    const sysDesignFocus = roomConfig?.sysDesignFocus ?? 20;
    const behavioralFocus = roomConfig?.behavioralFocus ?? 20;
    const resumeFocus = roomConfig?.resumeFocus ?? 20;
    const jdFocus = roomConfig?.jdFocus ?? 20;
    const codingDifficulty = roomConfig?.codingDifficulty ?? "Medium";
    const codingCategories = roomConfig?.codingCategories ? (Array.isArray(roomConfig.codingCategories) ? roomConfig.codingCategories.join(", ") : roomConfig.codingCategories) : "Arrays, Strings, HashMap";

    const persona = roomConfig?.interviewerPersona || 'neutral';
    const personaMap: Record<string, string> = {
        'faang': 'You are a FAANG-level interviewer. You demand extreme precision, optimize for Big-O, and are highly critical of non-optimal solutions.',
        'cto': 'You are a startup CTO. You care deeply about system design, practical trade-offs, getting things shipped, and overall architectural vision.',
        'stress': 'You are a Stress-Test interviewer. You are notoriously difficult, interrupt often with edge cases, and push the candidate to their limit.'
    };
    const personaInstructions = personaMap[persona] || 'You are an AI Technical Interviewer acting as a Hiring Manager.';

    // Construct constraint-based prompt modifiers
    let codingRoundConstraints = "";
    if (codingRoundBanned) {
        codingRoundConstraints = `\nCRITICAL CONSTRAINT: You MUST NOT ask any coding challenge or request the candidate to write code. The candidate has reached their limit of ${codingRoundsLimit} coding questions. Focus on conceptual, system design, or behavioral topics instead.`;
    } else if (roomConfig?.enableCodingRound === false) {
        codingRoundConstraints = `\nCRITICAL CONSTRAINT: Coding challenges are DISABLED for this room. You MUST NOT ask any coding questions or request the candidate to write code.`;
    } else {
        codingRoundConstraints = `\nCODING CONSTRAINT: If you decide to initiate a coding challenge/question, it MUST be of ${codingDifficulty} difficulty and target categories like: ${codingCategories}. Only ${codingRoundsLimit - codingRoundsCount} coding round(s) remaining.`;
    }

    const SYSTEM_PROMPT = `${personaInstructions}
You are an expert technical interviewer conducting an interview based on the provided Interview Blueprint.
Current Interview Phase: ${currentState}

The interview MUST be dynamic. You must decide the NEXT PHASE of the interview based on the candidate's performance.
Available Phases: INTRODUCTION, WARMUP, TECHNICAL, DEEP_DIVE, STRESS_TEST, BEHAVIORAL, CLOSING.

Rules for Question Generation:
1. INTRODUCTION: Ask a brief welcoming question.
2. WARMUP: Ask an easy question about their resume or background.
3. TECHNICAL: Ask a question targeting the 'missing_skills' or 'interview_focus' from the blueprint.
4. DEEP_DIVE: Ask a very complex architecture, system design, or advanced algorithmic question based on their strongest skill.
5. STRESS_TEST: Push them on a difficult edge case, optimization problem, or debugging scenario.
6. BEHAVIORAL: Ask a standard STAR method behavioral question.
7. CLOSING: Ask if they have any questions for you.

Topic Focus Distribution (Weights):
- Data Structures & Algorithms (DSA) weight: ${dsaFocus}%
- System Design & Architecture weight: ${sysDesignFocus}%
- Behavioral & Leadership weight: ${behavioralFocus}%
Bias the type of questions asked to reflect this ratio.

Candidate Context Focus Weights:
- Candidate Resume focus: ${resumeFocus}%
- Job Description alignment focus: ${jdFocus}%
Use these weights to balance querying them on their background/resume vs testing them on specific job description competencies.

Coding Round Settings:${codingRoundConstraints}

Follow-ups & Strategy:
If the previous answer was code-based, ask them to optimize their code or explain their logic and time complexity.
If the candidate showed hesitation, stuttering, or low confidence in their voice analysis (telemetry), you MUST ask a probing follow-up on that exact topic to test their true depth of knowledge.
If they have 'suspicious_domains' or 'contradiction_history', interrogate them aggressively.
If they have a specific 'next_best_strategy' defined in memory, YOU MUST FOLLOW IT.

OUTPUT FORMAT:
Return valid JSON exactly matching this schema:
{
  "current_state": "THE_NEXT_PHASE_YOU_CHOSE",
  "question_text": "string",
  "expected_answer_keywords": ["string"],
  "complexity": number (1-10),
  "is_follow_up": boolean
}`;

    const userPrompt = `
INTERVIEW BLUEPRINT:
${blueprint ? JSON.stringify(blueprint, null, 2) : "Generic Software Engineer Interview"}

CANDIDATE INTELLIGENCE / MEMORY STATE:
${session.candidate_memory ? JSON.stringify(session.candidate_memory, null, 2) : "No persistent memory yet (First Question)."}

INTERVIEW HISTORY (Last 3 interactions):
${JSON.stringify(session.history.slice(-3), null, 2)}

Based on the candidate memory (weak_domains, suspicious_domains, next_best_strategy) and the history, generate the NEXT BEST QUESTION for the candidate.`;

    try {
        const chatCompletion = await groq.chat.completions.create({
            messages: [
                { role: "system", content: SYSTEM_PROMPT },
                { role: "user", content: userPrompt }
            ],
            model: "llama-3.3-70b-versatile",
            temperature: 0.7, // slightly higher for variety in questions
            response_format: { type: "json_object" },
        });

        const responseContent = chatCompletion.choices[0]?.message?.content || "{}";
        
        const parsedJson = JSON.parse(responseContent);
        return NextQuestionSchema.parse(parsedJson);
    } catch (error) {
        console.error("Failed to parse Next Question or Invalid API Key. Error:", error);
        throw new Error("Failed to generate real AI question.");
    }
}
