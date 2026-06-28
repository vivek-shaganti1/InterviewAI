import { db } from "@/lib/db/adapters/postgres";
import { 
  behavioralTelemetry, 
  replayEvents, 
  evaluationReports, 
  codingReviews, 
  codingAttempts,
  assessmentIntegritySummary,
  interviewSessions
} from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export interface TelemetryPayload {
  sessionId: string;
  focusScore?: number;
  stressLevel?: string;
  cheatingRisk?: string;
  eyeContact?: string;
  readingSuspicion?: boolean;
}

export interface ReplayEventPayload {
  sessionId: string;
  eventType: string; // 'tab_switch' | 'fullscreen_exit' | 'copy_attempt' | 'paste_attempt' | 'right_click' | 'focus_loss' | 'answer_submit' | 'code_execute'
  metadata?: any;
}

export class InterviewIntelligenceBus {
  /**
   * Publishes client telemetry, updates DB and integrity summaries.
   */
  static async publishTelemetry(payload: TelemetryPayload) {
    if (!db) return;
    try {
      await db.insert(behavioralTelemetry).values({
        sessionId: payload.sessionId,
        focusScore: payload.focusScore ?? 100,
        stressLevel: payload.stressLevel ?? "LOW",
        cheatingRisk: payload.cheatingRisk ?? "NONE",
        eyeContact: payload.eyeContact ?? "HIGH",
        readingSuspicion: payload.readingSuspicion ?? false
      });
    } catch (err) {
      console.error("[Bus Telemetry Publish Error]:", err);
    }
  }

  /**
   * Publishes proctoring/flow events, updates cumulative integrity score, writes logs.
   */
  static async publishEvent(payload: ReplayEventPayload) {
    if (!db) return;
    try {
      const eventTimestamp = Date.now();
      
      // Save replay event
      await db.insert(replayEvents).values({
        sessionId: payload.sessionId,
        eventType: payload.eventType,
        eventTimestamp: Math.round(eventTimestamp),
        metadata: payload.metadata || {}
      });

      // Calculate integrity score delta if it's a security warning/event
      let penalty = 0;
      switch (payload.eventType) {
        case "tab_switch":
          penalty = 5;
          break;
        case "fullscreen_exit":
          penalty = 10;
          break;
        case "copy_attempt":
          penalty = 15;
          break;
        case "paste_attempt":
          penalty = 15;
          break;
        case "right_click":
          penalty = 5;
          break;
        case "focus_loss":
          penalty = 10;
          break;
      }

      if (penalty > 0) {
        // Fetch or create integrity summary
        const existing = await db.select().from(assessmentIntegritySummary)
          .where(eq(assessmentIntegritySummary.sessionId, payload.sessionId)).limit(1);
        
        let newScore = 100;
        let tabSwitches = 0;
        let fullscreenExits = 0;
        let copyAttempts = 0;
        let pasteAttempts = 0;
        let focusLossDuration = 0;

        if (existing.length > 0) {
          const s = existing[0];
          tabSwitches = s.tabSwitches + (payload.eventType === "tab_switch" ? 1 : 0);
          fullscreenExits = s.fullscreenExits + (payload.eventType === "fullscreen_exit" ? 1 : 0);
          copyAttempts = s.copyAttempts + (payload.eventType === "copy_attempt" ? 1 : 0);
          pasteAttempts = s.pasteAttempts + (payload.eventType === "paste_attempt" ? 1 : 0);
          focusLossDuration = s.focusLossDuration + (payload.eventType === "focus_loss" ? 10 : 0);
          newScore = Math.max(0, s.integrityScore - penalty);
        } else {
          tabSwitches = payload.eventType === "tab_switch" ? 1 : 0;
          fullscreenExits = payload.eventType === "fullscreen_exit" ? 1 : 0;
          copyAttempts = payload.eventType === "copy_attempt" ? 1 : 0;
          pasteAttempts = payload.eventType === "paste_attempt" ? 1 : 0;
          focusLossDuration = payload.eventType === "focus_loss" ? 10 : 0;
          newScore = Math.max(0, 100 - penalty);
        }

        const riskLevel = newScore >= 90 ? "Low" : newScore >= 70 ? "Medium" : "High";

        if (existing.length > 0) {
          await db.update(assessmentIntegritySummary)
            .set({
              integrityScore: newScore,
              riskLevel,
              tabSwitches,
              fullscreenExits,
              copyAttempts,
              pasteAttempts,
              focusLossDuration,
              updatedAt: new Date()
            })
            .where(eq(assessmentIntegritySummary.sessionId, payload.sessionId));
        } else {
          await db.insert(assessmentIntegritySummary).values({
            sessionId: payload.sessionId,
            integrityScore: newScore,
            riskLevel,
            tabSwitches,
            fullscreenExits,
            copyAttempts,
            pasteAttempts,
            focusLossDuration
          });
        }

        // Propagate flagged status to main interview session if risk is high
        if (riskLevel === "High") {
          await db.update(interviewSessions)
            .set({ integrityStatus: "FLAGGED" })
            .where(eq(interviewSessions.id, payload.sessionId));
        }
      }
    } catch (err) {
      console.error("[Bus Event Publish Error]:", err);
    }
  }
}
