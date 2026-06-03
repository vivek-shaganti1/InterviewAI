export function getPressureLevel(
    confidence: string,
    cheatingRisk: string,
    fillerCount: number
) {

    if (
        cheatingRisk === "High"
    ) {

        return "aggressive";
    }

    if (
        confidence === "Nervous"
    ) {

        return "supportive";
    }

    if (
        fillerCount > 8
    ) {

        return "challenging";
    }

    return "normal";
}