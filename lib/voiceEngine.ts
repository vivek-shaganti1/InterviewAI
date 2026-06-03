export const speakWithPacing = (
    text: string,
    voiceType: "male" | "female" = "female",
    pace: "slow" | "normal" | "fast" = "normal"
) => {
    // Ensure window exists (Next.js SSR safety)
    if (typeof window === "undefined" || !window.speechSynthesis) return;

    window.speechSynthesis.cancel(); // Interrupt any ongoing speech

    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = "en-US";

    // Dynamic pacing based on interview intensity
    if (pace === "slow") speech.rate = 0.85;
    else if (pace === "fast") speech.rate = 1.15;
    else speech.rate = 1.0;

    speech.pitch = voiceType === "female" ? 1.2 : 0.9;

    const voices = window.speechSynthesis.getVoices();
    const selectedVoice = voices.find((voice) =>
        voiceType === "female"
            ? voice.name.toLowerCase().includes("female") || voice.name.toLowerCase().includes("samantha")
            : voice.name.toLowerCase().includes("male") || voice.name.toLowerCase().includes("daniel")
    );

    if (selectedVoice) {
        speech.voice = selectedVoice;
    }

    window.speechSynthesis.speak(speech);
};

export const interruptAI = () => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
    }
};
