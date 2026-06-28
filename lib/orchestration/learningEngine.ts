import { db } from "@/lib/db/adapters/postgres";
import { feedbackCalibrationLogs, agentMemories, interviewSessions } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { createAuditLog } from "@/lib/auth/audit";

export class LearningEngine {
  /**
   * Records a recruiter manual override of agent scores, triggers calibration calculation,
   * and updates the long-term agent memory coefficients.
   */
  static async recordRecruiterOverride(
    sessionId: string,
    agentName: string,
    originalScore: number,
    overrideScore: number,
    reasoning: string
  ): Promise<boolean> {
    if (!db) return false;

    try {
      // 1. Insert override log
      await db.insert(feedbackCalibrationLogs).values({
        sessionId,
        agentName,
        originalScore,
        overrideScore,
        reasoning
      });

      // 2. Fetch session to get organizationId
      const [session] = await db.select().from(interviewSessions).where(eq(interviewSessions.id, sessionId)).limit(1);
      if (!session) return false;

      const orgId = session.organizationId;

      // 3. Fetch existing agent memory for this org/agent pair
      const memories = await db.select().from(agentMemories).where(
        and(
          eq(agentMemories.organizationId, orgId),
          eq(agentMemories.agentName, agentName)
        )
      ).limit(1);

      const existingMemory = memories[0];
      let memoryData: any = {};
      if (existingMemory && existingMemory.memoryData) {
        memoryData = existingMemory.memoryData;
      }

      // Compute learning adjustments:
      // delta = overrideScore - originalScore
      // newOffset = oldOffset + alpha * delta
      const alpha = 0.15; // learning rate
      const delta = overrideScore - originalScore;
      const oldOffset = memoryData.calibrationOffset ?? 0;
      const newOffset = oldOffset + (alpha * delta);

      // Record count of overrides to dynamically scale learning rate
      const totalOverrides = (memoryData.totalOverrides ?? 0) + 1;

      memoryData.calibrationOffset = Math.round(newOffset * 100) / 100;
      memoryData.totalOverrides = totalOverrides;
      memoryData.lastAdjustmentReason = reasoning;

      // 4. Save adjusted memory to DB
      if (existingMemory) {
        await db.update(agentMemories)
          .set({ memoryData, updatedAt: new Date() })
          .where(eq(agentMemories.id, existingMemory.id));
      } else {
        await db.insert(agentMemories).values({
          organizationId: orgId,
          agentName,
          memoryData
        });
      }

      // Attempt to resolve active user session for attribution
      let userId: string | null = null;
      let userEmail: string | null = null;
      try {
        const { createClient } = await import("@/utils/supabase/server");
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          userId = user.id;
          userEmail = user.email || null;
        }
      } catch {
        // Fallback for non-request contexts
      }

      // Log the score override
      await createAuditLog({
        userId,
        userEmail,
        organizationId: orgId,
        action: "score_override",
        targetType: "session",
        targetId: sessionId,
        severity: "warning",
        metadata: { agentName, originalScore, overrideScore, delta, reasoning }
      });

      // Log the memory update
      await createAuditLog({
        userId,
        userEmail,
        organizationId: orgId,
        action: "memory_update",
        targetType: "agent_memory",
        targetId: agentName,
        severity: "info",
        metadata: { agentName, calibrationOffset: memoryData.calibrationOffset }
      });

      console.log(`[LearningEngine]: Recalibrated Agent ${agentName} for Org ${orgId}. New Calibration Offset: ${memoryData.calibrationOffset}`);
      return true;
    } catch (err) {
      console.error("[LearningEngine Error]:", err);
      return false;
    }
  }

  /**
   * Applies long-term calibration overrides to a raw agent score.
   */
  static async getCalibratedScore(
    organizationId: string,
    agentName: string,
    rawScore: number
  ): Promise<number> {
    if (!db) return rawScore;

    try {
      const memories = await db.select().from(agentMemories).where(
        and(
          eq(agentMemories.organizationId, organizationId),
          eq(agentMemories.agentName, agentName)
        )
      ).limit(1);

      const existing = memories[0];
      if (existing && existing.memoryData) {
        const offset = (existing.memoryData as any).calibrationOffset ?? 0;
        return Math.max(0, Math.min(100, Math.round(rawScore + offset)));
      }
    } catch (err) {
      console.error("[LearningEngine Calibration Application Error]:", err);
    }
    return rawScore;
  }
}
