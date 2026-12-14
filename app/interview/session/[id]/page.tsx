"use client";
import { useState, useEffect, useCallback, useRef, use } from "react";
import { useRouter } from "next/navigation";
import {
    syncSessionStateAction,
    recordQuestionIssuedAction,
    getIssuedQuestionsAction,
} from "@/app/interview/actions/sync";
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
import { useConversationalVoice } from "@/hooks/useConversationalVoice";
import StatCard from "@/components/ui/StatCard";
import { useAssessmentIntegrity } from "@/hooks/useAssessmentIntegrity";
import { Panel, Group as PanelGroup, Separator as PanelResizeHandle } from "react-resizable-panels";
import { Maximize, Minimize, Code2, Briefcase, Loader2, ShieldCheck } from "lucide-react";
import {
    interviewerStyles,
}
    from "@/lib/interviewerPersonality";
export default function InterviewPage({ params }: { params: Promise<{ id: string }> }) {
    const { id: sessionId } = use(params);
    const router = useRouter();

    const [candidateId, setCandidateId] = useState<string | null>(null);
    const [roomPaused, setRoomPaused] = useState(false);
    const [organizationId, setOrganizationId] = useState<string | null>(null);
    const [modelVersion] = useState("stable");
    const [roomConfig, setRoomConfig] = useState<any>(null);

    const [sessionLoading, setSessionLoading] = useState(true);
    const [sessionLoadError, setSessionLoadError] = useState<string | null>(null);

    // Track integrity events and calculate score
    const integrity = useAssessmentIntegrity({ sessionId, userId: candidateId });

    // Records the question currently displayed to the candidate so a refresh can
    // restore it instead of leaving the UI on an out-of-range index.
    const persistIssuedQuestion = useCallback((index: number, next: any) => {
        if (!sessionId || !next) return;
        const questionText = typeof next === "string" ? next : next.question_text;
        if (!questionText) return;
        recordQuestionIssuedAction(sessionId, {
            index,
            questionText,
            questionType: typeof next === "string" ? "text" : (next.question_type || "text"),
            codingMetadata: typeof next === "string" ? null : (next.coding_metadata ?? null),
        }).catch((err) => console.error("Failed to persist issued question:", err));
    }, [sessionId]);

    useEffect(() => {
        if (!sessionId) return;
        let cancelled = false;

        const requestQuestion = async (
            sessionState: InterviewSession,
            activeBlueprint: any,
            index: number
        ) => {
            const qResponse = await fetch("/api/orchestration/next-question", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ session: sessionState, blueprint: activeBlueprint }),
            });
            const qData = await qResponse.json();
            if (!qData.success) {
                throw new Error(
                    typeof qData.error === "object" ? JSON.stringify(qData.error) : (qData.error || "Failed to generate a question")
                );
            }
            const next = qData.nextQuestion;
            if (cancelled) return;
            setQuestions(prev => {
                const copy = [...prev];
                copy[index] = next.question_text;
                return copy;
            });
            setQuestionMeta(prev => {
                const copy = [...prev];
                copy[index] = { question_type: next.question_type || "text", coding_metadata: next.coding_metadata ?? null };
                return copy;
            });
            setSession(prev => ({ ...prev, state: next.current_state }));
            setCurrentQuestion(index);
            persistIssuedQuestion(index, next);
        };

        const loadSessionInfo = async () => {
            setSessionLoading(true);
            setSessionLoadError(null);
            try {
                const res = await fetch("/api/orchestration/load-session", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ sessionId })
                });
                const data = await res.json();
                if (cancelled) return;

                if (data.error === "ROOM_PAUSED") {
                    setRoomPaused(true);
                    setSessionLoading(false);
                    return;
                }
                if (!data.success) {
                    setSessionLoadError(
                        typeof data.error === "string" ? data.error : "We could not load your interview session."
                    );
                    setSessionLoading(false);
                    return;
                }

                setCandidateId(data.session.candidateId || null);
                // Required by /api/evaluation/decision, which is the only code that
                // marks the session completed and sends the completion email.
                setOrganizationId(data.session.organizationId || null);
                setCandidateName(data.candidateName);
                setRoomConfig(data.roomConfig);
                setRole(data.role);
                setJobDescription(data.jobDescription);
                setResumeText(data.resumeText);
                if (data.roomConfig?.interviewerPersona) {
                    const persona = String(data.roomConfig.interviewerPersona).toLowerCase();
                    if (persona in interviewerStyles) setInterviewerMode(persona);
                }

                // The blueprint is returned for every session, answered or not.
                // Gating it behind "has history" is what left new candidates on a
                // permanent spinner.
                const loadedBlueprint = data.blueprint ?? null;
                setBlueprint(loadedBlueprint);

                const duration = data.roomConfig?.interviewDuration || 45;
                const maxDurationSeconds = duration * 60;
                if (data.session?.startedAt) {
                    const elapsed = Math.floor((Date.now() - new Date(data.session.startedAt).getTime()) / 1000);
                    setTimeLeft(Math.max(0, maxDurationSeconds - elapsed));
                } else {
                    setTimeLeft(maxDurationSeconds);
                }

                const history: InterviewSession["history"] = data.session.history || [];
                const restoredSession: InterviewSession = {
                    ...data.session,
                    history,
                    question_count: history.length,
                    candidate_performance_score: data.session.candidate_performance_score ?? 50,
                };
                setSession(restoredSession);

                if (history.length > 0) {
                    setQuestions(data.questions || history.map((h: any) => h.question));
                    if (data.evaluations) {
                        setAllEvaluations(data.evaluations);
                        setAllScores(data.evaluations.map((e: any) => e.technical_score || 0));
                    }
                }

                if (!loadedBlueprint) {
                    setSessionLoadError(
                        "We could not build your interview plan. This usually means the job description or resume is missing for this room."
                    );
                    setSessionLoading(false);
                    return;
                }

                // Restore the in-flight (unanswered) question if one was issued
                // before the reload; otherwise ask for the next one.
                let restored = false;
                try {
                    const issued = await getIssuedQuestionsAction(sessionId);
                    if (cancelled) return;
                    const pending = issued.questions?.filter((q: any) => q.index >= history.length).pop();
                    if (pending) {
                        setQuestions(prev => {
                            const copy = [...prev];
                            copy[pending.index] = pending.questionText;
                            return copy;
                        });
                        setQuestionMeta(prev => {
                            const copy = [...prev];
                            copy[pending.index] = {
                                question_type: pending.questionType || "text",
                                coding_metadata: pending.codingMetadata ?? null,
                            };
                            return copy;
                        });
                        setCurrentQuestion(pending.index);
                        restored = true;
                    }
                } catch (restoreErr) {
                    console.error("Failed to restore pending question:", restoreErr);
                }

                if (!restored) {
                    // No unanswered question was in flight: ask for the next one and
                    // land on it (index === history.length).
                    await requestQuestion(restoredSession, loadedBlueprint, history.length);
                }

                if (!cancelled) setSessionLoading(false);
            } catch (err: any) {
                console.error("Failed to load and resume session details on mount:", err);
                if (!cancelled) {
                    setSessionLoadError(err?.message || "We could not reach the interview service.");
                    setSessionLoading(false);
                }
            }
        };
        loadSessionInfo();

        return () => { cancelled = true; };
    }, [sessionId, persistIssuedQuestion]);

    const [candidateName, setCandidateName] = useState("Candidate");
    const [role, setRole] = useState("");
    const [questions, setQuestions] = useState<string[]>([]);
    const [questionMeta, setQuestionMeta] = useState<Array<{ question_type: string; coding_metadata: any } | undefined>>([]);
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
    const [evaluating, setEvaluating] = useState(false);
    const [currentQuestion, setCurrentQuestion] = useState(0);
    const [pendingNextQuestion, setPendingNextQuestion] = useState<any>(null);
    const [pendingNextState, setPendingNextState] = useState<any>(null);
    const [hasEvaluatedCurrent, setHasEvaluatedCurrent] = useState(false);
    const [loading, setLoading] = useState(false);
    const [feedback, setFeedback] = useState("");
    const [notice, setNotice] = useState<string | null>(null);
    const [retryAnswer, setRetryAnswer] = useState<string | null>(null);
    // null until the room duration is known, so the countdown never runs against
    // a placeholder value.
    const [timeLeft, setTimeLeft] = useState<number | null>(null);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [difficulty] = useState("medium");
    const [voiceConfidence, setVoiceConfidence] =
        useState("Moderate");

    const [allScores, setAllScores] = useState<number[]>([]);
    const [allEvaluations, setAllEvaluations] = useState<any[]>([]);

    const [interviewFinished, setInterviewFinished] =
        useState(false);

    const [isMobile, setIsMobile] = useState(false);
    const [isFullScreen, setIsFullScreen] = useState(false);

    useEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth < 1024);
        checkMobile();
        window.addEventListener('resize', checkMobile);
        
        // Suppress Monaco Editor cancelation unhandled rejections (and nothing else)
        const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
            const reason: any = event.reason;
            if (!reason) return;
            if (reason.type === 'cancelation' || reason.name === 'CancelationError' || reason.name === 'Canceled') {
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

    const [energyLevel] = useState("Moderate");

    const [interviewerMode, setInterviewerMode] =
        useState("friendly");

    // Eye contact / attention is only real once the webcam analyzer reports a
    // frame. It stays null (rendered as "--") while the camera is unavailable,
    // rather than claiming 100%.
    const [eyeContactScore, setEyeContactScore] =
        useState<number | null>(null);

    const [webcamError, setWebcamError] = useState<string | null>(null);

    const [voicePlaybackNotice, setVoicePlaybackNotice] = useState<string | null>(null);

    const [cheatingRisk, setCheatingRisk] =
        useState("Low");

    const [aiMood, setAiMood] =
        useState("Neutral");

    const currentQuestionMeta = questionMeta[currentQuestion];
    const currentCodingProblem =
        currentQuestionMeta?.question_type === "coding" ? currentQuestionMeta.coding_metadata : null;
    const interviewDurationSeconds = (roomConfig?.interviewDuration || 45) * 60;

    // The orchestrator decides whether a question is a coding question; the
    // candidate should never have to find the toggle themselves.
    useEffect(() => {
        setIsCodingMode(currentQuestionMeta?.question_type === "coding");
    }, [currentQuestion, currentQuestionMeta?.question_type]);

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

    const lastTelemetrySentRef = useRef(0);
    const handleWebcamAnalysisUpdate = useCallback((data: any) => {
        setWebcamError(null);
        setEyeContactScore(typeof data.attentionScore === "number" ? data.attentionScore : null);
        setCheatingRisk(prev => prev === "High" ? "High" : (data.readingSuspicion ? "High" : "Low"));

        // Post telemetry to backend in real time. Values are mapped from what
        // WebcamAnalyzer actually emits ("Excellent"/"Good"/..., "Centered"/
        // "Slight Tilt"/...). The old checks for "High" and "Unstable" never
        // matched, so eye contact was always LOW and stress always Low. A frame
        // without an attention score is skipped instead of recorded as 100.
        // The analyzer emits every second; sending each frame used the whole
        // per-user API budget and wrote 3,600 rows an hour. Send every 5 s.
        const now = Date.now();
        if (session?.id && typeof data.attentionScore === "number" && now - lastTelemetrySentRef.current >= 5000) {
            lastTelemetrySentRef.current = now;
            const eyeContact =
                data.eyeContact === "Excellent" ? "HIGH" : data.eyeContact === "Good" ? "MEDIUM" : "LOW";
            const stressLevel =
                data.headPosition === "Looking Sideways" || data.headPosition === "No Face" ? "Medium" : "Low";
            fetch("/api/integrity/telemetry", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    sessionId: session.id,
                    focusScore: Math.round(data.attentionScore),
                    stressLevel,
                    cheatingRisk: data.readingSuspicion ? "High" : "Low",
                    eyeContact,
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

    // Guards against the double-submission race between the 3s-silence auto
    // submit and the Submit button (the `evaluating` flag is set asynchronously).
    const isEvaluatingRef = useRef(false);
    // Guards against the timer effect closing the session twice (StrictMode/replay).
    const hasClosedRef = useRef(false);
    // Per-answer response times, so avgResponseTime is measured and not a literal.
    const questionShownAtRef = useRef<number>(Date.now());
    const responseTimesRef = useRef<number[]>([]);
    const [avgResponseTime, setAvgResponseTime] = useState(0);

    const recordResponseTime = () => {
        const seconds = Math.max(0, Math.round((Date.now() - questionShownAtRef.current) / 1000));
        responseTimesRef.current = [...responseTimesRef.current, seconds];
        const total = responseTimesRef.current.reduce((a, b) => a + b, 0);
        setAvgResponseTime(Math.round(total / responseTimesRef.current.length));
    };

    /**
     * Generates the recruiter report and, critically, calls /api/evaluation/decision
     * which is the only code path that flips the session to `completed`, writes the
     * hiringDecisions row and sends the completion email.
     */
    const finalizeInterview = async (finalSession: InterviewSession) => {
        setAiMood("Finalizing Unified Hiring Decision...");

        // The candidate-facing report and the hiring decision are independent,
        // so they run together instead of one after the other.
        const reportTask = (async () => {
            try {
                // The reporting route reads `history[].evaluation`; without it the model
                // is handed [null, null, ...] and reports on nothing.
                const historyWithEvaluations = finalSession.history.map((h, idx) => ({
                    ...h,
                    evaluation: allEvaluations[idx] ?? null,
                }));

                const rResponse = await fetch("/api/reporting", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        session: { ...finalSession, history: historyWithEvaluations },
                        scores: allEvaluations,
                        telemetry: {
                            focus_score: eyeContactScore ?? 0,
                            cheating_risk: cheatingRisk === "High" ? 100 : 0,
                            stress_level: 20,
                        },
                    }),
                });
                const rData = await rResponse.json();
                if (rData.success) {
                    setRecruiterReport(rData.report);
                }
            } catch (reportErr) {
                console.error("Failed to generate recruiter report:", reportErr);
            }
        })();

        // /api/evaluation/decision is the only code that marks the session
        // completed, writes the hiring decision and sends the completion email.
        const decisionTask = (async () => {
            if (!organizationId || !candidateId) {
                console.error(
                    "[SESSION_NOT_COMPLETED] organizationId/candidateId missing - /api/evaluation/decision was skipped, so the session stays in_progress.",
                    { organizationId, candidateId }
                );
                return;
            }
            try {
                await fetch("/api/evaluation/decision", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        sessionId: finalSession.id,
                        organizationId,
                        candidateId,
                    }),
                });
            } catch (decErr) {
                console.error("Failed to generate unified decision:", decErr);
            }
        })();

        await Promise.all([reportTask, decisionTask]);
        setInterviewFinished(true);
        setAiMood("Interview completed successfully");
    };

    const evaluateAnswer = async (submittedAnswer?: string) => {
        if (isEvaluatingRef.current) return;
        const currentAnswer = typeof submittedAnswer === "string" ? submittedAnswer : answer;
        if (!questions[currentQuestion]) {
            setNotice("The next question is still being prepared. Please wait a moment.");
            return;
        }
        if (!currentAnswer || !blueprint || !session) {
            setNotice("Please provide an answer before submitting.");
            return;
        }
        setNotice(null);
        isEvaluatingRef.current = true;

        // 1. If we are already in the CLOSING state, wrapping up the interview
        if (session.state === InterviewState.CLOSING) {
            try {
                setEvaluating(true);
                setAiMood("Wrapping up interview...");
                const newHistory = [...session.history, { question: questions[currentQuestion], answer: currentAnswer, score: 10 }];
                const finalSession = { ...session, history: newHistory, state: InterviewState.CLOSING };
                setSession(finalSession);
                if (!hasClosedRef.current) {
                    hasClosedRef.current = true;
                    await finalizeInterview(finalSession);
                }
            } catch (err) {
                console.error("Error wrapping up closing state:", err);
            } finally {
                setEvaluating(false);
                isEvaluatingRef.current = false;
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
            
            // Memory agent update runs in the background alongside the next
            // question. The generator reads the stored memory snapshot plus the
            // evaluation just saved, so it does not need to wait for this, and
            // a memory failure no longer blocks the interview.
            const memoryTask = fetch("/api/memory/compress", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    previousState: session.candidate_memory,
                    latestQuestion: questions[currentQuestion],
                    latestAnswer: currentAnswer,
                    latestEvaluation: evaluation,
                    sessionId: session.id,
                }),
            })
                .then((r) => r.json())
                .then((memData) => (memData?.success ? memData.memory : session.candidate_memory))
                .catch((memErr) => {
                    console.error("Memory compression failed:", memErr);
                    return session.candidate_memory;
                });

            const updatedSession: InterviewSession = {
                ...session,
                question_count: session.question_count + 1,
                history: newHistory,
                candidate_performance_score: Math.min(100, Math.max(0, session.candidate_performance_score + (evaluation.technical_score - 5) * 4)),
            };

            recordResponseTime();

            if (evaluation.verification_question) {
                setAiMood("Verifying suspicious claim...");
                setSession({ ...updatedSession, candidate_memory: await memoryTask });
                setPendingNextQuestion({
                    question_text: evaluation.verification_question!,
                    question_type: "text",
                    coding_metadata: null,
                    current_state: updatedSession.state,
                });
                setPendingNextState(updatedSession.state);
                setHasEvaluatedCurrent(true);
            } else {
                setAiMood("Routing next question...");

                // Phase 3: Adaptive Orchestration
                const [qData, latestMemory] = await Promise.all([
                    fetch("/api/orchestration/next-question", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ session: updatedSession, blueprint }),
                    }).then((r) => r.json()),
                    memoryTask,
                ]);
                if (!qData.success) throw new Error(typeof qData.error === 'object' ? JSON.stringify(qData.error) : qData.error);

                const finalSession = { ...updatedSession, candidate_memory: latestMemory, state: qData.nextQuestion.current_state };
                setSession(finalSession);

                setPendingNextQuestion(qData.nextQuestion);
                setPendingNextState(qData.nextQuestion.current_state);
                setHasEvaluatedCurrent(true);
                setAiMood("Ready for next question");
            }
            setRetryAnswer(null);
        } catch (error: any) {
            const errorMsg = error instanceof Error ? error.message : (typeof error === 'object' ? JSON.stringify(error) : String(error));
            console.error("[EVALUATION_ERROR]", errorMsg);
            if (errorMsg.includes("ROOM_PAUSED")) {
                setRoomPaused(true);
            } else {
                // Keep the answer so the candidate does not lose it, and let them retry.
                setAnswer(currentAnswer);
                setRetryAnswer(currentAnswer);
                setFeedback("We could not score that answer (temporary service issue). Your answer has been kept — press Retry to submit it again.");
            }
        } finally {
            setEvaluating(false);
            isEvaluatingRef.current = false;
        }
    };

    const evaluateCode = async (submittedCode: string, language: string, executionResult: ExecutionResult | null) => {
        if (isEvaluatingRef.current) return;
        if (!blueprint || !session) {
            setNotice("The interview session is still loading. Please wait a moment and try again.");
            return;
        }
        setNotice(null);
        isEvaluatingRef.current = true;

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
                    problemStatement: currentCodingProblem?.description || questions[currentQuestion],
                    sessionId: session.id,
                    candidateId: candidateId
                }),
            });
            const evalData = await evalResponse.json();
            if (!evalData.success) throw new Error(typeof evalData.error === 'object' ? JSON.stringify(evalData.error) : evalData.error);
            const evaluation = evalData.evaluation;

            // /api/evaluation/code returns snake_case keys from the CodeReviewAgent
            // schema (overall_score / correctness_score / time_complexity_score / ...).
            const finalScoreVal = evaluation.overall_score ?? evaluation.score ?? evaluation.finalScore ?? 0;
            const correctnessScoreVal = evaluation.correctness_score ?? evaluation.correctnessScore ?? 0;
            const complexityScoreVal = evaluation.time_complexity_score ?? evaluation.complexity_score ?? evaluation.complexityScore ?? 0;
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
                    sessionId: session.id,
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
            recordResponseTime();

            setPendingNextQuestion(qData.nextQuestion);
            setPendingNextState(qData.nextQuestion.current_state);
            setHasEvaluatedCurrent(true);
            setAiMood("Ready for next question");
            if (finalSession.state === InterviewState.CLOSING) {
                setIsCodingMode(false); // Exit coding mode on closing
            }
        } catch (error: any) {
            const errorMsg = error instanceof Error ? error.message : (typeof error === 'object' ? JSON.stringify(error) : String(error));
            console.error("[CODE_EVALUATION_ERROR]", errorMsg);
            if (errorMsg.includes("ROOM_PAUSED")) {
                setRoomPaused(true);
            } else {
                setFeedback("Failed to evaluate code. Your code is still in the editor — please try submitting again.");
            }
        } finally {
            setEvaluating(false);
            isEvaluatingRef.current = false;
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
            await finalizeInterview(finalSession);
        } catch (err) {
            console.error("Error in forceCloseSession:", err);
            setInterviewFinished(true);
        }
    };

    const handleSilenceDetected = (finalPayload: string) => {
        setAnswer(finalPayload);
        evaluateAnswer(finalPayload);
    };

    const {
        isListening,
        transcript: liveTranscript,
        startListening,
        stopListening,
        telemetry,
        supported: voiceSupported,
        error: voiceError,
    } = useConversationalVoice(handleSilenceDetected);

    useEffect(() => {
        if (isListening && liveTranscript) {
            setAnswer(liveTranscript);
        }
    }, [liveTranscript, isListening]);

    useEffect(() => {
        setSpeechPace(telemetry.speechPace > 120 ? "Fast" : telemetry.speechPace > 60 ? "Normal" : "Slow");
        setVoiceConfidence(telemetry.voiceConfidenceScore > 80 ? "Strong" : telemetry.voiceConfidenceScore > 50 ? "Moderate" : "Nervous");
    }, [telemetry.speechPace, telemetry.voiceConfidenceScore]);

    const generateQuestions = async () => {
        if (!jobDescription) {
            setNotice("Please paste a job description before generating questions.");
            return;
        }
        setNotice(null);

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
            setRole(fetchedBlueprint.role_classification);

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
            setQuestionMeta([{
                question_type: qData.nextQuestion.question_type || "text",
                coding_metadata: qData.nextQuestion.coding_metadata ?? null,
            }]);
            setCurrentQuestion(0);
            setSession({ ...initialSession, state: qData.nextQuestion.current_state }); // Sync state
            persistIssuedQuestion(0, qData.nextQuestion);

        } catch (error: any) {
            console.error("Orchestration Error:", error);
            setFeedback("Failed to start orchestration: " + error.message);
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
            const nextIndex = questions.length;
            setQuestions(prev => [...prev, pendingNextQuestion.question_text]);
            setQuestionMeta(prev => {
                const copy = [...prev];
                copy[nextIndex] = {
                    question_type: pendingNextQuestion.question_type || "text",
                    coding_metadata: pendingNextQuestion.coding_metadata ?? null,
                };
                return copy;
            });
            setCurrentQuestion(nextIndex);
            persistIssuedQuestion(nextIndex, pendingNextQuestion);
            setPendingNextQuestion(null);
            setPendingNextState(null);
            setHasEvaluatedCurrent(false);
            setAnswer("");
            setFeedback("");
            setScore("");
            setRetryAnswer(null);
            // NOTE: the countdown is interview-level (room duration). It must never
            // be reset per question, or a long interview ends after one question.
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
    // Single interview-level countdown. It is only ever ticked down here; the
    // side effect of running out of time lives in its own effect below so React
    // cannot execute it twice from inside a state updater.
    const timerReady = timeLeft !== null;
    useEffect(() => {
        if (!timerReady || questions.length === 0 || interviewFinished) return;

        const timer = setInterval(() => {
            setTimeLeft((prev) => (prev === null ? null : Math.max(0, prev - 1)));
        }, 1000);

        return () => clearInterval(timer);
    }, [timerReady, questions.length, interviewFinished]);

    useEffect(() => {
        if (timeLeft !== 0) return;
        if (interviewFinished || hasClosedRef.current) return;
        if (questions.length === 0) return;
        hasClosedRef.current = true;
        forceCloseSession();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [timeLeft, interviewFinished, questions.length]);

    // Reads the question aloud and then opens the mic. Every step is guarded:
    // browsers without speechSynthesis, autoplay-blocked synthesis and utterance
    // errors all still hand control to the microphone via the fallback timer.
    useEffect(() => {
        const questionText = questions[currentQuestion];
        if (!questionText || sessionLoading || interviewFinished || roomPaused) return;

        questionShownAtRef.current = Date.now();

        let disposed = false;
        let handedOff = false;
        let startListeningTimer: ReturnType<typeof setTimeout> | null = null;
        let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

        const handOffToMic = () => {
            if (disposed || handedOff) return;
            handedOff = true;
            setIsSpeaking(false);
            if (fallbackTimer) clearTimeout(fallbackTimer);
            if (!isListening) startListening();
        };

        const style =
            interviewerStyles[interviewerMode as keyof typeof interviewerStyles] ??
            interviewerStyles.friendly;

        const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
        const canSpeak = !!synth && typeof window !== "undefined" && typeof window.SpeechSynthesisUtterance === "function";

        if (!canSpeak) {
            setVoicePlaybackNotice("Spoken questions aren't supported in this browser. The question is shown above — read it and answer by voice or by typing.");
            startListeningTimer = setTimeout(handOffToMic, 800);
            return () => {
                disposed = true;
                if (startListeningTimer) clearTimeout(startListeningTimer);
            };
        }

        // Safety net: if onend/onerror never fires (autoplay policy blocks synthesis
        // silently in several browsers) the interview must still continue.
        fallbackTimer = setTimeout(handOffToMic, 25000);

        try {
            synth.cancel();

            const speech = new window.SpeechSynthesisUtterance(questionText);
            speech.lang = "en-US";
            speech.rate = 1;
            speech.pitch = 1;

            speech.onstart = () => {
                if (!disposed) setIsSpeaking(true);
            };

            speech.onerror = () => {
                setVoicePlaybackNotice("We couldn't play the question audio. The question is shown above — you can answer by voice or by typing.");
                handOffToMic();
            };

            speech.onend = () => {
                if (disposed) return;
                setIsSpeaking(false);
                try {
                    const encouragement = new window.SpeechSynthesisUtterance(style.encouragement);
                    encouragement.lang = "en-US";
                    encouragement.onerror = () => handOffToMic();
                    encouragement.onend = () => {
                        if (disposed || handedOff) return;
                        startListeningTimer = setTimeout(handOffToMic, 1200);
                    };
                    synth.speak(encouragement);
                } catch {
                    handOffToMic();
                }
            };

            synth.speak(speech);
        } catch (speechErr) {
            console.error("Speech synthesis failed:", speechErr);
            setVoicePlaybackNotice("We couldn't play the question audio. The question is shown above — you can answer by voice or by typing.");
            handOffToMic();
        }

        return () => {
            disposed = true;
            setIsSpeaking(false);
            if (startListeningTimer) clearTimeout(startListeningTimer);
            if (fallbackTimer) clearTimeout(fallbackTimer);
            try { synth?.cancel(); } catch { /* ignore */ }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentQuestion, questions[currentQuestion], sessionLoading, interviewFinished, roomPaused]);

    // Periodically sync session state & telemetry to the database (every 5 seconds)
    useEffect(() => {
        if (!session || !session.id) return;

        const syncInterval = setInterval(async () => {
            try {
                const confidenceVal = voiceConfidence === "Strong" ? 90 : voiceConfidence === "Moderate" ? 70 : 40;
                
                const speakingSeconds = telemetry.speakingSeconds;
                const elapsedSeconds = interviewDurationSeconds > 0 && timeLeft !== null
                    ? Math.max(1, interviewDurationSeconds - timeLeft)
                    : Math.max(1, speakingSeconds);

                const telemetryPayload = {
                    overallConfidence: confidenceVal,
                    visualFocus: eyeContactScore ?? 0,
                    suspicionIndex: cheatingRisk === "High" ? 80 : 10,
                    phase: session.state,
                    question: questions[currentQuestion] || "Generate interview questions",
                    questionNumber: currentQuestion + 1,
                    difficulty: difficulty,
                    timeLeft: timeLeft ?? 0,
                    isSpeaking: isSpeaking,
                    speechPace: speechPace,
                    energyLevel: energyLevel,
                    speechDuration: speakingSeconds,
                    tabSwitchCount: integrity.violations.tabSwitches,
                    copyPasteDetected: integrity.violations.copyAttempts + integrity.violations.pasteAttempts > 0,
                    isFullScreen: isFullScreen,
                    webcamStatus: eyeContactScore !== null ? "active" : "inactive",
                    micStatus: isListening ? "active" : "inactive",
                    networkQuality: typeof navigator !== "undefined" && navigator.onLine === false ? "Offline" : "Online",
                    faceDetection: eyeContactScore !== null && eyeContactScore > 0 ? "Success" : "Failed",
                    multipleFaces: false,
                    speakingTime: speakingSeconds,
                    silencePercent: Math.max(0, Math.min(100, 100 - Math.round((speakingSeconds / elapsedSeconds) * 100))),
                    avgResponseTime: avgResponseTime,
                    transcript: session.history.map(h => [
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
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [session?.id, session?.state, session?.history, voiceConfidence, eyeContactScore, cheatingRisk, questions, currentQuestion, difficulty, timeLeft, isSpeaking, isListening, speechPace, energyLevel, isFullScreen, avgResponseTime, integrity.violations, telemetry.speakingSeconds]);

    // Proctoring is driven entirely by useAssessmentIntegrity above. A second,
    // duplicate listener set used to live here, which double-counted every
    // violation (one right-click = two violations).
    const violationCount =
        integrity.violations.fullscreenExits +
        integrity.violations.tabSwitches +
        integrity.violations.copyAttempts +
        integrity.violations.pasteAttempts +
        integrity.violations.cutAttempts +
        integrity.violations.rightClickAttempts;

    if (roomPaused) {
        return (
            <div className="min-h-screen bg-brand-bg flex items-center justify-center p-6 text-brand-fg flex-col space-y-4">
                <div className="p-4 bg-yellow-500/20 rounded-full">
                    <ShieldCheck size={48} className="text-yellow-500" />
                </div>
                <h1 className="text-2xl font-bold">Interview Paused</h1>
                <p className="text-sm font-medium opacity-50 text-center max-w-md">
                    The recruiter has temporarily paused this interview room. <br />
                    Please wait here, the session will resume automatically when unpaused.
                </p>
                <button 
                    onClick={() => window.location.reload()}
                    className="mt-4 px-6 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-bold transition">
                    Check Status
                </button>
            </div>
        );
    }

    if (sessionLoadError) {
        return (
            <div className="min-h-screen bg-brand-bg flex items-center justify-center p-6 text-brand-fg flex-col space-y-4">
                <div className="p-4 bg-red-500/20 rounded-full">
                    <ShieldCheck size={48} className="text-red-400" />
                </div>
                <h1 className="text-2xl font-bold">We couldn&apos;t start your interview</h1>
                <p className="text-sm font-medium opacity-50 text-center max-w-md">
                    {sessionLoadError}
                </p>
                <button
                    onClick={() => window.location.reload()}
                    className="mt-4 px-6 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-bold transition">
                    Try Again
                </button>
            </div>
        );
    }

    if (sessionLoading) {
        return (
            <div className="min-h-screen bg-brand-bg flex items-center justify-center p-6 text-brand-fg flex-col space-y-4">
                <Loader2 size={32} className="animate-spin text-accent-green" />
                <p className="text-sm font-medium opacity-50">Initializing AI Interview...</p>
            </div>
        );
    }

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

                        {recruiterReport && (
                            <div className="mt-8 text-left rounded-3xl glass-panel bg-brand-bg/40 border border-accent-green/10 p-6 space-y-3">
                                <p className="text-xs font-bold uppercase tracking-wider text-brand-fg/70">Executive Summary</p>
                                <p className="text-sm text-brand-fg/80 leading-relaxed whitespace-pre-wrap">
                                    {recruiterReport.executive_summary || "No summary was generated for this interview."}
                                </p>
                                {recruiterReport.risk_assessment && (
                                    <p className="text-xs text-brand-fg/60 leading-relaxed">
                                        <span className="font-bold uppercase tracking-wider text-brand-fg/70">Risk: </span>
                                        {recruiterReport.risk_assessment}
                                    </p>
                                )}
                            </div>
                        )}

                        <div className="mt-8 text-left">
                            <RecruiterReportComponent
                                evaluations={allEvaluations}
                                candidateName={candidateName}
                                sessionId={sessionId}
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
                                candidateId={candidateId}
                                organizationId={organizationId}
                                sessionId={sessionId}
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
                                    {timeLeft === null
                                        ? "--:--"
                                        : `${Math.floor(timeLeft / 60)}:${String(timeLeft % 60).padStart(2, "0")}`}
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

                            {/* Inline status / permission messages (no blocking alerts in a
                                proctored fullscreen assessment) */}
                            {(notice || voicePlaybackNotice || voiceError || !voiceSupported || webcamError) && (
                                <div className="space-y-2">
                                    {notice && (
                                        <div className="rounded-2xl border border-accent-green/20 bg-accent-green/5 px-4 py-3 text-xs font-medium text-brand-fg/80">
                                            {notice}
                                        </div>
                                    )}
                                    {!voiceSupported && (
                                        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-xs font-medium text-amber-300">
                                            Voice answering isn&apos;t supported in this browser. Please type your answer in the box below.
                                        </div>
                                    )}
                                    {voiceSupported && voiceError && (
                                        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-xs font-medium text-amber-300">
                                            {voiceError}
                                        </div>
                                    )}
                                    {voicePlaybackNotice && (
                                        <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs font-medium text-brand-fg/70">
                                            {voicePlaybackNotice}
                                        </div>
                                    )}
                                    {webcamError && (
                                        <div className="rounded-2xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-xs font-medium text-red-300">
                                            {webcamError}
                                        </div>
                                    )}
                                </div>
                            )}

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
                                    {retryAnswer && !evaluating && (
                                        <button
                                            onClick={() => evaluateAnswer(retryAnswer)}
                                            className="rounded-full border border-amber-500/30 bg-amber-500/10 px-5 py-2 text-sm font-semibold text-amber-300 hover:bg-amber-500/20 transition-all"
                                        >
                                            Retry Submission
                                        </button>
                                    )}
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
                                        disabled={!questions[currentQuestion] || hasEvaluatedCurrent || currentQuestion < questions.length - 1 || evaluating}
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
                                    <h3 className="mt-2 text-2xl font-bold tracking-tight text-red-400 drop-shadow-[0_0_8px_rgba(248,113,113,0.5)]">{telemetry.hesitationCount}</h3>
                                </motion.div>
                            </div>

                            {/* AI Monitoring Stats */}
                            <div className="grid grid-cols-2 gap-4">
                                <StatCard title="Cheating Risk" value={cheatingRisk} />
                                <StatCard title="Tab Switches" value={integrity.violations.tabSwitches} />
                                <StatCard title="Eye Contact" value={eyeContactScore === null ? "--" : `${eyeContactScore}%`} />
                                <StatCard title="Warnings" value={violationCount} />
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
                                    onError={setWebcamError}
                                />
                            </div>

                            {isCodingMode && (
                                <div className="flex-1 mt-4 min-h-[400px]">
                                    <RuntimeErrorBoundary fallbackMessage="The code editor experienced a fatal crash. Click Try Again.">
                                        <CodeEditorPanel
                                            onTelemetryUpdate={handleTelemetryUpdate}
                                            onSubmit={evaluateCode}
                                            isEvaluating={evaluating}
                                            problemStatement={currentCodingProblem}
                                            questionText={questions[currentQuestion]}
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
