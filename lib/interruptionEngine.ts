export function shouldInterrupt(
    wordCount: number,
    fillerCount: number,
    silenceDuration: number
) {

    if (wordCount > 180) {

        return
        "Please summarize your answer.";
    }

    if (fillerCount > 10) {

        return
        "Try reducing filler words.";
    }

    if (silenceDuration > 6) {

        return
        "Are you still there?";
    }

    return null;
}