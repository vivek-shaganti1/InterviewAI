export function buildMemoryGraph(
    transcript: any[]
) {

    const weakTopics: string[] = [];

    const strongTopics: string[] = [];

    transcript.forEach((item) => {

        const text =
            item.answer.toLowerCase();

        if (
            text.includes("don't know") ||
            text.includes("not sure")
        ) {

            weakTopics.push(
                item.question
            );
        }

        if (
            text.includes("implemented") ||
            text.includes("optimized") ||
            text.includes("scaled")
        ) {

            strongTopics.push(
                item.question
            );
        }
    });

    return {
        weakTopics,
        strongTopics,
    };
}