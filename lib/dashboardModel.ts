export function buildDashboard({
    score,
    cheatingRisk,
    transcript,
    confidence,
}: any) {

    return {

        score,

        cheatingRisk,

        totalQuestions:
            transcript.length,

        confidence,

        timestamp:
            Date.now(),
    };
}