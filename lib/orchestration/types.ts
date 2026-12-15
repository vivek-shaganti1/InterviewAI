import { z } from "zod";
import type { CandidateMemoryState } from "@/lib/memory/types";

export enum InterviewState {
    INTRODUCTION = "INTRODUCTION",
    RESUME = "RESUME",
    TECHNICAL = "TECHNICAL",
    SYSTEM_DESIGN = "SYSTEM_DESIGN",
    CODING = "CODING",
    BEHAVIORAL = "BEHAVIORAL",
    CLOSING = "CLOSING" // Map wrap-up to CLOSING to maintain frontend compatibility
}

export const NextQuestionSchema = z.object({
    current_state: z.nativeEnum(InterviewState),
    question_text: z.string(),
    expected_answer_keywords: z.array(z.string()).default([]),
    complexity: z.number().min(1).max(10).default(5),
    is_follow_up: z.boolean().default(false),
    question_type: z.enum(["text", "coding"]).default("text"),
    coding_metadata: z.object({
        title: z.string(),
        description: z.string(),
        difficulty: z.string(),
        category: z.string(),
        visibleTestCases: z.array(z.object({
            input: z.string(),
            output: z.string()
        })).default([]),
        hiddenTestCases: z.array(z.object({
            input: z.string(),
            output: z.string()
        })).default([])
    }).optional()
});

export type NextQuestion = z.infer<typeof NextQuestionSchema>;

export interface InterviewSession {
    id?: string;
    state: InterviewState;
    question_count: number;
    time_elapsed_seconds: number;
    candidate_performance_score: number; // 0-100 aggregated
    candidate_memory?: CandidateMemoryState; // Evolving persistent memory
    telemetry?: {
        focus_score: number; // 0-100
        suspicion_score: number; // 0-100 (cheating probability)
    };
    history: Array<{
        question: string;
        answer: string;
        score: number | null; // 0-10, null when it could not be scored
    }>;
}
