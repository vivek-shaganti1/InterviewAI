import Groq from "groq-sdk";
import { NextQuestionSchema, NextQuestion, InterviewSession, InterviewState } from "./types";
import { determineNextState } from "./stateMachine";
import type { InterviewBlueprint } from "@/lib/job-intelligence/validation";

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY,
});

export async function generateNextQuestion(
    session: InterviewSession,
    blueprint: InterviewBlueprint | null,
    roomConfig?: any
): Promise<NextQuestion> {
    
    const nextState = determineNextState(session);
    
    // Update session state for the prompt context
    const simulatedSession = { ...session, state: nextState };

    const persona = roomConfig?.interviewerPersona || 'neutral';
    const personaMap: Record<string, string> = {
        'faang': 'You are a FAANG-level interviewer. You demand extreme precision, optimize for Big-O, and are highly critical of non-optimal solutions.',
        'cto': 'You are a startup CTO. You care deeply about system design, practical trade-offs, getting things shipped, and overall architectural vision.',
        'stress': 'You are a Stress-Test interviewer. You are notoriously difficult, interrupt often with edge cases, and push the candidate to their limit.'
    };
    const personaInstructions = personaMap[persona] || 'You are an AI Technical Interviewer acting as a Hiring Manager.';

    const SYSTEM_PROMPT = `${personaInstructions}
You are conducting an interview based on the provided Interview Blueprint.
Current Interview Phase: ${nextState}

Rules for Question Generation:
1. INTRODUCTION: Ask a brief welcoming question.
2. WARMUP: Ask an easy question about their resume or background.
3. TECHNICAL: Ask a question targeting the 'missing_skills' or 'interview_focus' from the blueprint. If applicable, ask a **coding challenge**.
4. DEEP_DIVE: Ask a very complex architecture, system design, or advanced algorithmic coding question based on their strongest skill.
5. STRESS_TEST: Push them on a difficult edge case, optimization problem, or debugging scenario.
6. BEHAVIORAL: Ask a standard STAR method behavioral question.
7. CLOSING: Ask if they have any questions for you.

Follow-ups & Strategy:
If the previous answer was code-based, ask them to optimize their code or explain their logic and time complexity.
If the candidate showed hesitation, stuttering, or low confidence in their voice analysis (telemetry), you MUST ask a probing follow-up on that exact topic to test their true depth of knowledge.
If they have 'suspicious_domains' or 'contradiction_history', interrogate them aggressively.
If they have a specific 'next_best_strategy' defined in memory, YOU MUST FOLLOW IT.

OUTPUT FORMAT:
Return valid JSON exactly matching this schema:
{
  "current_state": "${nextState}",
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
            model: "llama3-70b-8192",
            temperature: 0.7, // slightly higher for variety in questions
            response_format: { type: "json_object" },
        });

        const responseContent = chatCompletion.choices[0]?.message?.content || "{}";
        
        const parsedJson = JSON.parse(responseContent);
        // Force the state to match the state machine's decision
        parsedJson.current_state = nextState; 
        return NextQuestionSchema.parse(parsedJson);
    } catch (error) {
        console.error("Failed to parse Next Question or Invalid API Key. Falling back to Mock Data:", error);
        return {
            current_state: nextState,
            question_text: nextState === InterviewState.INTRODUCTION 
                ? "Welcome! Could you briefly walk me through your background and your most recent project?" 
                : nextState === InterviewState.TECHNICAL
                ? "How do you handle state management and performance optimization in large-scale React applications?"
                : "Can you design a scalable microservices architecture for a real-time chat application?",
            expected_answer_keywords: ["React", "State Management", "Microservices", "Scalability"],
            complexity: 6,
            is_follow_up: false
        };
    }
}
