import { AgentRegistry } from "@/lib/orchestration/agentRegistry";
import { ModelAbstractionLayer } from "@/lib/orchestration/modelAbstraction";

export interface GapAnalysisInput {
  candidateSkills: string[];
  jobSkills: string[];
}

export async function runGapAnalysisAgent(input: GapAnalysisInput): Promise<any> {
  return await AgentRegistry.runControlledTask("GapAnalysis", async () => {
    const messages = [
      {
        role: "system",
        content: `You are the GapAnalysis Agent. Compare the candidate's skills against the required job skills. Identify matched skills, missing skills, focus areas, and potential technical risk areas. Return strictly a JSON object matching this schema:
        {
          "matchedSkills": ["React", "CSS"],
          "missingSkills": ["Docker", "Kubernetes"],
          "focusAreas": ["Frontend performance tuning", "State management"],
          "riskAreas": ["No experience listed with containerization frameworks"]
        }
        Do not wrap in markdown.`
      },
      {
        role: "user",
        content: `CANDIDATE SKILLS: ${JSON.stringify(input.candidateSkills)}
                  JOB REQUIRED SKILLS: ${JSON.stringify(input.jobSkills)}`
      }
    ];

    const responseText = await ModelAbstractionLayer.executeCompletion(messages, {
      responseFormat: "json_object"
    });

    try {
      return JSON.parse(responseText);
    } catch (err) {
      console.error("GapAnalysis JSON parsing error:", err);
      // Fallback
      return {
        matchedSkills: input.candidateSkills.filter(s => input.jobSkills.includes(s)),
        missingSkills: input.jobSkills.filter(s => !input.candidateSkills.includes(s)),
        focusAreas: ["General technical alignment"],
        riskAreas: []
      };
    }
  });
}
