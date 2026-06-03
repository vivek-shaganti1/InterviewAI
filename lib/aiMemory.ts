export type MemoryNode = {

    type:
    | "weakness"
    | "strength"
    | "emotion"
    | "technology"
    | "project";

    value: string;

    weight: number;
};

export function buildAIMemory(
    transcript: any[]
) {

    const memory: MemoryNode[] = [];

    transcript.forEach((item) => {

        const answer =
            item.answer.toLowerCase();

        if (
            answer.includes("react")
        ) {

            memory.push({
                type: "technology",
                value: "React",
                weight: 8,
            });
        }

        if (
            answer.includes("optimized")
        ) {

            memory.push({
                type: "strength",
                value: "Optimization Knowledge",
                weight: 7,
            });
        }

        if (
            answer.includes("don't know")
        ) {

            memory.push({
                type: "weakness",
                value: item.question,
                weight: 9,
            });
        }

        if (
            answer.includes("project")
        ) {

            memory.push({
                type: "project",
                value: item.answer,
                weight: 6,
            });
        }
    });

    return memory;
}