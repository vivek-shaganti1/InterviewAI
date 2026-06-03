export function getInterviewPressure({
    confidence,
    emotion,
    cheatingRisk,
}: any) {

    if (
        cheatingRisk === "High"
    ) {

        return {
            mood: "Suspicious",
            pressure: 10,
        };
    }

    if (
        confidence === "Nervous"
    ) {

        return {
            mood: "Supportive",
            pressure: 3,
        };
    }

    if (
        emotion === "happy"
    ) {

        return {
            mood: "Challenging",
            pressure: 8,
        };
    }

    return {
        mood: "Neutral",
        pressure: 5,
    };
}