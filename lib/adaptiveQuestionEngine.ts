export function getAdaptivePrompt({

    memory,

    confidence,

    cheatingRisk,

    interviewerMode,

}: any) {

    let prompt = "";

    const weakTopics =
        memory.filter(
            (m: any) =>
                m.type === "weakness"
        );

    const strongTopics =
        memory.filter(
            (m: any) =>
                m.type === "strength"
        );

    if (
        strongTopics.length > weakTopics.length
    ) {

        prompt += `
Ask harder system design and scaling questions.
`;
    }

    if (
        weakTopics.length > 2
    ) {

        prompt += `
Ask conceptual follow-up questions.
`;
    }

    if (
        confidence === "Nervous"
    ) {

        prompt += `
Use supportive interview tone.
`;
    }

    if (
        cheatingRisk === "High"
    ) {

        prompt += `
Ask direct implementation-only questions.
`;
    }

    if (
        interviewerMode === "faang"
    ) {

        prompt += `
Focus on optimization, architecture, scalability.
`;
    }

    return prompt;
}