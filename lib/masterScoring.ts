export function calculateInterviewScore({

    confidence,

    fillerCount,

    cheatingRisk,

    eyeContact,

    answerLength,

}: any) {

    let score = 100;

    if (
        confidence === "Nervous"
    ) {

        score -= 15;
    }

    score -= fillerCount * 2;

    if (
        cheatingRisk === "Medium"
    ) {

        score -= 20;
    }

    if (
        cheatingRisk === "High"
    ) {

        score -= 40;
    }

    if (eyeContact < 60) {

        score -= 10;
    }

    if (answerLength < 30) {

        score -= 15;
    }

    return Math.max(score, 0);
}