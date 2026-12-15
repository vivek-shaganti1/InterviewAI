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
import { eq, sql } from "drizzle-orm";

export interface TelemetryPayload {
  sessionId: string;
  focusScore?: number;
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
        // Stress is not measured; the column is required by the schema.
        stressLevel: "Not measured",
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
        // The client sends "right_click_attempt" and "focus_loss_duration";
        // only "right_click"/"focus_loss" were scored, so right clicks cost
        // nothing while every plain window blur cost 10 points (and a tab
        // switch already fires its own event). Blur is now a small penalty and
        // the time actually spent away is what is scored.
        case "right_click":
        case "right_click_attempt":
          penalty = 5;
          break;
        case "focus_loss":
          penalty = 2;
          break;
        case "focus_loss_duration": {
          const secs = Number((payload.metadata as any)?.durationSeconds) || 0;
          penalty = secs >= 30 ? 10 : secs >= 10 ? 5 : 0;
          break;
        }
      }

      if (penalty > 0) {
        const incTabSwitches = payload.eventType === "tab_switch" ? 1 : 0;
        const incFullscreenExits = payload.eventType === "fullscreen_exit" ? 1 : 0;
        const incCopyAttempts = payload.eventType === "copy_attempt" ? 1 : 0;
        const incPasteAttempts = payload.eventType === "paste_attempt" ? 1 : 0;
        // Seconds away from the interview, as reported by the duration event.
        const incFocusLoss = payload.eventType === "focus_loss_duration"
          ? Math.max(0, Math.round(Number((payload.metadata as any)?.durationSeconds) || 0))
          : 0;

        // Atomic upsert. This was previously SELECT -> compute -> UPDATE with no
        // transaction or row lock, so two proctoring events arriving together
        // both read the same integrity score and the second overwrote the
        // first: penalties were silently lost. All arithmetic now happens
        // inside a single statement, against the current row.
        const nextScore = sql`GREATEST(0, ${assessmentIntegritySummary.integrityScore} - ${penalty})`;
        const nextRisk = sql`CASE WHEN ${nextScore} >= 90 THEN 'Low' WHEN ${nextScore} >= 70 THEN 'Medium' ELSE 'High' END`;

        const initialScore = Math.max(0, 100 - penalty);
        const initialRisk = initialScore >= 90 ? "Low" : initialScore >= 70 ? "Medium" : "High";

        const [summary] = await db.insert(assessmentIntegritySummary)
          .values({
            sessionId: payload.sessionId,
            integrityScore: initialScore,
            riskLevel: initialRisk,
            tabSwitches: incTabSwitches,
            fullscreenExits: incFullscreenExits,
            copyAttempts: incCopyAttempts,
            pasteAttempts: incPasteAttempts,
            focusLossDuration: incFocusLoss
          })
          .onConflictDoUpdate({
            target: assessmentIntegritySummary.sessionId,
            set: {
              integrityScore: nextScore,
              riskLevel: nextRisk,
              tabSwitches: sql`${assessmentIntegritySummary.tabSwitches} + ${incTabSwitches}`,
              fullscreenExits: sql`${assessmentIntegritySummary.fullscreenExits} + ${incFullscreenExits}`,
              copyAttempts: sql`${assessmentIntegritySummary.copyAttempts} + ${incCopyAttempts}`,
              pasteAttempts: sql`${assessmentIntegritySummary.pasteAttempts} + ${incPasteAttempts}`,
              focusLossDuration: sql`${assessmentIntegritySummary.focusLossDuration} + ${incFocusLoss}`,
              updatedAt: new Date()
            }
          })
          .returning();

        // Propagate flagged status to main interview session if risk is high
        if (summary?.riskLevel === "High") {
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
