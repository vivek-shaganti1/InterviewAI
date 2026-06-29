import { InterviewState, InterviewSession } from "./types";

export function determineNextState(session: InterviewSession): InterviewState {
    const { question_count, state } = session;

    switch (state) {
        case InterviewState.INTRODUCTION:
            return InterviewState.RESUME;
            
        case InterviewState.RESUME:
            if (question_count >= 2) return InterviewState.TECHNICAL;
            return InterviewState.RESUME;
            
        case InterviewState.TECHNICAL:
            if (question_count >= 5) return InterviewState.SYSTEM_DESIGN;
            return InterviewState.TECHNICAL;
            
        case InterviewState.SYSTEM_DESIGN:
            if (question_count >= 7) return InterviewState.CODING;
            return InterviewState.SYSTEM_DESIGN;
            
        case InterviewState.CODING:
            if (question_count >= 9) return InterviewState.BEHAVIORAL;
            return InterviewState.CODING;
            
        case InterviewState.BEHAVIORAL:
            if (question_count >= 10) return InterviewState.CLOSING;
            return InterviewState.BEHAVIORAL;
            
        case InterviewState.CLOSING:
            return InterviewState.CLOSING;
            
        default:
            return InterviewState.INTRODUCTION;
    }
}
