"use client";

import * as faceapi from "face-api.js";
import React, { useEffect, useRef, useState } from "react";

const WebcamAnalyzer = React.memo(function WebcamAnalyzer({
    onAnalysisUpdate,
    onError
}: {
    onAnalysisUpdate?: (data: any) => void;
    onError?: (message: string | null) => void;
}) {
    const intervalRef = useRef<any>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const isMountedRef = useRef(true);
    const isDetectingRef = useRef(false);
    const onAnalysisUpdateRef = useRef(onAnalysisUpdate);

    const [cameraError, setCameraError] = useState<string | null>(null);
    const onErrorRef = useRef(onError);

    const [emotion, setEmotion] = useState("Detecting...");
    const [confidence, setConfidence] = useState(0);
    const [eyeContact, setEyeContact] = useState("Analyzing...");
    const [attentionScore, setAttentionScore] = useState(0);
    const [headPosition, setHeadPosition] = useState("Stable");
    const [presence, setPresence] = useState("Average");
    const [eyeDirection,
        setEyeDirection] =
        useState("Center");

    const [focusScore,
        setFocusScore] =
        useState<number | null>(null);

    const [attentionWarnings,
        setAttentionWarnings] =
        useState(0);

    const [readingSuspicion,
        setReadingSuspicion] =
        useState(false);
    const [blinkRate,
        setBlinkRate] =
        useState(0);

    const [fatigueLevel,
        setFatigueLevel] =
        useState("Normal");
    const [microFocusLoss,
        setMicroFocusLoss] =
        useState(0);

    useEffect(() => {
        onAnalysisUpdateRef.current = onAnalysisUpdate;
    }, [onAnalysisUpdate]);

    useEffect(() => {
        onErrorRef.current = onError;
    }, [onError]);

    const reportError = (message: string | null) => {
        setCameraError(message);
        onErrorRef.current?.(message);
    };

    useEffect(() => {
        isMountedRef.current = true;

        const init = async () => {

            try {
                await loadModels();
                if (isMountedRef.current) {
                    await startVideo();
                }
            } catch (error) {
                if (isMountedRef.current) {
                    console.error("Webcam initialization error:", error);
                    reportError("Proctoring models could not be loaded, so camera analysis is unavailable for this session.");
                }
            }
        };

        init();

        return () => {
            isMountedRef.current = false;
            if (intervalRef.current) {
                clearInterval(intervalRef.current);
                intervalRef.current = null;
            }
            if (streamRef.current) {
                streamRef.current.getTracks().forEach((track) => {
                    track.stop();
                });
                streamRef.current = null;
            }
            if (videoRef.current) {
                videoRef.current.srcObject = null;
            }
        };

    }, []);


    const startVideo = async () => {

        try {

            const stream =
                await navigator.mediaDevices.getUserMedia({
                    video: true,
                    audio: false,
                });

            streamRef.current = stream;

            if (videoRef.current) {

                videoRef.current.srcObject = stream;

                videoRef.current.onloadedmetadata = () => {
                    if (!isMountedRef.current) return;

                    // Unawaited play() rejects with AbortError on fast unmounts.
                    void videoRef.current?.play().catch(() => { /* interrupted by unmount */ });

                    reportError(null);
                    detectFace();
                };
            }

        } catch (error: any) {

            console.error("Webcam Error:", error);
            const name = error?.name || "";
            if (name === "NotAllowedError" || name === "SecurityError") {
                reportError("Camera access was blocked. Proctoring and attention tracking are disabled — please allow camera access and reload.");
            } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
                reportError("No camera was found on this device. Proctoring and attention tracking are disabled for this session.");
            } else {
                reportError("The camera could not be started. Proctoring and attention tracking are disabled for this session.");
            }
        }
    };

    const loadModels = async () => {

        const MODEL_URL = "/models";
        await faceapi.nets.faceLandmark68Net.loadFromUri(
            MODEL_URL
        );
        await faceapi.nets.tinyFaceDetector.loadFromUri(
            MODEL_URL
        );

        await faceapi.nets.faceExpressionNet.loadFromUri(
            MODEL_URL
        );


    };

    const detectFace = () => {

        // CLEAR OLD INTERVAL
        if (intervalRef.current) {

            clearInterval(
                intervalRef.current
            );
        }

        // START NEW INTERVAL
        intervalRef.current = setInterval(async () => {

            if (
                !isMountedRef.current ||
                isDetectingRef.current ||
                !videoRef.current ||
                videoRef.current.readyState !== 4
            ) {
                return;
            }

            isDetectingRef.current = true;

            try {
                const detection =
                    await faceapi
                        .detectSingleFace(
                            videoRef.current,
                            new faceapi.TinyFaceDetectorOptions({
                                inputSize: 512,
                                scoreThreshold: 0.3,
                            })
                        )
                        .withFaceLandmarks()
                        .withFaceExpressions();

                if (!isMountedRef.current) return;

                if (!detection) {

                    setEmotion("No Face Detected");

                    setConfidence(0);

                    setEyeDirection("No Face");

                    setFocusScore(0);

                    setHeadPosition("No Face");

                    setAttentionScore(0);

                    return;
                }

            const expressions =
                detection.expressions;

            const dominantEmotion =
                Object.entries(expressions).reduce(
                    (max, emotion) =>
                        emotion[1] > max[1]
                            ? emotion
                            : max
                )[0];

            setEmotion(dominantEmotion);

            const confidenceScore =
                Math.round(
                    detection.detection.score * 100
                );

            setConfidence(confidenceScore);


            const landmarks =
                detection.landmarks;

            const leftEye =
                landmarks.getLeftEye();

            const rightEye =
                landmarks.getRightEye();
            /*

BLINK DETECTION

*/

            const eyeHeight =

                Math.abs(

                    leftEye[1].y - leftEye[5].y

                );

            if (eyeHeight < 4) {

                setBlinkRate(prev => {

                    const next = prev + 1;

                    if (next > 25) {

                        setFatigueLevel("Fatigued");

                    } else if (next > 15) {

                        setFatigueLevel("Tired");

                    } else {

                        setFatigueLevel("Focused");

                    }

                    return next;

                });

            }
            const nose =
                landmarks.getNose();

            const leftEyeX =
                leftEye.reduce((sum, p) => sum + p.x, 0) /
                leftEye.length;

            const rightEyeX =
                rightEye.reduce((sum, p) => sum + p.x, 0) /
                rightEye.length;

            const noseX =
                nose.reduce((sum, p) => sum + p.x, 0) /
                nose.length;

            const jaw =
                landmarks.getJawOutline();

            const jawLeft = jaw[0].x;
            const jawRight = jaw[16].x;

            const faceCenter =
                (jawLeft + jawRight) / 2;

            const headOffset =
                Math.abs(noseX - faceCenter);

            const eyeCenter =
                (leftEyeX + rightEyeX) / 2;
            const faceCenterX =

                (jawLeft + jawRight) / 2;
            const gazeRatio =

                noseX - faceCenterX;
            const eyeDifference =
                Math.abs(noseX - eyeCenter);
            if (
                Math.abs(gazeRatio) > 10
            ) {

                setMicroFocusLoss(
                    prev => prev + 1
                );
            }
            /*

REALISTIC GAZE ESTIMATION

*/

            const currentFocusScore = Math.abs(gazeRatio) > 18 ? 45 : 95;

            if (gazeRatio < -18) {

                setEyeDirection("Looking Left");

                setFocusScore(currentFocusScore);

            } else if (gazeRatio > 18) {

                setEyeDirection("Looking Right");

                setFocusScore(currentFocusScore);

            } else {

                setEyeDirection("Centered");

                setFocusScore(currentFocusScore);

            }
            let currentAttentionScore = 0;
            if (eyeHeight < 5) {
                setEyeContact("Eyes Closed");
                currentAttentionScore = 0;
            } else if (eyeDifference < 15) {
                setEyeContact("Excellent");
                currentAttentionScore = 95;
            } else if (eyeDifference < 30) {
                setEyeContact("Good");
                currentAttentionScore = 80;
            } else if (eyeDifference < 50) {
                setEyeContact("Distracted");
                currentAttentionScore = 55;
            } else {
                setEyeContact("Looking Away");
                currentAttentionScore = 30;
            }
            setAttentionScore(currentAttentionScore);
            const suspiciousEyes = Math.abs(gazeRatio) > 18;
            const suspiciousHead = headOffset > 50;

            setAttentionWarnings(prev => {
                const next = suspiciousEyes || suspiciousHead ? prev + 1 : Math.max(0, prev - 2);

                if (next > 5) {
                    setReadingSuspicion(true);
                } else if (next === 0) {
                    setReadingSuspicion(false);
                }

                return next;
            });

            if (blinkRate > 25) {

                setFatigueLevel("Fatigued");

            } else if (blinkRate > 15) {

                setFatigueLevel("Tired");

            } else {

                setFatigueLevel("Focused");
            }


            if (headOffset < 20) {

                setHeadPosition("Centered");

            } else if (headOffset < 40) {

                setHeadPosition("Slight Tilt");

            } else {

                setHeadPosition("Looking Sideways");
            }

            const currentEyeContact =
                eyeDifference < 15
                    ? "Excellent"
                    : eyeDifference < 30
                        ? "Good"
                        : eyeDifference < 50
                            ? "Distracted"
                            : "Looking Away";

            const currentHeadPosition =
                headOffset < 20
                    ? "Centered"
                    : headOffset < 40
                        ? "Slight Tilt"
                        : "Looking Sideways";

            if (
                confidenceScore > 85 &&
                dominantEmotion !== "sad" &&
                currentEyeContact === "Excellent" &&
                currentHeadPosition === "Centered"
            ) {

                setPresence("Engaged");

            } else if (confidenceScore > 65) {

                setPresence("Good");

            } else {

                setPresence("Needs Improvement");
            }

            if (onAnalysisUpdateRef.current) {
                onAnalysisUpdateRef.current({
                    emotion: dominantEmotion,
                    confidence: confidenceScore,
                    eyeContact: currentEyeContact,
                    attentionScore: currentAttentionScore,
                    headPosition: currentHeadPosition,
                    presence: confidenceScore > 65 ? (confidenceScore > 85 && dominantEmotion !== "sad" && currentEyeContact === "Excellent" && currentHeadPosition === "Centered" ? "Engaged" : "Good") : "Needs Improvement",
                    eyeDirection: gazeRatio < -18 ? "Looking Left" : (gazeRatio > 18 ? "Looking Right" : "Centered"),
                    focusScore: currentFocusScore,
                    readingSuspicion: suspiciousEyes || suspiciousHead,
                    fatigueLevel: blinkRate > 25 ? "Fatigued" : (blinkRate > 15 ? "Tired" : "Focused")
                });
            }
            } catch (error) {
                if (isMountedRef.current) {
                    console.log("Webcam detection error:", error);
                }
            } finally {
                isDetectingRef.current = false;
            }

        }, 1000);
    };



    return (

        <div className="mb-8 rounded-[32px] glass-panel bg-brand-bg/40 border border-brand-fg/5 dark:border-white/5 p-6 md:p-8 shadow-sm">
            {/* Webcam */}
            {cameraError && (
                <div className="mb-6 rounded-2xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-xs font-medium text-red-300">
                    {cameraError}
                </div>
            )}

            <div className="overflow-hidden rounded-3xl border border-brand-fg/10 dark:border-white/10 shadow-[0_0_40px_rgba(0,255,135,0.1)]">
                <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className="h-[420px] w-full object-cover relative z-10"
                />
            </div>

            <div className="mt-8 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                {[
                    { label: "Emotion", value: emotion, capitalize: true },
                    { label: "Confidence", value: `${confidence}%` },
                    { label: "Eye Contact", value: eyeContact },
                    { label: "Attention Score", value: `${attentionScore}%` },
                    { label: "Head Position", value: headPosition },
                    { label: "Interview Presence", value: presence },
                    { label: "Eye Direction", value: eyeDirection },
                    { label: "Focus Score", value: focusScore === null ? "--" : `${focusScore}%` },
                    { label: "Focus Drift", value: microFocusLoss },
                    { label: "Reading Suspicion", value: readingSuspicion ? "Possible Cheating" : "Natural", color: readingSuspicion ? "text-red-500" : "" },
                    { label: "Blink Rate", value: blinkRate },
                    { label: "Fatigue Level", value: fatigueLevel, color: fatigueLevel === "Fatigued" ? "text-red-500" : "" }
                ].map((stat, i) => (
                    <div key={i} className="rounded-3xl glass-panel bg-brand-bg/40 border border-accent-green/10 p-5 shadow-[0_0_10px_rgba(0,255,135,0.03)] transition-all duration-300 hover:shadow-[0_0_20px_rgba(0,255,135,0.15)] hover:-translate-y-1">
                        <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-brand-fg/70 drop-shadow-[0_0_5px_rgba(0,255,135,0.3)]">{stat.label}</p>
                        <h3 className={`mt-2 text-lg sm:text-xl font-bold tracking-tight text-brand-fg ${stat.capitalize ? "capitalize" : ""} ${stat.color || ""}`}>
                            {stat.value}
                        </h3>
                    </div>
                ))}
            </div>

        </div>
    );
});

export default WebcamAnalyzer;
