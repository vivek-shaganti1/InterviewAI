export const speakText = (
    text: string,
    voiceType: "male" | "female" = "female"
) => {

    window.speechSynthesis.cancel();

    const speech =
        new SpeechSynthesisUtterance(text);

    speech.lang = "en-US";

    speech.rate = 1;

    speech.pitch =
        voiceType === "female"
            ? 1.2
            : 0.9;

    const voices =
        window.speechSynthesis.getVoices();

    const selectedVoice =
        voices.find((voice) =>
            voiceType === "female"
                ? voice.name.toLowerCase().includes("female")
                : voice.name.toLowerCase().includes("male")
        );

    if (selectedVoice) {
        speech.voice = selectedVoice;
    }

    window.speechSynthesis.speak(speech);
};