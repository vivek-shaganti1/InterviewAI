// In-page bus that lets non-camera proctoring signals (tab switch, fullscreen
// exit, paste attempts — detected in useAssessmentIntegrity) ask the webcam
// component to save a clip, without the two being wired through the page.

import type { ClipTriggerType } from "./clipConfig";

const EVENT_NAME = "interviewai:proctoring-flag";

export interface ProctoringFlagDetail {
  type: ClipTriggerType;
  at: number;
  detail?: Record<string, unknown>;
}

export function emitProctoringFlag(type: ClipTriggerType, detail?: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<ProctoringFlagDetail>(EVENT_NAME, { detail: { type, at: Date.now(), detail } })
  );
}

export function onProctoringFlag(handler: (flag: ProctoringFlagDetail) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const listener = (e: Event) => {
    const d = (e as CustomEvent<ProctoringFlagDetail>).detail;
    if (d && typeof d.type === "string") handler(d);
  };
  window.addEventListener(EVENT_NAME, listener);
  return () => window.removeEventListener(EVENT_NAME, listener);
}
