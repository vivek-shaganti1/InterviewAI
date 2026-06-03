export function getEmotionalReaction(
    emotion: string,
    confidence: string
) {

    if (
        emotion === "sad" ||
        confidence === "Nervous"
    ) {

        return "You seem nervous. Take your time.";
    }

    if (
        emotion === "happy" &&
        confidence === "Strong"
    ) {

        return "Excellent confidence level.";
    }

    return "Let's continue.";
}