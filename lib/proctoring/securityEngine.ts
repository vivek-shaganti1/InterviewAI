import { db } from "../db/adapters/postgres";
import { assessmentIntegrityEvents } from "../db/schema";
import { RiskEngine } from "./riskEngine";

export interface SecurityEventPayload {
  sessionId: string;
  userId?: string;
  eventType: string;
  eventData?: any;
}

export interface SecurityEventResult {
  eventType: string;
  severity: "Low" | "Medium" | "High" | "Critical";
  evidence: string;
  timestamp: string;
}

export class SecurityEngine {
  /**
   * Translates raw client proctoring events, categorizes severity, logs to DB,
   * and triggers risk re-calculation.
   */
  static async logEvent(payload: SecurityEventPayload): Promise<SecurityEventResult> {
    const { sessionId, userId, eventType, eventData = {} } = payload;
    const timestamp = new Date().toISOString();

    let severity: "Low" | "Medium" | "High" | "Critical" = "Low";
    let evidence = "Integrity event recorded";

    switch (eventType) {
      case "visibilitychange":
        const state = eventData.state || "hidden";
        severity = state === "hidden" ? "High" : "Low";
        evidence = state === "hidden" ? "Candidate switched away from the browser tab (tab hidden)." : "Candidate returned to the tab.";
        break;

      case "fullscreenchange":
        const isFullscreen = !!eventData.isFullscreen;
        severity = isFullscreen ? "Low" : "High";
        evidence = isFullscreen ? "Candidate entered fullscreen mode." : "Candidate exited fullscreen mode.";
        break;

      case "blur":
        severity = "High";
        evidence = "Browser window lost focus (candidate navigated to another window/app).";
        break;

      case "focus":
        severity = "Low";
        evidence = "Browser window regained focus.";
        break;

      case "window_resize":
      case "resize":
        severity = "Medium";
        const width = eventData.width || "unknown";
        const height = eventData.height || "unknown";
        evidence = `Window size changed to ${width}x${height}px.`;
        break;

      case "tab_switch":
        severity = "High";
        evidence = "Tab switch detected (candidate switched tabs).";
        break;

      case "copy_attempt":
      case "copy":
        severity = "High";
        evidence = `Copy attempt detected on text: "${(eventData.text || "").substring(0, 30)}..."`;
        break;

      case "paste_attempt":
      case "paste":
        severity = "High";
        evidence = "Paste attempt detected into the editor.";
        break;

      case "cut_attempt":
      case "cut":
        severity = "High";
        evidence = "Cut attempt detected from the editor.";
        break;

      case "context_menu":
      case "right_click":
        severity = "Medium";
        evidence = "Right click / Context menu attempt detected and blocked.";
        break;

      case "dev_tools_attempt":
      case "developer_tools":
        severity = "Critical";
        evidence = "Developer Tools access attempt detected (F12, inspect element key sequence, or inspect trigger).";
        break;

      default:
        severity = "Low";
        evidence = `Custom security event: ${eventType}.`;
        break;
    }

    const result: SecurityEventResult = {
      eventType,
      severity,
      evidence,
      timestamp
    };

    if (db) {
      try {
        // 1. Insert event to database
        await db.insert(assessmentIntegrityEvents).values({
          userId: userId || null,
          sessionId,
          eventType,
          eventData: {
            severity,
            evidence,
            timestamp,
            ...eventData
          }
        });

        // 2. Trigger risk calculation and update summary
        await RiskEngine.recalculateRisk(sessionId, userId);
      } catch (err) {
        console.error("Failed to log integrity event to DB:", err);
      }
    }

    return result;
  }
}
