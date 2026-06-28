import { AgentRegistry } from "@/lib/orchestration/agentRegistry";
import { ModelAbstractionLayer } from "@/lib/orchestration/modelAbstraction";
import { db } from "@/lib/db/adapters/postgres";
import { candidateKnowledgeGraphs } from "@/lib/db/schema";

export async function parseResumeIntelligence(candidateId: string, resumeText: string): Promise<any> {
  return await AgentRegistry.runControlledTask("ResumeIntelligence", async () => {
    const messages = [
      {
        role: "system",
        content: `You are the ResumeIntelligence Agent. Parse the candidate's resume and extract their skills (as a string array), professional experience projects (as an array of objects), and education milestones. Return strictly a JSON object matching this schema:
        {
          "skills": ["Python", "React", ...],
          "experience": [{"title": "Software Engineer", "company": "Tech Corp", "highlights": ["Optimized DB performance"]}],
          "education": [{"degree": "B.S. Computer Science", "school": "University"}]
        }
        Do not wrap in markdown.`
      },
      {
        role: "user",
        content: `RESUME TEXT:\n${resumeText}`
      }
    ];

    const responseText = await ModelAbstractionLayer.executeCompletion(messages, {
      responseFormat: "json_object"
    });
    
    let parsed = { skills: [], experience: [], education: [] };
    try {
      parsed = JSON.parse(responseText);
    } catch (err) {
      console.error("ResumeIntelligence JSON parsing error:", err);
    }

    if (db) {
      try {
        await db.insert(candidateKnowledgeGraphs).values({
          candidateId,
          skills: parsed.skills,
          experience: parsed.experience,
          education: parsed.education
        });
      } catch (dbErr) {
        console.error("Failed to insert candidate knowledge graph:", dbErr);
      }
    }

    return parsed;
  });
}
