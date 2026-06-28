import { AgentRegistry } from "@/lib/orchestration/agentRegistry";
import { ModelAbstractionLayer } from "@/lib/orchestration/modelAbstraction";
import { z } from "zod";

export interface SpeechAnalysisInput {
  transcript: string;
  durationSeconds: number;
  fillerCount: number;
  wordsPerMinute: number;
}

export const SpeechAnalysisResultSchema = z.object({
  communication_quality_score: z.number().min(0).max(100),
  speaking_pace: z.string(), // e.g. "Normal", "Too Fast", "Hesitant"
  hesitation_score: z.number().min(0).max(100), // 0 is perfect, 100 is heavy stuttering
  filler_words_density: z.string(), // e.g. "Low", "Moderate", "High"
  confidence_score: z.number().min(0).max(100),
  feedback: z.string(),
  communication_strengths: z.array(z.string()),
  communication_weaknesses: z.array(z.string())
});

export type SpeechAnalysisResult = z.infer<typeof SpeechAnalysisResultSchema>;

export async function runSpeechAnalysisAgent(input: SpeechAnalysisInput): Promise<SpeechAnalysisResult> {
  return await AgentRegistry.runControlledTask("CommunicationEngine", async () => {
    const SYSTEM_PROMPT = `You are an expert Speech & Communication Analysis Agent (CommunicationEngine).
    Analyze the provided transcript segment and candidate speaking metrics (words per minute, filler counts).
    Deduce their speech pace, filler word density, hesitation level, and overall communication quality score (0-100).
    Filter words: um, uh, like, actually, basically, literally, you know.

    Output strictly JSON matching the required schema. No markdown wrapping.
    `;

    const userPrompt = `
    TRANSCRIPT:
    "${input.transcript}"

    METRICS:
    Duration: ${input.durationSeconds} seconds
    Filler count: ${input.fillerCount}
    Words per minute: ${input.wordsPerMinute}
    `;

    try {
      const responseText = await ModelAbstractionLayer.executeCompletion([
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt }
      ], { responseFormat: "json_object" });

      const data = JSON.parse(responseText);
      return SpeechAnalysisResultSchema.parse(data);
    } catch (error) {
      console.error("SpeechAnalysisAgent execution failed, returning fallback:", error);
      const density = input.fillerCount > 5 ? "High" : input.fillerCount > 2 ? "Moderate" : "Low";
      const quality = Math.max(0, 100 - (input.fillerCount * 5));
      return {
        communication_quality_score: quality,
        speaking_pace: input.wordsPerMinute > 150 ? "Fast" : input.wordsPerMinute < 90 ? "Slow" : "Normal",
        hesitation_score: input.fillerCount * 8,
        filler_words_density: density,
        confidence_score: Math.max(0, 100 - (input.fillerCount * 10)),
        feedback: "Calculated based on standard transcript word indicators.",
        communication_strengths: ["Speaks at an appropriate cadence"],
        communication_weaknesses: input.fillerCount > 4 ? ["Use of filler words reduces clarity"] : []
      };
    }
  });
}
