import { AgentRegistry } from "@/lib/orchestration/agentRegistry";
import { NextQuestionSchema, NextQuestion, InterviewSession, InterviewState } from "./types";
import type { InterviewBlueprint } from "@/lib/agents/plannerAgent";
import { runAdaptiveDifficultyAgent } from "@/lib/agents/adaptiveAgent";
import { runCodingAssessmentAgent } from "@/lib/agents/codingAssessmentAgent";
import { runQuestionGeneratorAgent } from "@/lib/agents/questionAgent";

export async function generateNextQuestion(
    session: InterviewSession,
    blueprint: BlueprintInput | null,
    roomConfig?: any,
    resumeData?: any,
    jobDescription?: string,
    evaluations?: any[],
    candidateMemory?: any
): Promise<NextQuestion> {
    return await AgentRegistry.runControlledTask("InterviewPlanner", async () => {
        const historyLength = session.history ? session.history.length : 0;

        // 1. Question Count Enforcer
        const questionLimit = roomConfig?.questionCount ?? 10;
        // The last slot is the closing question. Its answer is not scored, so it
        // must never be a real interview question.
        if (historyLength >= Math.max(1, questionLimit - 1)) {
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

        const totalQuestions = roomConfig?.questionCount ?? 10;
        const codingEnabled = roomConfig?.enableCodingRound !== false;

        let targetState = InterviewState.INTRODUCTION;
        let questionType: "text" | "coding" = "text";
        let codingMetadata: any = undefined;

        if (historyLength <= 0) {
            targetState = InterviewState.INTRODUCTION;
        } else if (historyLength >= totalQuestions - 1) {
            targetState = InterviewState.CLOSING;
        } else {
            // Slots between the intro (index 0) and the closing slot. Each
            // phase gets one slot in priority order while slots remain; any
            // extra slots are shared by weight. The old floor-of-1 minimums
            // summed to more slots than existed for short interviews, which
            // made the behavioral count negative and dropped the coding round
            // (e.g. 4 questions: behavioral -2, no coding even when enabled).
            const availableSlots = Math.max(0, totalQuestions - 2);
            const counts: Record<string, number> = { technical: 0, coding: 0, resume: 0, behavioral: 0, sysDesign: 0 };
            let left = availableSlots;

            // The recruiter's "Number of Coding Questions" is reserved first,
            // as far as the slots allow. Before, the single middle slot of a
            // 3-question interview always went to a technical question, so a
            // room with the coding round enabled asked no coding question.
            const requestedCoding = codingEnabled ? Number(roomConfig?.numberOfCodingQuestions) : 0;
            const fixedCoding = codingEnabled && Number.isFinite(requestedCoding) && requestedCoding > 0;
            if (fixedCoding) {
                counts.coding = Math.min(Math.floor(requestedCoding), left);
                left -= counts.coding;
            }

            const phases: Array<{ key: "technical" | "coding" | "resume" | "behavioral" | "sysDesign"; weight: number }> = [
                { key: "technical", weight: 0.35 },
                ...(codingEnabled && !fixedCoding ? [{ key: "coding" as const, weight: 0.20 }] : []),
                { key: "resume", weight: 0.15 },
                { key: "behavioral", weight: 0.15 },
                { key: "sysDesign", weight: 0.15 },
            ];
            for (const ph of phases) {
                if (left <= 0) break;
                counts[ph.key] = 1;
                left--;
            }
            if (left > 0) {
                const totalWeight = phases.reduce((acc, ph) => acc + ph.weight, 0);
                const extra = left;
                for (const ph of phases) {
                    const add = Math.floor((extra * ph.weight) / totalWeight);
                    counts[ph.key] += add;
                    left -= add;
                }
                counts.technical += left; // rounding remainder
            }
            const resumeCount = counts.resume;
            const technicalCount = counts.technical;
            const codingCount = counts.coding;
            const behavioralCount = counts.behavioral;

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

                // Always a bank problem with executable tests. A planned (LLM)
                // problem is kept only when it matches a bank problem by title;
                // otherwise the bank supplies one of the planned difficulty.
                const askedTitles = (session.history || [])
                    .map(h => /^Coding challenge: (.+?)\. /.exec(String(h.question || ""))?.[1])
                    .filter((t): t is string => !!t);
                // The recruiter's coding difficulty wins over the adaptive
                // estimate and the blueprint's plan; "Mixed" leaves it adaptive.
                const roomDifficulty = roomConfig?.codingDifficulty;
                const fixedDifficulty = roomDifficulty === "Easy" || roomDifficulty === "Medium" || roomDifficulty === "Hard"
                    ? roomDifficulty
                    : null;
                const problem = await runCodingAssessmentAgent(fixedDifficulty ?? calculatedDifficulty, category, session.id || "", {
                    index: codingIndex,
                    excludeTitles: askedTitles,
                    planned: bpCoding ?? null,
                    requiredDifficulty: fixedDifficulty,
                });

                // Hidden tests are not attached: the server resolves them from
                // the bank by problemId at submission time.
                codingMetadata = {
                    problemId: problem.problemId,
                    title: problem.title,
                    description: problem.description,
                    difficulty: problem.difficulty,
                    category: problem.category,
                    visibleTestCases: problem.visibleTestCases || [],
                    hiddenTestCases: [],
                    hiddenTestCount: problem.hiddenTestCount ?? 0,
                    signature: problem.signature,
                    starterCode: problem.starterCode,
                };
            } else if (historyLength < behavioralEnd) {
                targetState = InterviewState.BEHAVIORAL;
            } else {
                targetState = InterviewState.SYSTEM_DESIGN;
            }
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
            codingMetadata,
            resumeData,
            jobDescription,
            evaluations,
            candidateMemory
        );

        // The question text and the editor's problem come from different
        // agents and could disagree (the interviewer asked one problem while
        // the editor showed another). For coding, the problem the editor
        // shows is the question.
        if (questionType === "coding" && codingMetadata?.title) {
            nextQ.question_text =
                `Coding challenge: ${codingMetadata.title}. ${String(codingMetadata.description || "").trim()} ` +
                `Solve it in the editor, run it against the example, then explain your approach and its time and space complexity.`;
        }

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
