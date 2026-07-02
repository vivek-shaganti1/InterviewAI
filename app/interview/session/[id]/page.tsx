"use client";
import { useState, useEffect, useCallback, use } from "react";
import { useRouter } from "next/navigation";
import { syncSessionStateAction } from "@/app/interview/actions/sync";
import { getSessionDetails } from "@/app/enterprise/actions/telemetry";
import AnswerBox from "@/components/ui/AnswerBox";
import FeedbackCard from "@/components/ui/FeedbackCard";
import QuestionCard from "@/components/ui/QuestionCard";
import VoiceButton from "@/components/ui/VoiceButton";
import WebcamAnalyzer from "@/components/ui/WebcamAnalyzer";
import RecruiterReportComponent from "@/components/ui/RecruiterReport";
import BackgroundEffects from "@/components/ui/BackgroundEffects";
import Navbar from "@/components/ui/Navbar";
import CodeEditorPanel, { ExecutionResult } from "@/components/ui/CodeEditorPanel";
import { RuntimeErrorBoundary } from "@/components/system/RuntimeErrorBoundary";
import ResumeUploader from "@/components/ui/ResumeUploader";
import type { CandidateIntelligence } from "@/lib/resume/types";
import { type InterviewSession, InterviewState } from "@/lib/orchestration/types";
import type { InterviewBlueprint } from "@/lib/agents/plannerAgent";
import type { RecruiterReport } from "@/lib/reporting/types";
import { motion } from "framer-motion";
import { analyzeSpeech } from "@/lib/audioAnalysis";
import { speakWithPacing } from "@/lib/voiceEngine";
import { useConversationalVoice } from "@/hooks/useConversationalVoice";
import StatCard from "@/components/ui/StatCard";
import { useAssessmentIntegrity } from "@/hooks/useAssessmentIntegrity";
import { Panel, Group as PanelGroup, Separator as PanelResizeHandle } from "react-resizable-panels";
import { Maximize, Minimize, Code2, Briefcase } from "lucide-react";
import {
    interviewerStyles,
}
    from "@/lib/interviewerPersonality";
import {
    processInterviewState
} from "@/lib/interviewEngine";
import {
    buildMemoryGraph
} from "@/lib/memoryGraph";
import {
    getPressureLevel
} from "@/lib/pressureEngine";
export default function InterviewPage({ params }: { params: Promise<{ id: string }> }) {
    const { id: sessionId } = use(params);
    const router = useRouter();

    const [candidateId, setCandidateId] = useState<string | null>(null);
    const [organizationId, setOrganizationId] = useState<string | null>(null);
    const [modelVersion, setModelVersion] = useState("stable");
    const [roomConfig, setRoomConfig] = useState<any>(null);

    // Track integrity events and calculate score
    useAssessmentIntegrity({ sessionId, userId: candidateId });

    useEffect(() => {
        if (!sessionId) return;
        const loadSessionInfo = async () => {
            try {
                const res = await fetch("/api/orchestration/load-session", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ sessionId })
                });
                const data = await res.json();
                if (data.success) {
                    setCandidateId(data.session.candidateId || null);
                    setCandidateName(data.candidateName);
                    setRoomConfig(data.roomConfig);
                    setRole(data.role);
                    setJobDescription(data.jobDescription);
                    setResumeText(data.resumeText);
                    
                    if (data.savedState) {
                        const saved = data.savedState;
                        setSession(data.session);
                        setQuestions(saved.questions || data.questions || []);
                        setBlueprint(data.blueprint);
                        
                        if (saved.evaluations) {
                            setAllEvaluations(saved.evaluations);
                            setAllScores(saved.evaluations.map((e: any) => e.technical_score || 0));
                        } else if (data.evaluations) {
                            setAllEvaluations(data.evaluations);
                            setAllScores(data.evaluations.map((e: any) => e.technical_score || 0));
                        }
                        
                        if (saved.transcript) {
                            setTranscript(saved.transcript);
                        } else if (data.session.history) {
                            setTranscript(data.session.history.map((h: any) => [
                                { role: "ai", text: h.question },
                                { role: "candidate", text: h.answer }
                            ]).flat());
                        }

                        setCurrentQuestion(saved.currentQuestionIndex !== undefined ? saved.currentQuestionIndex : data.session.history.length);
                        
                        if (saved.timerStart) {
                            setTimerStart(saved.timerStart);
                        } else {
                            setTimerStart(Date.now());
                        }
                        
                        const duration = data.roomConfig?.interviewDuration || 45;
                        if (saved.timeLeft) setTimeLeft(saved.timeLeft);
                        else setTimeLeft(duration * 60);
                        
                    } else if (data.session.history && data.session.history.length > 0) {
                        setSession(data.session);
                        setQuestions(data.questions);
                        setBlueprint(data.blueprint);
                        
                        if (data.evaluations) {
                            setAllEvaluations(data.evaluations);
                            setAllScores(data.evaluations.map((e: any) => e.technical_score || 0));
                        }
                        
                        setCurrentQuestion(data.session.history.length);
                        
                        // Restore timer state
                        if (saved.timerStart) {
                            setTimerStart(saved.timerStart);
                        }
                        if (saved.timeLeft !== undefined) {
                            setTimeLeft(saved.timeLeft);
                        } else {
                            const duration = data.roomConfig?.interviewDuration || 45;
                            setTimeLeft(duration * 60);
                        }
                    } else {
                        const duration = data.roomConfig?.interviewDuration || 45;
                        setTimeLeft(duration * 60);
                    }
                }
            } catch (err) {
                console.error("Failed to load and resume session details on mount:", err);
            }
        };
        loadSessionInfo();
    }, [sessionId]);

    const [candidateName, setCandidateName] = useState("Candidate");
    const [role, setRole] = useState("");
    const [questions, setQuestions] = useState<string[]>([]);
    const [jobDescription, setJobDescription] = useState("");
    const [resumeText, setResumeText] = useState("");
    const [candidateIntelligence, setCandidateIntelligence] = useState<CandidateIntelligence | null>(null);
    const [isCodingMode, setIsCodingMode] = useState(false);
    const [blueprint, setBlueprint] = useState<InterviewBlueprint | null>(null);
    const [session, setSession] = useState<InterviewSession>({
        id: sessionId,
        state: InterviewState.INTRODUCTION,
        question_count: 0,
        time_elapsed_seconds: 0,
        candidate_performance_score: 50,
        history: []
    });
    const [recruiterReport, setRecruiterReport] = useState<RecruiterReport | null>(null);
    const [answer, setAnswer] = useState("");
    const [score, setScore] = useState("");
    const [conversationHistory, setConversationHistory] =
        useState<any[]>([]);
    const [evaluating, setEvaluating] = useState(false);
    const [currentQuestion, setCurrentQuestion] = useState(0);
    const [pendingNextQuestion, setPendingNextQuestion] = useState<string | null>(null);
    const [pendingNextState, setPendingNextState] = useState<any>(null);
    const [hasEvaluatedCurrent, setHasEvaluatedCurrent] = useState(false);
    const [loading, setLoading] = useState(false);
    const [feedback, setFeedback] = useState("");
    const [timeLeft, setTimeLeft] = useState(120);
    const [timerStart, setTimerStart] = useState<number | null>(null);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [fillerCount, setFillerCount] = useState(0);
    const [difficulty, setDifficulty] =
        useState("medium");
    const [voiceConfidence, setVoiceConfidence] =
        useState("Moderate");

    const [allScores, setAllScores] = useState<number[]>([]);
    const [allEvaluations, setAllEvaluations] = useState<any[]>([]);

    const [interviewFinished, setInterviewFinished] =
        useState(false);

    const [overallScore, setOverallScore] = useState(0);

    const [isMobile, setIsMobile] = useState(false);
    const [isFullScreen, setIsFullScreen] = useState(false);

    useEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth < 1024);
        checkMobile();
        window.addEventListener('resize', checkMobile);
        
        // Suppress Monaco Editor cancelation unhandled rejections
        const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
            if (event.reason && (event.reason.type === 'cancelation' || event.reason.name === 'CancelationError' || event.reason.message?.includes('cancel'))) {
                event.preventDefault();
            }
        };
        window.addEventListener('unhandledrejection', handleUnhandledRejection);
        
        return () => {
            window.removeEventListener('resize', checkMobile);
            window.removeEventListener('unhandledrejection', handleUnhandledRejection);
        };
    }, []);
    const [speechPace, setSpeechPace] =
        useState("Normal");

    const [energyLevel, setEnergyLevel] =
        useState("Moderate");

    const [volumeLevel, setVolumeLevel] =
        useState(0);

    const [speechDuration, setSpeechDuration] =
        useState(0);

    const [interviewerMode, setInterviewerMode] =
        useState("friendly");

    const [isAIResponding, setIsAIResponding] =
        useState(false);

    const [silenceTimer, setSilenceTimer] =
        useState<any>(null);

    const [followUpQuestion, setFollowUpQuestion] =
        useState("");

    const [tabSwitchCount, setTabSwitchCount] =
        useState(0);

    const [copyPasteDetected, setCopyPasteDetected] =
        useState(false);

    const [eyeContactScore, setEyeContactScore] =
        useState(100);

    const [cheatingRisk, setCheatingRisk] =
        useState("Low");

    const [transcript, setTranscript] =
        useState<any[]>([]);

    const [aiMood, setAiMood] =
        useState("Neutral");

    const [interviewWarnings, setInterviewWarnings] =
        useState<string[]>([]);

    const [hiringDecision, setHiringDecision] =
        useState("");

    const [candidateLevel, setCandidateLevel] =
        useState("");

    const [focusLossCount, setFocusLossCount] =
        useState(0);

    const postProctoringEvent = useCallback(async (eventType: string, eventData: any = {}) => {
        if (!session?.id) return;
        try {
            await fetch("/api/integrity/event", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    sessionId: session.id,
                    eventType,
                    eventData
                })
            });
        } catch (err) {
            console.error("Failed to post proctoring event:", err);
        }
    }, [session?.id]);

    const handleWebcamAnalysisUpdate = useCallback((data: any) => {
        setEyeContactScore(data.attentionScore);
        setCheatingRisk(prev => prev === "High" ? "High" : (data.readingSuspicion ? "High" : "Low"));
        
        // Post telemetry to backend in real time
        if (session?.id) {
            fetch("/api/integrity/telemetry", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    sessionId: session.id,
                    focusScore: data.attentionScore ?? 100,
                    stressLevel: data.headPosition === "Unstable" ? "Medium" : "Low",
                    cheatingRisk: data.readingSuspicion ? "High" : "Low",
                    eyeContact: data.eyeContact === "High" ? "HIGH" : "LOW",
                    readingSuspicion: data.readingSuspicion ?? false
                })
            }).catch(err => console.error("Telemetry post failed:", err));
        }
    }, [session?.id]);

    const handleTelemetryUpdate = useCallback((data: any) => {
        if (data.pasteCount > 0) {
            setCheatingRisk("High");
            postProctoringEvent("paste_attempt", { pasteCount: data.pasteCount });
        }
    }, [postProctoringEvent]);

    const evaluateAnswer = async (submittedAnswer?: string) => {
        const currentAnswer = typeof submittedAnswer === "string" ? submittedAnswer : answer;
        if (!currentAnswer || !blueprint || !session) {
            alert("Please provide an answer and ensure the interview session is started (refresh if needed).");
            return;
        }

        // 1. If we are already in the CLOSING state, wrapping up the interview
        if (session.state === InterviewState.CLOSING) {
            try {
                setEvaluating(true);
                setAiMood("Wrapping up interview...");
                const newHistory = [...session.history, { question: questions[currentQuestion], answer: currentAnswer, score: 10 }];
                const finalSession = { ...session, history: newHistory, state: InterviewState.CLOSING };
                
                setAiMood("Generating Recruiter Report...");
                const rResponse = await fetch("/api/reporting", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ session: finalSession, telemetry: { focus_score: 90, cheating_risk: cheatingRisk === "High" ? 100 : 0, stress_level: 20 } }),
                });
                const rData = await rResponse.json();
                if (rData.success) {
                    setRecruiterReport(rData.report);
                    setInterviewFinished(true);
                }

                if (organizationId && candidateId) {
                    try {
                        setAiMood("Finalizing Unified Hiring Decision...");
                        await fetch("/api/evaluation/decision", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                sessionId: session.id,
                                organizationId,
                                candidateId
                            })
                        });
                        setAiMood("Interview completed successfully");
                    } catch (decErr) {
                        console.error("Failed to generate unified decision:", decErr);
                    }
                }
            } catch (err) {
                console.error("Error wrapping up closing state:", err);
            } finally {
                setEvaluating(false);
            }
            return;
        }

        try {
            setEvaluating(true);
            setAiMood("Analyzing semantic quality...");

            // Phase 4: Semantic Evaluation
            const evalResponse = await fetch("/api/evaluation", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ 
                    question: questions[currentQuestion], 
                    answer: currentAnswer, 
                    blueprint, 
                    history: session.history,
                    telemetry: {
                        focus_score: eyeContactScore,
                        cheating_risk: cheatingRisk,
                        stress_level: "Medium"
                    },
                    sessionId: session.id
                }),
            });
            const evalData = await evalResponse.json();
            if (!evalData.success) throw new Error(typeof evalData.error === 'object' ? JSON.stringify(evalData.error) : evalData.error);
            const evaluation = evalData.evaluation;

            setFeedback(evaluation.semantic_analysis.reasoning_quality + (evaluation.semantic_analysis.hallucination_detected ? " (Hallucination Detected!)" : ""));
            setScore(evaluation.technical_score + "/10");
            setAllEvaluations(prev => [...prev, evaluation]);
            setAllScores(prev => [...prev, evaluation.technical_score]);
            
            const newHistory = [...session.history, { question: questions[currentQuestion], answer: currentAnswer, score: evaluation.technical_score }];
            
            setAiMood("Compressing memory state...");
            const memResponse = await fetch("/api/memory/compress", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ 
                    previousState: session.candidate_memory,
                    latestQuestion: questions[currentQuestion],
                    latestAnswer: currentAnswer,
                    latestEvaluation: evaluation
                }),
            });
            const memData = await memResponse.json();
            if (!memData.success) throw new Error(typeof memData.error === 'object' ? JSON.stringify(memData.error) : memData.error);

            const updatedSession: InterviewSession = {
                ...session,
                question_count: session.question_count + 1,
                history: newHistory,
                candidate_performance_score: Math.min(100, Math.max(0, session.candidate_performance_score + (evaluation.technical_score - 5) * 4)),
                candidate_memory: memData.memory
            };

            if (evaluation.verification_question) {
                setAiMood("Verifying suspicious claim...");
                setSession(updatedSession);
                setPendingNextQuestion(evaluation.verification_question!);
                setPendingNextState(updatedSession.state);
                setHasEvaluatedCurrent(true);
                setTranscript(prev => [...prev, { question: questions[currentQuestion], answer: currentAnswer, feedback: evaluation.semantic_analysis.reasoning_quality, timestamp: Date.now() }]);
            } else {
                setAiMood("Routing next question...");

                // Phase 3: Adaptive Orchestration
                const qResponse = await fetch("/api/orchestration/next-question", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ session: updatedSession, blueprint }),
                });
                const qData = await qResponse.json();
                if (!qData.success) throw new Error(typeof qData.error === 'object' ? JSON.stringify(qData.error) : qData.error);
                
                const finalSession = { ...updatedSession, state: qData.nextQuestion.current_state };
                setSession(finalSession);
                setTranscript(prev => [...prev, { question: questions[currentQuestion], answer: currentAnswer, feedback: evaluation.semantic_analysis.reasoning_quality, timestamp: Date.now() }]);

                setPendingNextQuestion(qData.nextQuestion.question_text);
                setPendingNextState(qData.nextQuestion.current_state);
                setHasEvaluatedCurrent(true);
                setAiMood("Ready for next question");
            }
        } catch (error: any) {
            const errorMsg = error instanceof Error ? error.message : (typeof error === 'object' ? JSON.stringify(error) : String(error));
            console.error("[EVALUATION_ERROR]", errorMsg);
            alert("Error: " + errorMsg);
        } finally {
            setEvaluating(false);
        }
    };

    const evaluateCode = async (submittedCode: string, language: string, executionResult: ExecutionResult | null) => {
        if (!blueprint || !session) {
            alert("Please start the interview first (session or blueprint is missing). Refresh the page if needed.");
            return;
        }

        try {
            setEvaluating(true);
            setAiMood("Evaluating code complexity & architecture...");

            const evalResponse = await fetch("/api/evaluation/code", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ 
                    question: questions[currentQuestion], 
                    code: submittedCode,
                    source_code: submittedCode,
                    language,
                    executionResult,
                    execution: executionResult,
                    problemStatement: questions[currentQuestion],
                    sessionId: session.id,
                    candidateId: candidateId
                }),
            });
            const evalData = await evalResponse.json();
            if (!evalData.success) throw new Error(typeof evalData.error === 'object' ? JSON.stringify(evalData.error) : evalData.error);
            const evaluation = evalData.evaluation;

            const finalScoreVal = evaluation.score ?? evaluation.finalScore ?? 0;
            const correctnessScoreVal = evaluation.correctness_score ?? evaluation.correctnessScore ?? 0;
            const complexityScoreVal = evaluation.complexity_score ?? evaluation.complexityScore ?? 0;
            const estimatedTimeComplexityVal = evaluation.estimated_time_complexity ?? evaluation.estimatedTimeComplexity ?? "";
            const estimatedSpaceComplexityVal = evaluation.estimated_space_complexity ?? evaluation.estimatedSpaceComplexity ?? "";

            setFeedback(`Correctness: ${correctnessScoreVal}/100 | Complexity: ${complexityScoreVal}/100\nTime: ${estimatedTimeComplexityVal} | Space: ${estimatedSpaceComplexityVal}\n\nStrengths: ${evaluation.strengths?.join(", ")}`);
            setScore(finalScoreVal + "/100");
            setAllEvaluations(prev => [...prev, evaluation]);
            setAllScores(prev => [...prev, Math.round(finalScoreVal / 10)]); // Convert 0-100 to 0-10 scale for overall tracking
            
            const newHistory = [...session.history, { question: questions[currentQuestion], answer: `[Code Submission: ${language}]\n${submittedCode}`, score: Math.round(finalScoreVal / 10) }];
            
            setAiMood("Compressing memory state...");
            const memResponse = await fetch("/api/memory/compress", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ 
                    previousState: session.candidate_memory,
                    latestQuestion: questions[currentQuestion],
                    latestAnswer: `[Code Submission] Score: ${finalScoreVal}. Recommendations: ${evaluation.recommendations?.join(", ")}`,
                    latestEvaluation: evaluation
                }),
            });
            const memData = await memResponse.json();
            if (!memData.success) throw new Error(typeof memData.error === 'object' ? JSON.stringify(memData.error) : memData.error);

            const updatedSession: InterviewSession = {
                ...session,
                question_count: session.question_count + 1,
                history: newHistory,
                candidate_performance_score: Math.min(100, Math.max(0, session.candidate_performance_score + ((finalScoreVal / 10) - 5) * 4)),
                candidate_memory: memData.memory
            };

            setAiMood("Routing next question...");

            const qResponse = await fetch("/api/orchestration/next-question", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ session: updatedSession, blueprint }),
            });
            const qData = await qResponse.json();
            if (!qData.success) throw new Error(typeof qData.error === 'object' ? JSON.stringify(qData.error) : qData.error);
            
            const finalSession = { ...updatedSession, state: qData.nextQuestion.current_state };
            setSession(finalSession);
            setTranscript(prev => [...prev, { question: questions[currentQuestion], answer: `[Code Submission]`, feedback: `Final Score: ${finalScoreVal}/100. ${evaluation.weaknesses?.join(", ")}`, timestamp: Date.now() }]);

            setPendingNextQuestion(qData.nextQuestion.question_text);
            setPendingNextState(qData.nextQuestion.current_state);
            setHasEvaluatedCurrent(true);
            setAiMood("Ready for next question");
            if (finalSession.state === InterviewState.CLOSING) {
                setIsCodingMode(false); // Exit coding mode on closing
            }
        } catch (error: any) {
            const errorMsg = error instanceof Error ? error.message : (typeof error === 'object' ? JSON.stringify(error) : String(error));
            console.error("[CODE_EVALUATION_ERROR]", errorMsg);
            alert("Error: " + errorMsg);
        } finally {
            setEvaluating(false);
        }
    };

    const forceCloseSession = async () => {
        if (!session) return;
        setAiMood("Time is up! Wrapping up the interview...");
        try {
            const finalSession = {
                ...session,
                state: InterviewState.CLOSING,
            };
            setSession(finalSession);
            setAiMood("Generating Recruiter Report...");
            const rResponse = await fetch("/api/reporting", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ session: finalSession, telemetry: { focus_score: 90, cheating_risk: cheatingRisk === "High" ? 100 : 0, stress_level: 20 } }),
            });
            const rData = await rResponse.json();
            if (rData.success) {
                setRecruiterReport(rData.report);
                setInterviewFinished(true);
            }

            if (organizationId && candidateId) {
                try {
                    setAiMood("Finalizing Unified Hiring Decision...");
                    await fetch("/api/evaluation/decision", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            sessionId: session.id,
                            organizationId,
                            candidateId
                        })
                    });
                    setAiMood("Interview completed successfully");
                } catch (decErr) {
                    console.error("Failed to generate unified decision:", decErr);
                }
            }
        } catch (err) {
            console.error("Error in forceCloseSession:", err);
        }
    };

    const handleSilenceDetected = (finalPayload: string) => {
        setAnswer(finalPayload);
        evaluateAnswer(finalPayload);
    };

    const { isListening, transcript: liveTranscript, startListening, stopListening, telemetry } = useConversationalVoice(handleSilenceDetected);

    useEffect(() => {
        if (isListening && liveTranscript) {
            setAnswer(liveTranscript);
        }
    }, [liveTranscript, isListening]);

    useEffect(() => {
        setSpeechPace(telemetry.speechPace > 120 ? "Fast" : telemetry.speechPace > 60 ? "Normal" : "Slow");
        setVoiceConfidence(telemetry.voiceConfidenceScore > 80 ? "Strong" : telemetry.voiceConfidenceScore > 50 ? "Moderate" : "Nervous");
    }, [telemetry.speechPace, telemetry.voiceConfidenceScore]);

    const uploadResume = async (
        e: React.ChangeEvent<HTMLInputElement>
    ) => {

        const file = e.target.files?.[0];

        if (!file) return;

        const formData = new FormData();

        formData.append("resume", file);

        try {

            const response = await fetch(
                "/api/resume",
                {
                    method: "POST",
                    body: formData,
                }
            );

            const data = await response.json();

            if (response.ok && data.text) {
                setResumeText(data.text);
                alert("Resume analyzed successfully!");
            } else {
                setResumeText("");
                alert(data.error || "Resume parsing failed. Please try a different PDF.");
            }

            if (data.feedback) {

                const scoreMatch =
                    data.feedback.match(/(\d+)\/10/);

                if (scoreMatch) {

                    const score =
                        Number(scoreMatch[1]);

                    setAllScores(prev => [
                        ...prev,
                        score,
                    ]);
                }
            }

        } catch (error) {

            console.log(error);
        }
    };
    const generateQuestions = async () => {
        if (!jobDescription) {
            alert("Please paste a Job Description");
            return;
        }

        try {
            setLoading(true);

            const bpResponse = await fetch("/api/job-intelligence", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    jdText: jobDescription,
                    candidateIntelligence,
                    sessionId: sessionId,
                }),
            });
            const bpData = await bpResponse.json();
            if (!bpData.success) throw new Error(typeof bpData.error === 'object' ? JSON.stringify(bpData.error) : bpData.error);
            const fetchedBlueprint = bpData.blueprint;
            setBlueprint(fetchedBlueprint);
            if (fetchedBlueprint?.role_classification) {
                setRole(fetchedBlueprint.role_classification);
            }

            // Phase 3: Start Interview Orchestration
            const initialSession: InterviewSession = {
                id: sessionId,
                state: InterviewState.INTRODUCTION,
                question_count: 0,
                time_elapsed_seconds: 0,
                candidate_performance_score: 50,
                history: []
            };

            const qResponse = await fetch("/api/orchestration/next-question", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    session: initialSession,
                    blueprint: fetchedBlueprint,
                }),
            });
            const qData = await qResponse.json();
            if (!qData.success) throw new Error(typeof qData.error === 'object' ? JSON.stringify(qData.error) : qData.error);

            setQuestions([qData.nextQuestion.question_text]);
            setSession(initialSession); // Sync state
            setTimerStart(Date.now()); 

        } catch (error: any) {
            console.error("Orchestration Error:", error);
            alert("Failed to start orchestration: " + error.message);
        } finally {
            setLoading(false);
        }
    };


    const nextQuestion = () => {
        stopListening();
        if (currentQuestion < questions.length - 1) {
            // View next historical question
            const nextIdx = currentQuestion + 1;
            setCurrentQuestion(nextIdx);
            setAnswer(session.history[nextIdx]?.answer || "");
            setFeedback(allEvaluations[nextIdx]?.semantic_analysis?.reasoning_quality || "");
            setScore((allScores[nextIdx] ? allScores[nextIdx] * 10 : 0) + "/100");
        } else if (hasEvaluatedCurrent && pendingNextQuestion) {
            // Move to newly generated question
            setQuestions(prev => [...prev, pendingNextQuestion]);
            setCurrentQuestion(prev => prev + 1);
            setPendingNextQuestion(null);
            setPendingNextState(null);
            setHasEvaluatedCurrent(false);
            setAnswer("");
            setFeedback("");
            setScore("");
            setTimeLeft(120);
        }
    };

    const previousQuestion = () => {
        stopListening();
        if (currentQuestion > 0) {
            const prevIdx = currentQuestion - 1;
            setCurrentQuestion(prevIdx);
            setAnswer(session.history[prevIdx]?.answer || "");
            setFeedback(allEvaluations[prevIdx]?.semantic_analysis?.reasoning_quality || "");
            setScore((allScores[prevIdx] ? allScores[prevIdx] * 10 : 0) + "/100");
        }
    };
    const aiReaction = (
        confidence: string,
        emotion: string
    ) => {

        if (
            confidence === "Nervous"
        ) {

            speakWithPacing(
                "You seem slightly nervous. Relax and continue."
            );

            return;
        }

        if (
            emotion === "sad"
        ) {

            speakWithPacing(
                "Try to sound more confident."
            );

            return;
        }

        if (
            confidence === "Strong"
        ) {

            speakWithPacing(
                "Excellent confidence."
            );
        }
    };
    useEffect(() => {
        if (questions.length === 0 || interviewFinished || timerStart === null) return;
        const duration = roomConfig?.interviewDuration || 45;

        const timer = setInterval(() => {
            const elapsedSeconds = Math.floor((Date.now() - timerStart) / 1000);
            const remaining = (duration * 60) - elapsedSeconds;
            
            if (remaining <= 0) {
                setTimeLeft(0);
                clearInterval(timer);
                forceCloseSession();
            } else {
                setTimeLeft(remaining);
            }
        }, 1000);

        return () => clearInterval(timer);
    }, [timerStart, questions.length, interviewFinished, roomConfig?.interviewDuration]);



    useEffect(() => {
        let startListeningTimer: ReturnType<typeof setTimeout> | null = null;

        if (
            questions[currentQuestion]
        ) {

            const style =
                interviewerStyles[
                interviewerMode as keyof typeof interviewerStyles
                ];

            window.speechSynthesis.cancel();

            const speech =
                new SpeechSynthesisUtterance(
                    questions[currentQuestion]
                );

            speech.lang = "en-US";

            speech.rate = 1;

            speech.pitch = 1;

            speech.onend = () => {

                const encouragement =
                    new SpeechSynthesisUtterance(
                        style.encouragement
                    );

                encouragement.lang = "en-US";

                encouragement.onend = () => {

                    if (!isListening) {
                        startListeningTimer = setTimeout(() => {

                            startListening();

                        }, 1200);
                    }
                };

                window.speechSynthesis.speak(
                    encouragement
                );
            };

            window.speechSynthesis.speak(
                speech
            );
        }

        return () => {
            if (startListeningTimer) {
                clearTimeout(startListeningTimer);
            }
            window.speechSynthesis.cancel();
        };

    }, [currentQuestion, questions[currentQuestion]]);

    useEffect(() => {

        if (
            interviewFinished &&
            allScores.length > 0
        ) {

            const total =
                allScores.reduce(
                    (a, b) => a + b,
                    0
                );

            const avg =
                total / allScores.length;

            setOverallScore(
                Math.round(avg * 10)
            );
        }

    }, [interviewFinished]);

    // Periodically sync session state & telemetry to the database (every 5 seconds)
    useEffect(() => {
        if (!session || !session.id) return;

        const syncInterval = setInterval(async () => {
            try {
                const confidenceVal = voiceConfidence === "Strong" ? 90 : voiceConfidence === "Moderate" ? 70 : 40;
                
                const telemetryPayload = {
                    overallConfidence: confidenceVal,
                    visualFocus: eyeContactScore,
                    suspicionIndex: cheatingRisk === "High" ? 80 : 10,
                    phase: session.state,
                    question: questions[currentQuestion] || "Generate interview questions",
                    currentQuestionIndex: currentQuestion,
                    questions: questions,
                    evaluations: allEvaluations,
                    questionNumber: currentQuestion + 1,
                    difficulty: difficulty,
                    timeLeft: timeLeft,
                    timerStart: timerStart,
                    isSpeaking: isSpeaking,
                    speechPace: speechPace,
                    energyLevel: energyLevel,
                    speechDuration: speechDuration,
                    tabSwitchCount: tabSwitchCount,
                    copyPasteDetected: copyPasteDetected,
                    isFullScreen: isFullScreen,
                    webcamStatus: eyeContactScore > 0 ? "active" : "inactive",
                    micStatus: isSpeaking || volumeLevel > 10 ? "active" : "inactive",
                    networkQuality: "Excellent",
                    faceDetection: eyeContactScore > 0 ? "Success" : "Failed",
                    multipleFaces: false,
                    speakingTime: speechDuration,
                    silencePercent: Math.max(0, 100 - Math.round((speechDuration / Math.max(1, speechDuration + 60)) * 100)),
                    avgResponseTime: 12,
                    transcript: transcript.length > 0 ? transcript : session.history.map(h => [
                        { role: "ai", text: h.question },
                        { role: "candidate", text: h.answer }
                    ]).flat()
                };

                await syncSessionStateAction(session.id!, telemetryPayload);
            } catch (err) {
                console.error("Telemetry sync failed:", err);
            }
        }, 5000);

        return () => clearInterval(syncInterval);
    }, [session?.id, session?.state, session?.history, voiceConfidence, eyeContactScore, cheatingRisk, questions, currentQuestion, difficulty, timeLeft, timerStart, transcript, allEvaluations, isSpeaking, speechPace, energyLevel, speechDuration, tabSwitchCount, copyPasteDetected, isFullScreen, volumeLevel]);

    useEffect(() => {

        return () => {

            if (silenceTimer) {
                clearTimeout(silenceTimer);
            }
        };

    }, [silenceTimer]);

    const [violationCount, setViolationCount] = useState(0);

    useEffect(() => {
        const incrementViolation = (type: string, message: string) => {
            setViolationCount(prev => {
                const nextCount = prev + 1;
                if (nextCount >= 3) {
                    fetch("/api/integrity/flag", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ sessionId: session.id, status: "FLAGGED" })
                    }).catch(err => console.error("Failed to auto-flag session:", err));
                }
                return nextCount;
            });
            setInterviewWarnings(prev => [...prev, message]);
            speakWithPacing("Security Alert: " + message);
            postProctoringEvent(type);
        };

        const handleVisibility = () => {
            if (document.hidden) {
                setTabSwitchCount(prev => prev + 1);
                incrementViolation("tab_switch", "Tab switching detected");
            }
        };

        const handleContextMenu = (e: MouseEvent) => {
            e.preventDefault();
            incrementViolation("right_click", "Right-click context menu blocked");
        };

        const handleBlock = (e: Event) => {
            if (!session || session.state === InterviewState.INTRODUCTION) {
                // Clipboard block is disabled before the interview starts
                return;
            }

            const activeEl = document.activeElement;
            if (activeEl) {
                const tagName = activeEl.tagName.toLowerCase();
                const id = activeEl.id || "";
                const nameAttr = activeEl.getAttribute("name") || "";
                
                // Allow paste on whitelisted inputs
                if (
                    id.includes("candidate-name") ||
                    id.includes("candidate-email") ||
                    id.includes("otp") ||
                    nameAttr.includes("email") ||
                    nameAttr.includes("name")
                ) {
                    return;
                }

                // Block paste ONLY in protected answer/assessment fields
                const isProtectedArea = 
                    id === "answer-textarea" || 
                    activeEl.classList.contains("answer-textarea") ||
                    activeEl.classList.contains("monaco-editor") || 
                    activeEl.classList.contains("monaco-editor-background") ||
                    id.includes("coding-area");

                if (isProtectedArea) {
                    e.preventDefault();
                    incrementViolation(e.type + "_attempt", `Blocked ${e.type} operation in assessment area`);
                }
            }
        };

        const handleBlur = () => {
            if (!session || session.state === InterviewState.INTRODUCTION) return;
            incrementViolation("window_blur", "Focus lost on active window");
        };

        const handleFocus = () => {
            postProctoringEvent("window_focus");
        };

        const handleFullscreen = () => {
            if (!session || session.state === InterviewState.INTRODUCTION) return;
            if (!document.fullscreenElement) {
                incrementViolation("fullscreen_exit", "Fullscreen mode exited");
            }
        };

        document.addEventListener("visibilitychange", handleVisibility);
        document.addEventListener("contextmenu", handleContextMenu);
        
        window.addEventListener("copy", handleBlock);
        window.addEventListener("cut", handleBlock);
        window.addEventListener("paste", handleBlock);
        window.addEventListener("blur", handleBlur);
        window.addEventListener("focus", handleFocus);
        document.addEventListener("fullscreenchange", handleFullscreen);

        return () => {
            document.removeEventListener("visibilitychange", handleVisibility);
            document.removeEventListener("contextmenu", handleContextMenu);
            window.removeEventListener("copy", handleBlock);
            window.removeEventListener("cut", handleBlock);
            window.removeEventListener("paste", handleBlock);
            window.removeEventListener("blur", handleBlur);
            window.removeEventListener("focus", handleFocus);
            document.removeEventListener("fullscreenchange", handleFullscreen);
        };
    }, [session?.id, session?.state, postProctoringEvent]);
    if (interviewFinished) {
        return (
            <main className="relative min-h-screen overflow-y-auto bg-brand-bg text-brand-fg py-12 px-6">
                <BackgroundEffects />
                {!isFullScreen && <Navbar />}
                <div className="relative z-10 max-w-5xl mx-auto mt-12 text-center space-y-6">
                    <motion.div
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.5 }}
                        className="glass-panel p-8 md:p-12 rounded-[32px] border border-accent-green/20 shadow-2xl bg-brand-bg/60 backdrop-blur-3xl"
                    >
                        <div className="w-20 h-20 bg-accent-green/10 border border-accent-green/20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-[0_0_40px_rgba(0,255,135,0.25)]">
                            <span className="text-3xl">🎉</span>
                        </div>
                        <h1 className="text-3xl md:text-4xl font-black tracking-tight bg-gradient-to-r from-accent-green to-accent-emerald bg-clip-text text-transparent">
                            Interview Completed!
                        </h1>
                        <p className="text-sm md:text-base text-brand-fg/60 font-medium max-w-lg mx-auto mt-3">
                            Thank you for completing the interview. Your answers and performance telemetry have been securely evaluated.
                        </p>

                        <div className="mt-8 text-left">
                            <RecruiterReport
                                evaluations={allEvaluations}
                                report={recruiterReport}
                                candidateName={data?.name || "Candidate"}
                                sessionId={session.id!}
                            />
                        </div>

                        <div className="mt-10 flex flex-col sm:flex-row gap-4 justify-center">
                            <button
                                onClick={() => router.push("/dashboard")}
                                className="px-8 py-4 bg-brand-fg text-brand-bg hover:opacity-90 font-bold rounded-xl shadow-lg transition-all"
                            >
                                Return to Dashboard
                            </button>
                        </div>
                    </motion.div>
                </div>
            </main>
        );
    }

    return (
        <main className="relative min-h-screen overflow-hidden bg-brand-bg text-brand-fg">
            
            <BackgroundEffects />
            {!isFullScreen && <Navbar />}

            <div className={`relative z-10 mx-auto flex w-full max-w-[1800px] flex-col lg:flex-row gap-6 px-4 sm:px-8 xl:px-12 ${isFullScreen ? "py-4 mt-2 h-[calc(100vh-2rem)]" : "py-8 mt-10"}`}>

                {/* Sidebar */}
                {!isFullScreen && (
                    <motion.aside 
                        initial={{ x: -30, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                        className="w-full lg:w-[320px] shrink-0 glass-panel rounded-[32px] border border-accent-green/10 bg-brand-bg/40 p-6 shadow-[0_0_40px_rgba(0,255,135,0.06)] backdrop-blur-3xl"
                    >

                    <h2 className="text-xl font-bold tracking-tight mb-2">
                        Interview Setup
                    </h2>

                    <div className="mt-6 space-y-6 text-left">
                        <div className="space-y-4 p-4 rounded-2xl bg-white/[0.02] border border-white/5">
                            <div className="flex items-center gap-2 text-accent-green text-xs font-bold uppercase tracking-wider mb-2">
                                <span>Assessment Config</span>
                            </div>
                            <div className="space-y-3 text-sm">
                                <div>
                                    <span className="text-[10px] text-brand-fg/40 uppercase font-bold block">Role / Title</span>
                                    <span className="font-semibold text-white">{role || roomConfig?.roleTitle || "Senior UI/UX Developer"}</span>
                                </div>
                                <div>
                                    <span className="text-[10px] text-brand-fg/40 uppercase font-bold block">Interview Mode</span>
                                    <span className="font-semibold text-brand-fg/80 capitalize">{roomConfig?.interviewerPersona || "Friendly"}</span>
                                </div>
                                <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-white/5">
                                    <div>
                                        <span className="text-brand-fg/40 block">Questions</span>
                                        <span className="font-semibold text-white">{roomConfig?.questionCount || 10} Questions</span>
                                    </div>
                                    <div>
                                        <span className="text-brand-fg/40 block">Duration</span>
                                        <span className="font-semibold text-white">{roomConfig?.interviewDuration || 45} mins</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <motion.button
                            whileHover={{ scale: 1.02, boxShadow: "0 0 25px rgba(0,255,135,0.4)" }}
                            whileTap={{ scale: 0.98 }}
                            onClick={generateQuestions}
                            disabled={!role || loading}
                            className="group relative flex w-full items-center justify-center rounded-2xl bg-brand-fg text-brand-bg px-5 py-3 text-sm font-semibold shadow-[0_0_15px_rgba(0,255,135,0.2)] transition-all duration-300 disabled:opacity-50 disabled:pointer-events-none"
                        >
                            <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-accent-green via-accent-emerald to-accent-green bg-[size:200%] opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-2xl pointer-events-none" />
                            <span className="relative z-10 group-hover:text-white transition-colors duration-300 flex items-center gap-2">
                                {loading ? (
                                    <>
                                        <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }} className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full" />
                                        Generating...
                                    </>
                                ) : "Generate Questions"}
                            </span>
                        </motion.button>
                        <div>
                            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-brand-fg/50">
                                Upload Resume
                            </p>
                            <ResumeUploader 
                                onIntelligenceReady={(data, text) => {
                                    setCandidateIntelligence(data);
                                    setResumeText(text);
                                }}
                            />
                            {candidateIntelligence && (
                                <div className="mt-2 text-xs text-accent-green font-mono">
                                    ✓ Profile extracted: {candidateIntelligence.candidate_profile.name}
                                </div>
                            )}
                            {roomConfig?.jobDescription ? (
                                <div className="mt-4 space-y-4 p-4 rounded-2xl bg-white/[0.02] border border-white/5 text-left">
                                    <div className="flex items-center gap-2 text-accent-green text-xs font-bold uppercase tracking-wider">
                                        <Briefcase size={12} />
                                        <span>Job Details (Read-Only)</span>
                                    </div>
                                    <div className="space-y-2.5 text-sm">
                                        <div>
                                            <span className="text-[10px] text-brand-fg/40 uppercase font-bold block">Role</span>
                                            <span className="font-semibold text-white">{role || roomConfig.roleTitle || "Software Engineer"}</span>
                                        </div>
                                        {roomConfig.experienceLevel && (
                                            <div>
                                                <span className="text-[10px] text-brand-fg/40 uppercase font-bold block">Experience</span>
                                                <span className="font-medium text-brand-fg/80">{roomConfig.experienceLevel}</span>
                                            </div>
                                        )}
                                        {roomConfig.skillsRequired && roomConfig.skillsRequired.length > 0 && (
                                            <div>
                                                <span className="text-[10px] text-brand-fg/40 uppercase font-bold block">Required Skills</span>
                                                <div className="flex flex-wrap gap-1.5 mt-1">
                                                    {roomConfig.skillsRequired.map((skill: string) => (
                                                        <span key={skill} className="px-2 py-0.5 bg-accent-green/10 text-accent-green rounded-md text-[10px] font-semibold border border-accent-green/20">
                                                            {skill}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                        <div className="grid grid-cols-2 gap-2 text-xs pt-2.5 border-t border-white/5">
                                            <div>
                                                <span className="text-brand-fg/40 block">Difficulty</span>
                                                <span className="font-semibold text-accent-green">{roomConfig.difficulty || "Medium"}</span>
                                            </div>
                                            <div>
                                                <span className="text-brand-fg/40 block">Duration</span>
                                                <span className="font-semibold text-brand-fg/80">{roomConfig.interviewDuration || 45} Mins</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <textarea
                                    value={jobDescription}
                                    onChange={(e) => setJobDescription(e.target.value)}
                                    placeholder="Paste Job Description..."
                                    className="mt-4 min-h-[140px] w-full rounded-2xl border border-brand-fg/5 dark:border-white/5 bg-brand-fg/[0.02] dark:bg-white/[0.02] p-4 outline-none text-sm transition-all focus:border-accent-green/50 focus:bg-brand-fg/[0.04] focus:ring-1 focus:ring-accent-green/50 resize-none"
                                />
                            )}
                        </div>
                    </div>
                </motion.aside>
                )}

                {/* Main Area */}
                <motion.section 
                    initial={{ y: 30, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
                    className="flex-1 glass-panel rounded-[32px] border border-accent-green/10 bg-brand-bg/40 p-6 md:p-8 shadow-[0_0_50px_rgba(0,255,135,0.08)] backdrop-blur-3xl overflow-hidden flex flex-col min-h-0"
                >

                    <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-brand-fg/5 dark:border-white/5">
                        <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-brand-fg/70 drop-shadow-[0_0_8px_rgba(0,255,135,0.4)]">
                                Current Role
                            </p>
                            <h1 className="mt-2 text-2xl font-bold tracking-tight text-brand-fg">
                                {role || "Not Selected"}
                            </h1>
                        </div>

                        <div className="flex flex-col sm:flex-row items-end sm:items-center gap-3">
                            <button 
                                onClick={() => setIsFullScreen(!isFullScreen)}
                                className="flex items-center gap-2 rounded-full border border-brand-fg/5 dark:border-white/5 bg-brand-fg/[0.02] dark:bg-white/[0.02] px-4 py-1.5 shadow-sm hover:bg-brand-fg/[0.05] transition-colors"
                            >
                                {isFullScreen ? <Minimize size={14} className="text-brand-fg/70" /> : <Maximize size={14} className="text-brand-fg/70" />}
                                <span className="text-xs font-bold uppercase tracking-wider text-brand-fg/70">
                                    {isFullScreen ? "Exit Focus" : "Focus Mode"}
                                </span>
                            </button>

                            <button 
                                onClick={() => setIsCodingMode(!isCodingMode)}
                                className={`flex items-center gap-2 rounded-full border px-4 py-1.5 shadow-sm transition-colors ${isCodingMode ? 'bg-accent-green/20 border-accent-green/50 text-accent-green' : 'border-brand-fg/5 dark:border-white/5 bg-brand-fg/[0.02] dark:bg-white/[0.02] hover:bg-brand-fg/[0.05] text-brand-fg/70'}`}
                            >
                                <Code2 size={14} />
                                <span className="text-xs font-bold uppercase tracking-wider">
                                    {isCodingMode ? "Coding Active" : "Coding Mode"}
                                </span>
                            </button>

                            {/* Progress Indicator Pill */}
                             <div className="flex items-center gap-2 rounded-full bg-brand-fg/5 dark:bg-white/5 border border-accent-green/20 px-4 py-1.5 text-xs font-semibold text-brand-fg/80 shadow-[0_0_15px_rgba(0,255,135,0.1)]">
                                 <span>Question {currentQuestion + 1} / {roomConfig?.questionCount || 10}</span>
                                 <span className="text-brand-fg/30">|</span>
                                 <span className="text-accent-green">{Math.round((currentQuestion / (roomConfig?.questionCount || 10)) * 100)}% Progress</span>
                                 <span className="text-brand-fg/30">|</span>
                                 <span>{Math.max(0, (roomConfig?.questionCount || 10) - currentQuestion)} Remaining ({Math.max(1, Math.round((Math.max(0, (roomConfig?.questionCount || 10) - currentQuestion)) * 1.5))} mins est.)</span>
                             </div>

                            {/* Timer Pill */}
                            <div className="flex items-center gap-3 rounded-full border border-accent-green/20 bg-brand-fg/[0.02] dark:bg-white/[0.02] px-4 py-1.5 shadow-[0_0_15px_rgba(0,255,135,0.15)]">
                                <span className="relative flex h-2.5 w-2.5">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-green opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-accent-green"></span>
                                </span>
                                <span className="text-sm font-bold tracking-widest text-brand-fg font-mono">
                                    {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, "0")}
                                </span>
                            </div>

                            {/* Live AI Status */}
                             <div className="flex items-center gap-2 rounded-full bg-brand-fg/5 dark:bg-white/5 border border-accent-green/20 px-4 py-1.5 text-[10px] font-bold tracking-widest text-accent-green uppercase shadow-[0_0_15px_rgba(0,255,135,0.15)]">
                                 ✦ AI Status: {aiMood}
                                 {isSpeaking && <span className="ml-2 animate-pulse text-accent-emerald">(Speaking)</span>}
                             </div>

                             {/* Cognitive Engine Version */}
                             <div className="flex items-center gap-2 rounded-full bg-brand-fg/5 dark:bg-white/5 border border-accent-green/20 px-4 py-1.5 text-[10px] font-bold tracking-widest text-accent-green uppercase shadow-[0_0_15px_rgba(0,255,135,0.15)] font-mono">
                                 ⚙ Engine: {modelVersion}
                             </div>
                        </div>
                    </div>

                    <PanelGroup orientation={isMobile ? "vertical" : "horizontal"} id="interview-layout" className="mt-8 gap-8 flex-1 min-h-0">
                        
                        {/* Left Column: AI Profile & Stats */}
                        <Panel defaultSize={50} minSize={30} className="space-y-6 flex flex-col overflow-y-auto pr-2 pb-8">
                            
                            <div className="flex items-center gap-4 rounded-3xl glass-panel bg-brand-bg/40 border border-accent-green/10 p-5 shadow-[0_0_15px_rgba(0,255,135,0.05)]">
                                <div className="h-14 w-14 rounded-full bg-gradient-to-br from-accent-green via-teal-500 to-accent-emerald flex items-center justify-center shadow-[0_0_15px_rgba(0,255,135,0.4)]">
                                    <span className="text-xl font-bold text-brand-bg">AI</span>
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold tracking-tight">
                                        AI Interviewer
                                    </h3>
                                    <p className="text-xs font-semibold text-brand-fg/60">
                                        Mood: <span className="text-accent-green">{aiMood}</span>
                                    </p>
                                </div>
                            </div>

                            {/* Question Card */}
                            <QuestionCard
                                question={
                                    questions[currentQuestion] ||
                                    "Generate interview questions"
                                }
                                resumeText={resumeText}
                            />

                            {/* Answer Box */}
                            <AnswerBox
                                answer={answer}
                                setAnswer={setAnswer}
                            />

                            {/* Actions */}
                            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-brand-fg/5 dark:border-white/5 pt-6">
                                <VoiceButton
                                    isListening={isListening}
                                    startListening={startListening}
                                    stopListening={stopListening}
                                    transcript={liveTranscript}
                                />

                                <div className="flex flex-wrap items-center gap-3">
                                    <button
                                        onClick={previousQuestion}
                                        disabled={currentQuestion === 0}
                                        className="rounded-full border border-accent-green/10 bg-brand-fg/[0.02] dark:bg-white/[0.02] px-5 py-2 text-sm font-semibold hover:bg-brand-fg/[0.05] hover:shadow-[0_0_15px_rgba(0,255,135,0.2)] transition-all disabled:opacity-30 disabled:pointer-events-none"
                                    >
                                        Previous
                                    </button>
                                    <button
                                        onClick={nextQuestion}
                                        disabled={!hasEvaluatedCurrent && currentQuestion === questions.length - 1}
                                        className="rounded-full border border-accent-green/10 bg-brand-fg/[0.02] dark:bg-white/[0.02] px-5 py-2 text-sm font-semibold hover:bg-brand-fg/[0.05] hover:shadow-[0_0_15px_rgba(0,255,135,0.2)] transition-all disabled:opacity-30 disabled:pointer-events-none"
                                    >
                                        Next
                                    </button>
                                    <motion.button
                                        whileHover={{ scale: 1.03 }}
                                        whileTap={{ scale: 0.98 }}
                                        onClick={() => evaluateAnswer()}
                                        disabled={hasEvaluatedCurrent || currentQuestion < questions.length - 1 || evaluating}
                                        className="group relative flex items-center justify-center rounded-full bg-brand-fg text-brand-bg px-5 py-2 text-sm font-semibold shadow-md transition-all duration-300 hover:shadow-[0_0_20px_rgba(0,255,135,0.3)] disabled:opacity-50 disabled:pointer-events-none"
                                    >
                                        <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-accent-green via-accent-emerald to-accent-green bg-[size:200%] opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-full pointer-events-none" />
                                        <span className="relative z-10 group-hover:text-white transition-colors duration-300 flex items-center gap-2">
                                            {evaluating ? (
                                                <>
                                                    <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }} className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full" />
                                                    Evaluating...
                                                </>
                                            ) : "Submit"}
                                        </span>
                                    </motion.button>
                                </div>
                            </div>

                            {/* Speech Stats */}
                            <div className="grid grid-cols-2 gap-4">
                                <motion.div whileHover={{ y: -4, boxShadow: "0 0 20px rgba(0,255,135,0.15)" }} className="rounded-3xl glass-panel bg-brand-bg/40 border border-accent-green/10 p-5 shadow-[0_0_10px_rgba(0,255,135,0.03)] transition-all duration-300">
                                    <p className="text-xs font-bold uppercase tracking-wider text-brand-fg/70 drop-shadow-[0_0_5px_rgba(0,255,135,0.3)]">Pace</p>
                                    <h3 className="mt-2 text-xl font-bold tracking-tight">{speechPace}</h3>
                                </motion.div>
                                <motion.div whileHover={{ y: -4, boxShadow: "0 0 20px rgba(0,255,135,0.15)" }} className="rounded-3xl glass-panel bg-brand-bg/40 border border-accent-green/10 p-5 shadow-[0_0_10px_rgba(0,255,135,0.03)] transition-all duration-300">
                                    <p className="text-xs font-bold uppercase tracking-wider text-brand-fg/70 drop-shadow-[0_0_5px_rgba(0,255,135,0.3)]">Confidence</p>
                                    <h3 className="mt-2 text-xl font-bold tracking-tight">{voiceConfidence}</h3>
                                </motion.div>
                                <motion.div whileHover={{ y: -4, boxShadow: "0 0 20px rgba(0,255,135,0.15)" }} className="col-span-2 rounded-3xl glass-panel bg-brand-bg/40 border border-accent-green/10 p-5 shadow-[0_0_10px_rgba(0,255,135,0.03)] transition-all duration-300">
                                    <p className="text-xs font-bold uppercase tracking-wider text-brand-fg/70 drop-shadow-[0_0_5px_rgba(0,255,135,0.3)]">Filler Words Detected</p>
                                    <h3 className="mt-2 text-2xl font-bold tracking-tight text-red-400 drop-shadow-[0_0_8px_rgba(248,113,113,0.5)]">{fillerCount}</h3>
                                </motion.div>
                            </div>

                            {/* AI Monitoring Stats */}
                            <div className="grid grid-cols-2 gap-4">
                                <StatCard title="Cheating Risk" value={cheatingRisk} />
                                <StatCard title="Tab Switches" value={tabSwitchCount} />
                                <StatCard title="Eye Contact" value={`${eyeContactScore}%`} />
                                <StatCard title="Warnings" value={interviewWarnings.length} />
                            </div>
                        </Panel>

                        <PanelResizeHandle className="w-2 bg-brand-fg/5 hover:bg-accent-green transition-colors cursor-col-resize rounded-full items-center justify-center hidden lg:flex">
                            <div className="h-16 w-1 bg-brand-fg/20 rounded-full" />
                        </PanelResizeHandle>

                        {/* Right Column: Camera & Questions */}
                        <Panel defaultSize={50} minSize={30} className="space-y-6 flex flex-col overflow-y-auto pr-2 pb-8">
                            
                            {/* Webcam AI Panel */}
                            <div className={`rounded-3xl overflow-hidden glass-panel border border-brand-fg/5 dark:border-white/5 shadow-md transition-all duration-500 ${isCodingMode ? 'h-48 shrink-0' : 'flex-1'}`}>
                                <WebcamAnalyzer 
                                    onAnalysisUpdate={handleWebcamAnalysisUpdate}
                                />
                            </div>

                            {isCodingMode && (
                                <div className="flex-1 mt-4 min-h-[400px]">
                                    <RuntimeErrorBoundary fallbackMessage="The code editor experienced a fatal crash. Click Try Again.">
                                        <CodeEditorPanel 
                                            onTelemetryUpdate={handleTelemetryUpdate}
                                            onSubmit={evaluateCode}
                                            isEvaluating={evaluating}
                                        />
                                    </RuntimeErrorBoundary>
                                </div>
                            )}

                        </Panel>
                    </PanelGroup>

                    <FeedbackCard feedback={feedback} />
                </motion.section>

            </div>

        </main>
    );
}
