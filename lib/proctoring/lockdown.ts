import { db } from "../db/adapters/postgres";
import { assessmentIntegrityEvents, interviewSessions } from "../db/schema";
import { eq } from "drizzle-orm";

export interface LockdownStatus {
  action: "none" | "escalate" | "lockdown";
  violationCount: number;
  message: string;
}

export class LockdownEngine {
  private static ESCALATION_THRESHOLD = 3;
  private static LOCKDOWN_THRESHOLD = 10;

  /**
   * Checks the number of violations in a session and determines if lockdown or escalation is triggered.
   */
  static async checkLockdownStatus(sessionId: string): Promise<LockdownStatus> {
    if (!db) {
      return { action: "none", violationCount: 0, message: "Database not connected" };
    }

    // 1. Query all security/integrity events for the session
    const events = await db.select()
      .from(assessmentIntegrityEvents)
      .where(eq(assessmentIntegrityEvents.sessionId, sessionId));

    // We filter for actual security violations (excluding low-severity focus entries or entries that are positive focus events)
    // Common violation event types: tab_switch, fullscreen_exit, copy_attempt, paste_attempt, cut_attempt, dev_tools_attempt, blur, focus_loss
    const violations = events.filter(e => {
      const data = e.eventData as any;
      const severity = data?.severity || "Low";
      return severity === "High" || severity === "Critical" || severity === "Medium";
    });

    const violationCount = violations.length;

    if (violationCount >= this.LOCKDOWN_THRESHOLD) {
      // Propagate locked down status to session
      await db.update(interviewSessions)
        .set({ integrityStatus: "FLAGGED" })
        .where(eq(interviewSessions.id, sessionId));

      return {
        action: "lockdown",
        violationCount,
        message: "Assessment locked down. Repeated integrity violations detected. Recruiter manual review is required to proceed."
      };
    }

    if (violationCount >= this.ESCALATION_THRESHOLD) {
      return {
        action: "escalate",
        violationCount,
        message: "Integrity Escalation: Multiple focus loss or copy-paste events recorded. Future violations will trigger immediate lockout."
      };
    }

    return {
      action: "none",
      violationCount,
      message: "Proctoring checks clear. Candidates are permitted to continue."
    };
  }

  /**
   * Returns client-side JavaScript rules payload for coding round lockdown.
   */
  static getLockdownRules() {
    return {
      forceFullscreen: true,
      disablePaste: true,
      disableCut: true,
      disableCopy: true,
      disableContextMenu: true,
      allowedKeycodes: [
        // Standard code keycodes, block special combinations like F12 (123)
        123 // F12 key (dev tools)
      ]
    };
  }
}
