import { AgentRegistry } from "@/lib/orchestration/agentRegistry";

export async function runAdaptiveDifficultyAgent(history: any[]): Promise<"Easy" | "Medium" | "Hard"> {
  return await AgentRegistry.runControlledTask("AdaptiveDifficulty", async () => {
    if (history.length === 0) return "Medium";
    
    const lastScore = history[history.length - 1]?.score ?? 7;
    
    if (lastScore >= 8) {
      return "Hard";
    }
    if (lastScore < 5) {
      return "Easy";
    }
    return "Medium";
  });
}
