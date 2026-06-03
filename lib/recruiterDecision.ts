export function generateRecruiterDecision({

    score,

    technicalDepth,

    communication,

    stressLevel,

    cheatingRisk,

}: any) {

    if (
        cheatingRisk === "High"
    ) {

        return {
            decision: "Reject",
            reason:
                "Suspicious interview behavior detected.",
        };
    }

    if (
        score > 85 &&
        technicalDepth > 5
    ) {

        return {
            decision: "Strong Hire",
            reason:
                "Excellent technical and communication skills.",
        };
    }

    if (
        communication < 40
    ) {

        return {
            decision: "Borderline",
            reason:
                "Technical knowledge exists but communication needs improvement.",
        };
    }

    return {
        decision: "Hire",
        reason:
            "Good overall interview performance.",
    };
}