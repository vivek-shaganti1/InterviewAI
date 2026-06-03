export function analyzeTranscript(
    transcript: any[]
) {

    let totalWords = 0;

    transcript.forEach((item) => {

        totalWords +=
            item.answer.split(" ").length;
    });

    const avgWords =
        transcript.length
            ? Math.round(
                totalWords /
                transcript.length
            )
            : 0;

    return {

        totalQuestions:
            transcript.length,

        averageAnswerLength:
            avgWords,

        communication:
            avgWords > 80
                ? "Strong"
                : "Average",
    };
}