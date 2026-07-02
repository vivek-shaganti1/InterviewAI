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
    const historyLength = session.history ? session.history.length : 0;
    const parsedQuestionCount = roomConfig?.questionCount ? parseInt(roomConfig.questionCount.toString(), 10) : 10;
    const questionLimit = isNaN(parsedQuestionCount) ? 10 : parsedQuestionCount;

    // 1. Question Count Enforcer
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

    const persona = roomConfig?.interviewerPersona || 'neutral';
    const personaMap: Record<string, string> = {
        'faang': 'You are a FAANG-level interviewer. Enforce optimal Big-O bounds and demand clean modular structures.',
        'cto': 'You are a startup CTO. Emphasize speed, practical library choices, and overall shipping logic.',
        'stress': 'You are a Stress-Test interviewer. Focus aggressively on failures and push edge conditions.'
    };
    const personaInstructions = personaMap[persona] || 'You are an AI Technical Interviewer acting as a Hiring Manager.';

    const determineStateAndDifficulty = async () => {
        const calculatedDifficulty = await runAdaptiveDifficultyAgent(session.history || []);
        const parsedQuestionCount = roomConfig?.questionCount ? parseInt(roomConfig.questionCount.toString(), 10) : 10;
        const totalQuestions = isNaN(parsedQuestionCount) ? 10 : parsedQuestionCount;
        const codingEnabled = roomConfig?.enableCodingRound !== false;

        let targetState = InterviewState.INTRODUCTION;
        let questionType: "text" | "coding" = "text";
        let codingMetadata: any = undefined;

        if (historyLength <= 0) {
            targetState = InterviewState.INTRODUCTION;
        } else if (historyLength >= totalQuestions - 1) {
            targetState = InterviewState.CLOSING;
        } else {
            const availableSlots = totalQuestions - 2;
            let resumeCount = Math.max(1, Math.round(availableSlots * 0.15));
            let codingCount = codingEnabled ? Math.max(1, Math.round(availableSlots * 0.20)) : 0;
            let technicalCount = Math.max(1, Math.round(availableSlots * 0.35));
            let sysDesignCount = Math.max(1, Math.round(availableSlots * 0.15));
            let behavioralCount = Math.max(1, availableSlots - (resumeCount + codingCount + sysDesignCount + technicalCount));

            let sum = resumeCount + codingCount + sysDesignCount + technicalCount + behavioralCount;
            if (sum !== availableSlots) {
                behavioralCount += (availableSlots - sum);
            }

            const resumeEnd = 1 + resumeCount;
            const technicalEnd = resumeEnd + technicalCount;
            const codingEnd = technicalEnd + codingCount;
            const behavioralEnd = codingEnd + behavioralCount;

            if (historyLength < resumeEnd) {
                targetState = InterviewState.RESUME;
            } else if (historyLength < technicalEnd) {
                targetState = InterviewState.TECHNICAL;
            } else if (historyLength < codingEnd) {
                targetState = InterviewState.CODING;
                questionType = "coding";

                const codingIndex = historyLength - technicalEnd;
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
            } else if (historyLength < behavioralEnd) {
                targetState = InterviewState.BEHAVIORAL;
            } else {
                targetState = InterviewState.SYSTEM_DESIGN;
            }
        }
        return { targetState, questionType, codingMetadata, calculatedDifficulty };
    };

    const maxRetries = 2;
    let attempt = 0;
    let nextQ: NextQuestion | null = null;

    // 1. Planner with Retry Logic
    while (attempt <= maxRetries && !nextQ) {
        try {
            nextQ = await AgentRegistry.runControlledTask("InterviewPlanner", async () => {
                const { targetState, questionType, codingMetadata, calculatedDifficulty } = await determineStateAndDifficulty();
                return await runQuestionGeneratorAgent(
                    targetState,
                    calculatedDifficulty,
                    blueprint,
                    session.history || [],
                    personaInstructions,
                    questionType,
                    codingMetadata
                );
            });
            if (nextQ) {
                console.log(JSON.stringify({
                    component: "Orchestration",
                    action: "QuestionGeneration",
                    status: "success",
                    retries: attempt,
                    recovery_path: "Planner",
                    question_count_generated: historyLength + 1
                }));
                return nextQ;
            }
        } catch (error: any) {
            attempt++;
            console.warn(`[Recovery] Planner attempt ${attempt} failed internally: ${error.message}`);
            if (attempt <= maxRetries) {
                const backoff = Math.pow(2, attempt) * 1000;
                await new Promise(res => setTimeout(res, backoff));
            }
        }
    }

    // 2. Direct Question Generator (Skip Planner)
    try {
        console.warn("[Recovery] Planner exhausted retries. Falling back to direct Question Generator.");
        let targetState = InterviewState.TECHNICAL;
        let questionType: "text" | "coding" = "text";
        let codingMetadata: any = undefined;
        let calculatedDifficulty = roomConfig?.difficulty || "Medium";

        try {
            const result = await determineStateAndDifficulty();
            targetState = result.targetState;
            questionType = result.questionType;
            codingMetadata = result.codingMetadata;
            calculatedDifficulty = result.calculatedDifficulty;
        } catch (e) {
            console.warn(`[Recovery] determineStateAndDifficulty failed:`, e);
        }
        
        nextQ = await runQuestionGeneratorAgent(
            targetState,
            calculatedDifficulty,
            blueprint,
            session.history || [],
            personaInstructions,
            questionType,
            codingMetadata
        );

        if (nextQ) {
            console.log(JSON.stringify({
                component: "Orchestration",
                action: "QuestionGeneration",
                status: "recovered",
                retries: attempt,
                recovery_path: "DirectGenerator",
                question_count_generated: historyLength + 1
            }));
            return nextQ;
        }
    } catch (qgError: any) {
        console.warn(`[Recovery] Direct Question Generator failed: ${qgError.message}`);
    }

    // 3. Deterministic Fallback
    console.warn("[Recovery] Question Generator failed. Yielding deterministic fallback question.");
    const role = roomConfig?.role || "Candidate";
    const difficulty = roomConfig?.difficulty || "Medium";
    const skills = roomConfig?.skills || "your core skills";
    const fallbackQ = `Based on your experience as a ${role}, please describe how you would apply ${skills} to solve a ${difficulty} complexity problem?`;

    console.log(JSON.stringify({
        component: "Orchestration",
        action: "QuestionGeneration",
        status: "deterministic_fallback",
        retries: attempt,
        recovery_path: "Deterministic",
        question_count_generated: historyLength + 1
    }));

    return {
        current_state: InterviewState.TECHNICAL,
        question_text: fallbackQ,
        expected_answer_keywords: ["experience", "solution", "approach", "skills"],
        complexity: 3,
        is_follow_up: false,
        question_type: "text"
    };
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
