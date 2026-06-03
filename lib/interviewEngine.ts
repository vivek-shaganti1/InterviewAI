import { detectCheating }
    from "./cheatingDetection";

import { shouldInterrupt }
    from "./interruptionEngine";

import { getEmotionalReaction }
    from "./emotionalReactions";

export function processInterviewState({
    fillerCount,
    speechPace,
    confidenceLevel,
    eyeContactScore,
    tabSwitchCount,
    silenceDuration,
    emotion,
}: any) {

    const cheatingRisk =
        detectCheating({
            tabSwitches: tabSwitchCount,
            eyeContact: eyeContactScore,
            fillerCount,
            silenceCount: silenceDuration,
        });

    const interruption =
        shouldInterrupt(
            fillerCount * 20,
            fillerCount,
            silenceDuration
        );

    const emotionalReaction =
        getEmotionalReaction(
            emotion,
            confidenceLevel
        );

    return {
        cheatingRisk,
        interruption,
        emotionalReaction,
    };
}