export function generateFinalVerdict({
    score,
    confidence,
    cheatingRisk,
    memory,
}: any) {

    const strengths =
        memory.filter(
            (m: any) =>
                m.type === "strength"
        ).length;

    const weaknesses =
        memory.filter(
            (m: any) =>
                m.type === "weakness"
        ).length;

    if (
        score > 85 &&
        cheatingRisk === "Low" &&
        strengths > weaknesses
    ) {

        return {
            verdict: "Strong Hire",
            level: "FAANG Ready",
        };
    }

    if (score > 70) {

        return {
            verdict: "Hire",
            level: "Mid-Level Engineer",
        };
    }

    if (score > 50) {

        return {
            verdict: "Borderline",
            level: "Needs Mentorship",
        };
    }

    return {
        verdict: "Reject",
        level: "Needs Improvement",
    };
}