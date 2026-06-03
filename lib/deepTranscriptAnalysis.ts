export function analyzeDeepTranscript(
    transcript: any[]
) {

    let technicalDepth = 0;

    let communication = 0;

    transcript.forEach((item) => {

        const words =
            item.answer.split(" ").length;

        communication += words;

        if (
            item.answer.includes(
                "architecture"
            ) ||
            item.answer.includes(
                "optimization"
            )
        ) {

            technicalDepth += 10;
        }
    });

    return {

        technicalDepth,

        communication:
            Math.round(
                communication /
                transcript.length
            ),
    };
}