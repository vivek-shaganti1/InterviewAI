import { z } from "zod";
import type { CandidateMemoryState } from "@/lib/memory/types";

export enum InterviewState {
    INTRODUCTION = "INTRODUCTION",
    WARMUP = "WARMUP",
    TECHNICAL = "TECHNICAL",
    BEHAVIORAL = "BEHAVIORAL",
    DEEP_DIVE = "DEEP_DIVE",
    STRESS_TEST = "STRESS_TEST",
    CLOSING = "CLOSING"
}

export const NextQuestionSchema = z.object({
    current_state: z.nativeEnum(InterviewState),
    question_text: z.string(),
    expected_answer_keywords: z.array(z.string()).default([]),
    complexity: z.number().min(1).max(10).default(5),
    is_follow_up: z.boolean().default(false),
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
        score: number; // 0-10
    }>;
}
