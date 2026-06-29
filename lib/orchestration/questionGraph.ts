import { AgentRegistry } from "@/lib/orchestration/agentRegistry";
import { NextQuestionSchema, NextQuestion, InterviewSession, InterviewState } from "./types";
import type { InterviewBlueprint } from "@/lib/agents/plannerAgent";
import { runAdaptiveDifficultyAgent } from "@/lib/agents/adaptiveAgent";
import { runCodingAssessmentAgent } from "@/lib/agents/codingAssessmentAgent";
import { runQuestionGeneratorAgent } from "@/lib/agents/questionAgent";

export async function generateNextQuestion(
    session: InterviewSession,
    blueprint: BlueprintInput | null,
    roomConfig?: any
): Promise<NextQuestion> {
    return await AgentRegistry.runControlledTask("InterviewPlanner", async () => {
        const historyLength = session.history ? session.history.length : 0;

        // 1. Question Count Enforcer
        const questionLimit = roomConfig?.questionCount ?? 10;
        if (historyLength >= questionLimit) {
            return {
                current_state: InterviewState.CLOSING,
                question_text: "Thank you for taking the time to interview with us today. Do you have any questions for me about the role, the team, or next steps?",
                expected_answer_keywords: ["questions", "team", "role", "next steps"],
                complexity: 1,
                is_follow_up: false,
                question_type: "text" as const
            };
        }

        // Determine current difficulty using AdaptiveDifficulty Agent (Agent 6)
        const calculatedDifficulty = await runAdaptiveDifficultyAgent(session.history || []);

        // Determine target phase based on history index
        let targetState = InterviewState.INTRODUCTION;
        let questionType: "text" | "coding" = "text";
        let codingMetadata: any = undefined;

        if (historyLength === 0) {
            targetState = InterviewState.INTRODUCTION;
        } else if (historyLength <= 2) {
            targetState = InterviewState.RESUME;
        } else if (historyLength <= 5) {
            targetState = InterviewState.TECHNICAL;
        } else if (historyLength <= 7) {
            targetState = InterviewState.SYSTEM_DESIGN;
        } else if (historyLength <= 9) {
            targetState = InterviewState.CODING;
            questionType = "coding";
            
            // Load coding problem using CodingAssessment Agent
            const codingIndex = historyLength - 8; // 8th and 9th questions are coding
            const bpCoding = blueprint?.coding_questions?.[codingIndex];
            
            const category = roomConfig?.codingCategories?.[0] || "Arrays";
            
            let problem;
            if (bpCoding) {
                problem = bpCoding;
            } else {
                problem = await runCodingAssessmentAgent(calculatedDifficulty, category, session.id || "");
            }
            
            codingMetadata = {
                title: problem.title,
                description: problem.description,
                difficulty: problem.difficulty,
                category: problem.category,
                visibleTestCases: problem.visibleTestCases || [],
                hiddenTestCases: problem.hiddenTestCases || []
            };
        } else {
            targetState = InterviewState.BEHAVIORAL;
        }

        // Generate persona instructions
        const persona = roomConfig?.interviewerPersona || 'neutral';
        const personaMap: Record<string, string> = {
            'faang': 'You are a FAANG-level interviewer. Enforce optimal Big-O bounds and demand clean modular structures.',
            'cto': 'You are a startup CTO. Emphasize speed, practical library choices, and overall shipping logic.',
            'stress': 'You are a Stress-Test interviewer. Focus aggressively on failures and push edge conditions.'
        };
        const personaInstructions = personaMap[persona] || 'You are an AI Technical Interviewer acting as a Hiring Manager.';

        // Generate the semantic question using QuestionGenerator Agent (Agent 5)
        const nextQ = await runQuestionGeneratorAgent(
            targetState,
            calculatedDifficulty,
            blueprint,
            session.history || [],
            personaInstructions,
            questionType,
            codingMetadata
        );

        return nextQ;
    });
}

// Support types
interface BlueprintInput {
    coding_questions?: Array<{
        title: string;
        description: string;
        difficulty: "Easy" | "Medium" | "Hard";
        category: string;
        visibleTestCases?: Array<{ input: string; output: string }>;
        hiddenTestCases?: Array<{ input: string; output: string }>;
    }>;
}
