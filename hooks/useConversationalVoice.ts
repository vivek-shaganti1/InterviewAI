"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { interruptAI } from "@/lib/voiceEngine";

const HESITATION_MARKERS = ["uh", "um", "like", "you know", "sort of", "kind of"];

export function useConversationalVoice(onSilenceDetected?: (transcript: string) => void) {
    const [isListening, setIsListening] = useState(false);
    const [transcript, setTranscript] = useState("");
    const finalTranscriptRef = useRef<string>("");
    const onSilenceDetectedRef = useRef(onSilenceDetected);
    
    // Telemetry
    const [speechPace, setSpeechPace] = useState(0); // words per minute
    const [voiceConfidenceScore, setVoiceConfidenceScore] = useState(100);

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
            if (SpeechRecognition) {
                const recognition = new SpeechRecognition();
                recognition.continuous = true;
                recognition.interimResults = true;
                recognition.lang = "en-US";

                recognition.onstart = () => {
                    console.log("Speech recognition started");
                    setIsListening(true);
                    startTimeRef.current = Date.now();
                    wordCountRef.current = 0;
                    hesitationCountRef.current = 0;
                    setVoiceConfidenceScore(100);
                };

                recognition.onresult = (event: any) => {
                    console.log("Speech recognition result received", event);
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
                        setVoiceConfidenceScore(Math.max(0, 100 - (hesitationCountRef.current * 5)));
                    }

                    // Update live transcript state for UI
                    const fullText = (finalTranscriptRef.current + currentInterim).trim();
                    console.log("Updated live transcript text:", fullText);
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
                        console.warn("Speech recognition: no speech detected.");
                        return;
                    }
                    console.error("Speech recognition error event:", event.error);
                };

                recognition.onend = () => {
                    console.log("Speech recognition ended");
                    setIsListening(false);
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
        if (recognitionRef.current) {
            try { recognitionRef.current.start(); } catch (e) {}
        }
    }, []);

    return {
        isListening,
        transcript,
        startListening,
        stopListening,
        telemetry: {
            speechPace,
            voiceConfidenceScore
        }
    };
}
