"use client";

import { useEffect, useState, useRef } from "react";
import toast from "react-hot-toast";
import { emitProctoringFlag } from "@/lib/proctoring/flagBus";

interface UseAssessmentIntegrityProps {
  sessionId: string;
  userId?: string | null;
}

export function useAssessmentIntegrity({ sessionId, userId }: UseAssessmentIntegrityProps) {
  const [score, setScore] = useState(100);
  const [riskLevel, setRiskLevel] = useState<"Low" | "Medium" | "High">("Low");
  const [fullscreenExits, setFullscreenExits] = useState(0);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [copyAttempts, setCopyAttempts] = useState(0);
  const [pasteAttempts, setPasteAttempts] = useState(0);
  const [cutAttempts, setCutAttempts] = useState(0);
  const [rightClickAttempts, setRightClickAttempts] = useState(0);
  const [focusLossDuration, setFocusLossDuration] = useState(0);

  const blurStartRef = useRef<number | null>(null);

  // Live counters. The summary endpoint does a full `.set(payload)` upsert, so a
  // stale snapshot would reset every other counter to 0 on each POST.
  const countersRef = useRef({
    score: 100,
    fullscreenExits: 0,
    tabSwitches: 0,
    copyAttempts: 0,
    pasteAttempts: 0,
    cutAttempts: 0,
    rightClickAttempts: 0,
    focusLossDuration: 0,
  });

  // Send Event helper
  const logIntegrityEvent = async (eventType: string, eventData: Record<string, any> = {}) => {
    try {
      await fetch("/api/integrity/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          userId,
          eventType,
          eventData,
        }),
      });
    } catch (err) {
      console.error("Failed to log integrity event:", err);
    }
  };

  // Update Summary helper
  const updateSummary = async (newSummary: {
    integrityScore: number;
    riskLevel: string;
    tabSwitches: number;
    fullscreenExits: number;
    copyAttempts: number;
    pasteAttempts: number;
    focusLossDuration: number;
  }) => {
    try {
      await fetch("/api/integrity/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          userId,
          ...newSummary,
        }),
      });
    } catch (err) {
      console.error("Failed to update summary:", err);
    }
  };

  // Calculate live risk level
  const getRiskLevel = (currentScore: number) => {
    if (currentScore >= 90) return "Low";
    if (currentScore >= 70) return "Medium";
    return "High";
  };

  useEffect(() => {
    if (!sessionId) return;

    // Record initial load
    logIntegrityEvent("entered_fullscreen", { message: "Candidate started workspace session" });

    const counters = countersRef.current;

    const applyPenalty = (
      penalty: number,
      updater: React.Dispatch<React.SetStateAction<number>>,
      key: Exclude<keyof typeof counters, "score">
    ) => {
      counters[key] = counters[key] + 1;
      counters.score = Math.max(0, Math.min(100, counters.score - penalty));
      const nextRisk = getRiskLevel(counters.score);

      updater(counters[key]);
      setScore(counters.score);
      setRiskLevel(nextRisk);

      // Every counter is sent from the live refs, so the upsert never wipes the
      // counters that did not change.
      updateSummary({
        integrityScore: counters.score,
        riskLevel: nextRisk,
        tabSwitches: counters.tabSwitches,
        fullscreenExits: counters.fullscreenExits,
        copyAttempts: counters.copyAttempts,
        pasteAttempts: counters.pasteAttempts,
        focusLossDuration: counters.focusLossDuration,
      });
    };

    const applyFocusLossPenalty = (durationSeconds: number) => {
      counters.focusLossDuration += durationSeconds;
      counters.score = Math.max(0, counters.score - 10);
      const nextRisk = getRiskLevel(counters.score);

      setFocusLossDuration(counters.focusLossDuration);
      setScore(counters.score);
      setRiskLevel(nextRisk);

      updateSummary({
        integrityScore: counters.score,
        riskLevel: nextRisk,
        tabSwitches: counters.tabSwitches,
        fullscreenExits: counters.fullscreenExits,
        copyAttempts: counters.copyAttempts,
        pasteAttempts: counters.pasteAttempts,
        focusLossDuration: counters.focusLossDuration,
      });
    };

    // Paste/copy/cut are only blocked inside the assessment surfaces. Fields such
    // as the candidate name/email inputs stay usable.
    const isProtectedTarget = () => {
      const activeEl = document.activeElement;
      if (!activeEl) return false;
      const id = activeEl.id || "";
      const nameAttr = activeEl.getAttribute("name") || "";
      if (
        id.includes("candidate-name") ||
        id.includes("candidate-email") ||
        id.includes("otp") ||
        nameAttr.includes("email") ||
        nameAttr.includes("name")
      ) {
        return false;
      }
      return (
        id === "answer-textarea" ||
        id.includes("coding-area") ||
        activeEl.classList.contains("answer-textarea") ||
        !!activeEl.closest?.(".monaco-editor")
      );
    };

    // Fullscreen exit handler
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        logIntegrityEvent("fullscreen_exit", { message: "Exited fullscreen layout mode" });
        // Ask the webcam component to keep a short clip around this moment.
        emitProctoringFlag("fullscreen_exit");
        applyPenalty(10, setFullscreenExits, "fullscreenExits");

        setFullscreenExits((exits) => {
          if (exits === 1) {
            toast.error("Warning (Violation #1): Fullscreen is mandatory. Please return to fullscreen immediately.", { duration: 5000 });
          } else if (exits === 2) {
            toast.error("Severe Warning (Violation #2): Persistent exits will result in your session being flagged.", { duration: 6000 });
          } else if (exits >= 3) {
            toast.error("Session Flagged (Violation #3): Your session has been flagged for recruiter review.", { duration: 8000 });
            // API call to set integrityStatus = FLAGGED
            fetch("/api/integrity/flag", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ sessionId, status: "FLAGGED" }),
            }).catch(console.error);
          }
          return exits;
        });
      } else {
        logIntegrityEvent("returned_fullscreen", { message: "Returned to fullscreen layout mode" });
      }
    };

    // Tab switches & focus loss
    const handleVisibilityChange = () => {
      if (document.hidden) {
        blurStartRef.current = Date.now();
        logIntegrityEvent("tab_switch", { action: "tab_hidden" });
        emitProctoringFlag("tab_switch");
        applyPenalty(5, setTabSwitches, "tabSwitches");
      } else {
        logIntegrityEvent("returned_tab", { action: "tab_visible" });
        if (blurStartRef.current) {
          const duration = Math.floor((Date.now() - blurStartRef.current) / 1000);
          if (duration > 10) {
            logIntegrityEvent("focus_loss_duration", { durationSeconds: duration });
            applyFocusLossPenalty(duration);
            toast.error(`Focus lost for ${duration}s. Penalty applied.`, { duration: 4000 });
          }
          blurStartRef.current = null;
        }
      }
    };

    const handleBlur = () => {
      blurStartRef.current = Date.now();
      logIntegrityEvent("focus_loss", { action: "window_blurred" });
    };

    const handleFocus = () => {
      if (blurStartRef.current) {
        const duration = Math.floor((Date.now() - blurStartRef.current) / 1000);
        if (duration > 10) {
          logIntegrityEvent("focus_loss_duration", { durationSeconds: duration });
          applyFocusLossPenalty(duration);
          toast.error(`Focus lost for ${duration}s. Penalty applied.`, { duration: 4000 });
        }
        blurStartRef.current = null;
      }
      logIntegrityEvent("focus_regained", { action: "window_focused" });
    };

    // Copy / Paste / Cut attempts
    const handleCopy = (e: ClipboardEvent) => {
      if (!isProtectedTarget()) return;
      e.preventDefault();
      logIntegrityEvent("copy_attempt", { selection: window.getSelection()?.toString().slice(0, 100) });
      applyPenalty(15, setCopyAttempts, "copyAttempts");
      toast.error("Copy operations are disabled during the assessment.", { duration: 3000 });
    };

    const handlePaste = (e: ClipboardEvent) => {
      if (!isProtectedTarget()) return;
      // Length only, never the pasted text itself.
      const pastedLength = e.clipboardData?.getData("text")?.length ?? 0;
      e.preventDefault();
      logIntegrityEvent("paste_attempt", { action: "paste_blocked", pastedLength });
      // Only a substantial paste is worth a video clip.
      if (pastedLength >= 40) emitProctoringFlag("paste_attempt", { pastedLength });
      applyPenalty(15, setPasteAttempts, "pasteAttempts");
      toast.error("Paste operations are disabled during the assessment.", { duration: 3000 });
    };

    const handleCut = (e: ClipboardEvent) => {
      if (!isProtectedTarget()) return;
      e.preventDefault();
      logIntegrityEvent("cut_attempt", { action: "cut_blocked" });
      applyPenalty(5, setCutAttempts, "cutAttempts");
      toast.error("Cut operations are disabled during the assessment.", { duration: 3000 });
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      logIntegrityEvent("right_click_attempt", { action: "context_menu_blocked" });
      applyPenalty(5, setRightClickAttempts, "rightClickAttempts");
      toast.error("Right-click menu is disabled during the assessment.", { duration: 3000 });
    };

    // Attach listeners
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);
    document.addEventListener("copy", handleCopy);
    document.addEventListener("paste", handlePaste);
    document.addEventListener("cut", handleCut);
    document.addEventListener("contextmenu", handleContextMenu);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("copy", handleCopy);
      document.removeEventListener("paste", handlePaste);
      document.removeEventListener("cut", handleCut);
      document.removeEventListener("contextmenu", handleContextMenu);
    };
  }, [sessionId, userId]);

  return {
    score,
    riskLevel,
    violations: {
      fullscreenExits,
      tabSwitches,
      copyAttempts,
      pasteAttempts,
      cutAttempts,
      rightClickAttempts,
      focusLossDuration,
    },
  };
}
