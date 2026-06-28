import { AgentRegistry } from "@/lib/orchestration/agentRegistry";
import { db } from "@/lib/db/adapters/postgres";
import { assessmentIntegritySummary } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export interface IntegrityInput {
  sessionId: string;
  tabSwitches: number;
  fullscreenExits: number;
  copyAttempts: number;
  pasteAttempts: number;
  focusLossDuration: number;
}

export async function runIntegrityAgent(input: IntegrityInput): Promise<any> {
  return await AgentRegistry.runControlledTask("IntegrityEngine", async () => {
    // Cumulative integrity calculation using strict multipliers
    const penalty = (input.tabSwitches * 5) + 
                    (input.fullscreenExits * 10) + 
                    (input.copyAttempts * 15) + 
                    (input.pasteAttempts * 15) + 
                    (Math.floor(input.focusLossDuration / 10) * 10);
                    
    const score = Math.max(0, 100 - penalty);
    const riskLevel = score >= 90 ? "Low" : score >= 70 ? "Medium" : "High";

    if (db) {
      try {
        const existing = await db.select().from(assessmentIntegritySummary)
          .where(eq(assessmentIntegritySummary.sessionId, input.sessionId)).limit(1);

        if (existing.length > 0) {
          await db.update(assessmentIntegritySummary).set({
            integrityScore: score,
            riskLevel,
            tabSwitches: input.tabSwitches,
            fullscreenExits: input.fullscreenExits,
            copyAttempts: input.copyAttempts,
            pasteAttempts: input.pasteAttempts,
            focusLossDuration: input.focusLossDuration,
            updatedAt: new Date()
          }).where(eq(assessmentIntegritySummary.sessionId, input.sessionId));
        } else {
          await db.insert(assessmentIntegritySummary).values({
            sessionId: input.sessionId,
            integrityScore: score,
            riskLevel,
            tabSwitches: input.tabSwitches,
            fullscreenExits: input.fullscreenExits,
            copyAttempts: input.copyAttempts,
            pasteAttempts: input.pasteAttempts,
            focusLossDuration: input.focusLossDuration
          });
        }
      } catch (err) {
        console.error("Failed to write proctoring integrity summary:", err);
      }
    }

    return {
      integrityScore: score,
      riskLevel,
      penaltyApplied: penalty
    };
  });
}
