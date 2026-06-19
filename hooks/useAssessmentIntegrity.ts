"use client";

import { useEffect, useState, useRef } from "react";
import toast from "react-hot-toast";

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

    // State refs to allow listeners to access fresh states without recreation
    const stateRef = {
      score,
      fullscreenExits,
      tabSwitches,
      copyAttempts,
      pasteAttempts,
      cutAttempts,
      rightClickAttempts,
      focusLossDuration,
    };

    const applyPenalty = (
      penalty: number,
      updater: React.Dispatch<React.SetStateAction<number>>,
      key: keyof typeof stateRef
    ) => {
      updater((prevVal) => {
        const nextVal = prevVal + 1;
        setScore((prevScore) => {
          const nextScore = Math.max(0, Math.min(100, prevScore - penalty));
          const nextRisk = getRiskLevel(nextScore);
          setRiskLevel(nextRisk);

          // Update summary backend
          const updatedSummary = {
            integrityScore: nextScore,
            riskLevel: nextRisk,
            tabSwitches: key === "tabSwitches" ? nextVal : stateRef.tabSwitches,
            fullscreenExits: key === "fullscreenExits" ? nextVal : stateRef.fullscreenExits,
            copyAttempts: key === "copyAttempts" ? nextVal : stateRef.copyAttempts,
            pasteAttempts: key === "pasteAttempts" ? nextVal : stateRef.pasteAttempts,
            focusLossDuration: key === "focusLossDuration" ? stateRef.focusLossDuration + penalty : stateRef.focusLossDuration,
          };
          updateSummary(updatedSummary);

          return nextScore;
        });
        return nextVal;
      });
    };

    // Fullscreen exit handler
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        logIntegrityEvent("fullscreen_exit", { message: "Exited fullscreen layout mode" });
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
        applyPenalty(5, setTabSwitches, "tabSwitches");
      } else {
        logIntegrityEvent("returned_tab", { action: "tab_visible" });
        if (blurStartRef.current) {
          const duration = Math.floor((Date.now() - blurStartRef.current) / 1000);
          if (duration > 10) {
            logIntegrityEvent("focus_loss_duration", { durationSeconds: duration });
            setFocusLossDuration((prev) => prev + duration);
            setScore((prevScore) => {
              const nextScore = Math.max(0, prevScore - 10);
              const nextRisk = getRiskLevel(nextScore);
              setRiskLevel(nextRisk);
              return nextScore;
            });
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
          setFocusLossDuration((prev) => prev + duration);
          setScore((prevScore) => {
            const nextScore = Math.max(0, prevScore - 10);
            setRiskLevel(getRiskLevel(nextScore));
            return nextScore;
          });
          toast.error(`Focus lost for ${duration}s. Penalty applied.`, { duration: 4000 });
        }
        blurStartRef.current = null;
      }
      logIntegrityEvent("focus_regained", { action: "window_focused" });
    };

    // Copy / Paste / Cut attempts
    const handleCopy = (e: ClipboardEvent) => {
      logIntegrityEvent("copy_attempt", { selection: window.getSelection()?.toString().slice(0, 100) });
      applyPenalty(15, setCopyAttempts, "copyAttempts");
      toast.error("Copy operations are disabled during the assessment.", { duration: 3000 });
    };

    const handlePaste = (e: ClipboardEvent) => {
      logIntegrityEvent("paste_attempt", { action: "paste_blocked" });
      applyPenalty(15, setPasteAttempts, "pasteAttempts");
      toast.error("Paste operations are disabled during the assessment.", { duration: 3000 });
    };

    const handleCut = (e: ClipboardEvent) => {
      logIntegrityEvent("cut_attempt", { action: "cut_blocked" });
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
