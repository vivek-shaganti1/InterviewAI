export function generateHiringDecision(
    overallScore: number,
    cheatingRisk: string
) {

    if (
        overallScore > 85 &&
        cheatingRisk === "Low"
    ) {

        return "Strong Hire";
    }

    if (
        overallScore > 70
    ) {

        return "Hire";
    }

    if (
        overallScore > 50
    ) {

        return "Borderline";
    }

    return "Reject";
}