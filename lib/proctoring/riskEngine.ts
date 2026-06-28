import { db } from "../db/adapters/postgres";
import { assessmentIntegrityEvents, assessmentIntegritySummary, interviewSessions } from "../db/schema";
import { eq } from "drizzle-orm";

export interface RiskReport {
  score: number; // 0 to 100
  riskLevel: "Low" | "Medium" | "High";
  explanation: string;
  violations: Array<{
    type: string;
    count: number;
    basePenalty: number;
    repeatPenalty: number;
    totalPenalty: number;
  }>;
}

export class RiskEngine {
  /**
   * Recalculates the proctoring risk score based on logged events,
   * updates the database summary, and flags the session if needed.
   */
  static async recalculateRisk(sessionId: string, userId?: string): Promise<RiskReport> {
    if (!db) {
      return { score: 0, riskLevel: "Low", explanation: "Database not connected", violations: [] };
    }

    // 1. Fetch all proctoring events for the session
    const events = await db.select()
      .from(assessmentIntegrityEvents)
      .where(eq(assessmentIntegrityEvents.sessionId, sessionId));

    // Group events by eventType
    const eventGroups: Record<string, number> = {};
    for (const e of events) {
      eventGroups[e.eventType] = (eventGroups[e.eventType] || 0) + 1;
    }

    // Define weights
    const weights: Record<string, number> = {
      tab_switch: 15,
      fullscreen_exit: 20,
      copy_attempt: 15,
      paste_attempt: 15,
      cut_attempt: 15,
      blur: 10,
      focus_loss: 10,
      dev_tools_attempt: 25,
      context_menu: 5,
      right_click: 5,
      window_resize: 5,
      resize: 5
    };

    let totalRiskScore = 0;
    const violationsList: RiskReport["violations"] = [];

    // Calculate penalties with repeated violation multipliers
    for (const [eventType, count] of Object.entries(eventGroups)) {
      const baseWeight = weights[eventType] || 5;
      const basePenalty = baseWeight;
      
      // Repeated Violations: +5 points for each subsequent violation of the same type
      const repeatPenalty = count > 1 ? (count - 1) * 5 : 0;
      const totalPenalty = basePenalty * Math.min(1, count) + repeatPenalty;

      totalRiskScore += totalPenalty;

      violationsList.push({
        type: eventType,
        count,
        basePenalty,
        repeatPenalty,
        totalPenalty
      });
    }

    // Cap Risk Score at 100
    totalRiskScore = Math.min(100, totalRiskScore);

    // Determine Risk Level
    let riskLevel: "Low" | "Medium" | "High" = "Low";
    if (totalRiskScore >= 70) {
      riskLevel = "High";
    } else if (totalRiskScore >= 35) {
      riskLevel = "Medium";
    }

    // Generate Explanation
    let explanation = "No significant proctoring anomalies detected. Integrity remains clean.";
    if (totalRiskScore > 0) {
      const triggers = violationsList.map(v => `${v.count}x ${v.type.replace(/_/g, " ")}`);
      explanation = `Risk is ${riskLevel} (${totalRiskScore}/100) due to: ` + triggers.join(", ") + ".";
      if (riskLevel === "High") {
        explanation += " Critical thresholds exceeded; candidate session is flagged.";
      }
    }

    const report: RiskReport = {
      score: totalRiskScore,
      riskLevel,
      explanation,
      violations: violationsList
    };

    // 2. Map event counts to assessmentIntegritySummary columns
    const tabSwitches = (eventGroups["tab_switch"] || 0) + (eventGroups["visibilitychange"] || 0);
    const fullscreenExits = eventGroups["fullscreen_exit"] || 0;
    const copyAttempts = eventGroups["copy_attempt"] || 0;
    const pasteAttempts = eventGroups["paste_attempt"] || 0;
    // Calculate focus loss duration as focus_loss/blur count * 10 seconds (simplification)
    const focusLossEvents = (eventGroups["blur"] || 0) + (eventGroups["focus_loss"] || 0);
    const focusLossDuration = focusLossEvents * 10;

    // Integrity score in database is 100 - risk score
    const integrityScore = Math.max(0, 100 - totalRiskScore);

    // 3. Upsert into assessmentIntegritySummary
    const existing = await db.select()
      .from(assessmentIntegritySummary)
      .where(eq(assessmentIntegritySummary.sessionId, sessionId))
      .limit(1);

    if (existing.length > 0) {
      await db.update(assessmentIntegritySummary)
        .set({
          integrityScore,
          riskLevel,
          tabSwitches,
          fullscreenExits,
          copyAttempts,
          pasteAttempts,
          focusLossDuration,
          updatedAt: new Date()
        })
        .where(eq(assessmentIntegritySummary.sessionId, sessionId));
    } else {
      await db.insert(assessmentIntegritySummary).values({
        sessionId,
        userId: userId || null,
        integrityScore,
        riskLevel,
        tabSwitches,
        fullscreenExits,
        copyAttempts,
        pasteAttempts,
        focusLossDuration
      });
    }

    // 4. Update main interview_sessions integrityStatus
    if (riskLevel === "High") {
      await db.update(interviewSessions)
        .set({ integrityStatus: "FLAGGED" })
        .where(eq(interviewSessions.id, sessionId));
    }

    return report;
  }
}
