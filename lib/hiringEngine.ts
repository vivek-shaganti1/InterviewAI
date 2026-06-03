export function generateHiringResult({
    score,
    cheatingRisk,
    confidence,
}: any) {

    if (
        score > 85 &&
        cheatingRisk === "Low" &&
        confidence === "Strong"
    ) {

        return {
            result: "Strong Hire",
            companyLevel:
                "FAANG Ready",
        };
    }

    if (score > 70) {

        return {
            result: "Hire",
            companyLevel:
                "Mid-Level Company",
        };
    }

    return {
        result: "Reject",
        companyLevel:
            "Needs Improvement",
    };
}