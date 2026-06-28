import { AgentRegistry } from "@/lib/orchestration/agentRegistry";
import { db } from "@/lib/db/adapters/postgres";
import { behavioralTelemetry } from "@/lib/db/schema";

export interface VisionTelemetryInput {
  sessionId: string;
  focusScore: number;
  eyeContact: "HIGH" | "MEDIUM" | "LOW";
  gazeStability: "STABLE" | "UNSTABLE";
  readingSuspicion: boolean;
  presenceScore: number; // 0-100
}

export async function runVisionAgent(input: VisionTelemetryInput): Promise<any> {
  return await AgentRegistry.runControlledTask("VisionEngine", async () => {
    // Determine overall attention score from parameters
    let attentionScore = input.focusScore;
    if (input.eyeContact === "LOW") attentionScore -= 15;
    if (input.gazeStability === "UNSTABLE") attentionScore -= 10;
    if (input.readingSuspicion) attentionScore -= 20;

    attentionScore = Math.max(0, Math.min(100, attentionScore));

    if (db) {
      try {
        await db.insert(behavioralTelemetry).values({
          sessionId: input.sessionId,
          focusScore: attentionScore,
          stressLevel: input.gazeStability === "UNSTABLE" ? "Medium" : "Low",
          cheatingRisk: input.readingSuspicion ? "High" : "Low",
          eyeContact: input.eyeContact,
          readingSuspicion: input.readingSuspicion
        });
      } catch (err) {
        console.error("Failed to insert vision telemetry:", err);
      }
    }

    return {
      attentionScore,
      focusScore: input.focusScore,
      eyeContact: input.eyeContact,
      readingSuspicion: input.readingSuspicion,
      presenceScore: input.presenceScore
    };
  });
}
