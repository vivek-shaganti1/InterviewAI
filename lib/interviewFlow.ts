export function getNextInterviewAction({

    score,

    stress,

    cheatingRisk,

    currentQuestion,

    totalQuestions,

}: any) {

    if (
        cheatingRisk === "High"
    ) {

        return "challenge";
    }

    if (
        stress === "High"
    ) {

        return "support";
    }

    if (
        score > 85
    ) {

        return "increase_difficulty";
    }

    if (
        currentQuestion >= totalQuestions - 1
    ) {

        return "finish";
    }

    return "continue";
}