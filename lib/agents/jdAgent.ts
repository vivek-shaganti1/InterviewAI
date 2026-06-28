import { AgentRegistry } from "@/lib/orchestration/agentRegistry";
import { ModelAbstractionLayer } from "@/lib/orchestration/modelAbstraction";
import { db } from "@/lib/db/adapters/postgres";
import { jobKnowledgeGraphs } from "@/lib/db/schema";

export async function parseJobDescriptionIntelligence(
  organizationId: string,
  jobDescription: string,
  roleClassification: string
): Promise<any> {
  return await AgentRegistry.runControlledTask("JDIntelligence", async () => {
    const messages = [
      {
        role: "system",
        content: `You are the JDIntelligence Agent. Parse the target job description (JD) and extract the required technical and soft skills (as a string array). Return strictly a JSON object matching this schema:
        {
          "skills": ["TypeScript", "PostgreSQL", "System Design", ...]
        }
        Do not wrap in markdown.`
      },
      {
        role: "user",
        content: `JOB DESCRIPTION:\n${jobDescription}`
      }
    ];

    const responseText = await ModelAbstractionLayer.executeCompletion(messages, {
      responseFormat: "json_object"
    });

    let parsed = { skills: [] };
    try {
      parsed = JSON.parse(responseText);
    } catch (err) {
      console.error("JDIntelligence JSON parsing error:", err);
    }

    if (db) {
      try {
        await db.insert(jobKnowledgeGraphs).values({
          organizationId,
          jobDescription,
          roleClassification,
          skills: parsed.skills
        });
      } catch (dbErr) {
        console.error("Failed to insert job knowledge graph:", dbErr);
      }
    }

    return parsed;
  });
}
