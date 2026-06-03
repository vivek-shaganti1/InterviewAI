export const analyzeSpeech = (
    transcript: string,
    duration: number,
    volumeLevel: number
) => {

    const fillerWords = [
        "um",
        "uh",
        "like",
        "you know",
        "basically",
        "actually",
        "literally",
    ];

    const words =
        transcript
            .trim()
            .split(/\s+/)
            .filter(Boolean);

    const wordCount = words.length;

    const fillerCount =
        words.filter((word) =>
            fillerWords.includes(
                word.toLowerCase()
            )
        ).length;

    const wordsPerMinute =
        duration > 0
            ? Math.round(
                (wordCount / duration) * 60
            )
            : 0;

    let speechPace = "Normal";

    if (wordsPerMinute < 90) {
        speechPace = "Slow";
    } else if (wordsPerMinute > 150) {
        speechPace = "Fast";
    }

    let confidenceLevel = "Average";

    if (
        fillerCount <= 2 &&
        volumeLevel > 60 &&
        wordsPerMinute >= 100
    ) {
        confidenceLevel = "Strong";
    }

    if (
        fillerCount > 5 ||
        volumeLevel < 30
    ) {
        confidenceLevel = "Nervous";
    }

    let energyLevel = "Moderate";

    if (volumeLevel > 70) {
        energyLevel = "High";
    } else if (volumeLevel < 35) {
        energyLevel = "Low";
    }

    return {
        wordCount,
        fillerCount,
        wordsPerMinute,
        speechPace,
        confidenceLevel,
        energyLevel,
    };
};