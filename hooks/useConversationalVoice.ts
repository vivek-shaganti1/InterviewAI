"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { interruptAI } from "@/lib/voiceEngine";

const HESITATION_MARKERS = ["uh", "um", "like", "you know", "sort of", "kind of"];

export function useConversationalVoice(onSilenceDetected?: (transcript: string) => void) {
    const [isListening, setIsListening] = useState(false);
    const [transcript, setTranscript] = useState("");
    // Whether this browser exposes the Web Speech API at all (Firefox and most
    // non-Chromium browsers do not).
    const [supported, setSupported] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const finalTranscriptRef = useRef<string>("");
    const onSilenceDetectedRef = useRef(onSilenceDetected);
    
    // Telemetry
    const [speechPace, setSpeechPace] = useState(0); // words per minute
    const [voiceConfidenceScore, setVoiceConfidenceScore] = useState(100);
    const [hesitationCount, setHesitationCount] = useState(0);
    const [speakingSeconds, setSpeakingSeconds] = useState(0);

    const recognitionRef = useRef<any>(null);
    const silenceTimerRef = useRef<any>(null);
    const startTimeRef = useRef<number>(0);
    const wordCountRef = useRef<number>(0);
    const hesitationCountRef = useRef<number>(0);

    useEffect(() => {
        onSilenceDetectedRef.current = onSilenceDetected;
    }, [onSilenceDetected]);

    const stopListening = useCallback(() => {
        if (recognitionRef.current) {
            recognitionRef.current.stop();
        }
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    }, []);

    useEffect(() => {
        if (typeof window !== "undefined") {
            const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
            if (!SpeechRecognition) {
                setSupported(false);
                setError("Voice input is not supported in this browser. Please type your answer instead.");
            }
            if (SpeechRecognition) {
                setSupported(true);
                const recognition = new SpeechRecognition();
                recognition.continuous = true;
                recognition.interimResults = true;
                recognition.lang = "en-US";

                recognition.onstart = () => {
                    setError(null);
                    setIsListening(true);
                    startTimeRef.current = Date.now();
                    wordCountRef.current = 0;
                    hesitationCountRef.current = 0;
                    setVoiceConfidenceScore(100);
                };

                recognition.onresult = (event: any) => {
                    // Instantly silence AI if the user starts talking
                    interruptAI();

                    let currentInterim = "";
                    let currentFinal = "";

                    for (let i = event.resultIndex; i < event.results.length; ++i) {
                        if (event.results[i].isFinal) {
                            currentFinal += event.results[i][0].transcript + " ";
                        } else {
                            currentInterim += event.results[i][0].transcript;
                        }
                    }

                    if (currentFinal) {
                        finalTranscriptRef.current += currentFinal;
                        
                        // Telemetry Analysis
                        const words = currentFinal.trim().split(/\s+/);
                        wordCountRef.current += words.length;

                        // Check hesitations
                        const lowerFinal = currentFinal.toLowerCase();
                        HESITATION_MARKERS.forEach(marker => {
                            const regex = new RegExp(`\\b${marker}\\b`, "g");
                            const match = lowerFinal.match(regex);
                            if (match) {
                                hesitationCountRef.current += match.length;
                            }
                        });

                        // Calculate pacing
                        const minutesElapsed = (Date.now() - startTimeRef.current) / 60000;
                        if (minutesElapsed > 0) {
                            setSpeechPace(Math.round(wordCountRef.current / minutesElapsed));
                        }

                        // Calculate confidence penalty
                        setHesitationCount(hesitationCountRef.current);
                        setVoiceConfidenceScore(Math.max(0, 100 - (hesitationCountRef.current * 5)));
                    }

                    // Update live transcript state for UI
                    const fullText = (finalTranscriptRef.current + currentInterim).trim();
                    setTranscript(fullText);

                    // Conversational Silence Detection (Auto-submit after 3 seconds of silence)
                    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
                    silenceTimerRef.current = setTimeout(() => {
                        const finalPayload = finalTranscriptRef.current;
                        if (finalPayload.trim() && onSilenceDetectedRef.current) {
                            stopListening();
                            onSilenceDetectedRef.current(finalPayload.trim());
                        }
                    }, 3000);
                };

                recognition.onerror = (event: any) => {
                    if (event.error === "no-speech") {
                        return;
                    }
                    console.error("Speech recognition error event:", event.error);
                    // Surface the failure instead of only logging it, so the
                    // candidate knows to type their answer.
                    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
                        setError("Microphone access was blocked. Please allow the microphone, or type your answer in the box below.");
                    } else if (event.error === "audio-capture") {
                        setError("No microphone was detected. Please connect one, or type your answer in the box below.");
                    } else if (event.error === "network") {
                        setError("Speech recognition lost its network connection. You can type your answer instead.");
                    } else {
                        setError("Voice input stopped unexpectedly. You can type your answer instead.");
                    }
                    setIsListening(false);
                };

                recognition.onend = () => {
                    setIsListening(false);
                    if (startTimeRef.current) {
                        const elapsed = Math.max(0, Math.round((Date.now() - startTimeRef.current) / 1000));
                        setSpeakingSeconds(prev => prev + elapsed);
                        startTimeRef.current = 0;
                    }
                };

                recognitionRef.current = recognition;
            }
        }

        return () => {
            if (recognitionRef.current) {
                recognitionRef.current.onresult = null;
                recognitionRef.current.onend = null;
                recognitionRef.current.onerror = null;
                recognitionRef.current.stop();
            }
            if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
        };
    }, [stopListening]);

    const startListening = useCallback(() => {
        setTranscript("");
        finalTranscriptRef.current = "";
        setSpeechPace(0);
        setVoiceConfidenceScore(100);
        if (!recognitionRef.current) {
            setSupported(false);
            setError("Voice input is not supported in this browser. Please type your answer instead.");
            return;
        }
        try {
            recognitionRef.current.start();
        } catch (e: any) {
            // InvalidStateError means it is already running - not a real failure.
            if (e?.name && e.name !== "InvalidStateError") {
                console.error("Failed to start speech recognition:", e);
                setError("We could not start the microphone. You can type your answer instead.");
            }
        }
    }, []);

    return {
        isListening,
        transcript,
        supported,
        error,
        startListening,
        stopListening,
        telemetry: {
            speechPace,
            voiceConfidenceScore,
            hesitationCount,
            speakingSeconds
        }
    };
}
