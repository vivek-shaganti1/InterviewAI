export function buildTimeline(
    transcript: any[]
) {

    return transcript.map(
        (item, index) => ({

            step:
                index + 1,

            question:
                item.question,

            answerLength:
                item.answer.split(" ").length,

            timestamp:
                item.timestamp,
        })
    );
}
