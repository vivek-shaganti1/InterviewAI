export function analyzeTranscript(
    transcript: any[]
) {

    let totalWords = 0;

    let technicalMentions = 0;

    let leadershipMentions = 0;

    transcript.forEach((item) => {

        const text =
            item.answer.toLowerCase();

        totalWords +=
            text.split(" ").length;

        if (
            text.includes("architecture") ||
            text.includes("scalable") ||
            text.includes("optimization")
        ) {

            technicalMentions++;
        }

        if (
            text.includes("team") ||
            text.includes("lead") ||
            text.includes("managed")
        ) {

            leadershipMentions++;
        }
    });

    return {

        communication:
            totalWords /
            transcript.length,

        technicalDepth:
            technicalMentions,

        leadership:
            leadershipMentions,
    };
}