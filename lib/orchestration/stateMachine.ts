import { InterviewState, InterviewSession } from "./types";

export function determineNextState(session: InterviewSession): InterviewState {
    const { question_count, candidate_performance_score, state, telemetry } = session;

    // Telemetry intelligence
    const isHighlySuspicious = telemetry && telemetry.suspicion_score > 70;
    const isLosingFocus = telemetry && telemetry.focus_score < 40;

    // If highly suspicious during technical/deep_dive, immediately pivot to behavioral to test authenticity
    if (isHighlySuspicious && (state === InterviewState.TECHNICAL || state === InterviewState.DEEP_DIVE)) {
        return InterviewState.BEHAVIORAL;
    }

    switch (state) {
        case InterviewState.INTRODUCTION:
            return InterviewState.WARMUP;
            
        case InterviewState.WARMUP:
            if (question_count >= 2) return InterviewState.TECHNICAL;
            return InterviewState.WARMUP;
            
        case InterviewState.TECHNICAL:
            if (question_count >= 5) {
                // If candidate is crushing it and focused, go to deep dive
                if (candidate_performance_score > 80 && !isLosingFocus) return InterviewState.DEEP_DIVE;
                return InterviewState.BEHAVIORAL;
            }
            return InterviewState.TECHNICAL;
            
        case InterviewState.DEEP_DIVE:
            if (question_count >= 7) {
                if (candidate_performance_score > 90) return InterviewState.STRESS_TEST;
                return InterviewState.BEHAVIORAL;
            }
            return InterviewState.DEEP_DIVE;
            
        case InterviewState.STRESS_TEST:
            // Stress tests end quickly if focus is lost (candidate is cracking)
            if (question_count >= 9 || isLosingFocus) return InterviewState.BEHAVIORAL;
            return InterviewState.STRESS_TEST;
            
        case InterviewState.BEHAVIORAL:
            if (question_count >= 10 || (question_count >= 8 && candidate_performance_score < 50)) {
                return InterviewState.CLOSING;
            }
            return InterviewState.BEHAVIORAL;
            
        case InterviewState.CLOSING:
            return InterviewState.CLOSING;
            
        default:
            return InterviewState.INTRODUCTION;
    }
}
