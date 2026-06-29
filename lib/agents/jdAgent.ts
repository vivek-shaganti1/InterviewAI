import { AgentRegistry } from "@/lib/orchestration/agentRegistry";
import { ModelAbstractionLayer } from "@/lib/orchestration/modelAbstraction";
import { db } from "@/lib/db/adapters/postgres";
import { jobKnowledgeGraphs } from "@/lib/db/schema";

export interface SkillGraphItem {
  name: string;
  category: "Critical" | "Important" | "Optional";
  description: string;
}

export interface JDIntelligenceResult {
  skills: string[];
  skillGraph: SkillGraphItem[];
  seniority: "Junior" | "Mid" | "Senior" | "Lead" | "Principal";
  techStack: string[];
  preferredQualifications: string[];
  interviewDifficulty: "Easy" | "Medium" | "Hard";
}

export async function parseJobDescriptionIntelligence(
  organizationId: string,
  jobDescription: string,
  roleClassification: string
): Promise<JDIntelligenceResult> {
  return await AgentRegistry.runControlledTask("JDIntelligence", async () => {
    const messages = [
      {
        role: "system",
        content: `You are the enterprise JDIntelligence Agent. 
        Parse the target job description (JD) and extract the required technical and soft skills.
        Classify each skill in the Skill Graph as "Critical", "Important", or "Optional".
        Also resolve the seniority target, full tech stack list, preferred qualifications, and recommended interview difficulty.
        
        Return strictly a JSON object matching this schema:
        {
          "skills": ["TypeScript", "PostgreSQL", "System Design"],
          "skillGraph": [
            { "name": "TypeScript", "category": "Critical", "description": "Core language for frontend/backend development" },
            { "name": "System Design", "category": "Important", "description": "Designing scalable architectures" }
          ],
          "seniority": "Senior",
          "techStack": ["Next.js", "Node.js", "Drizzle", "PostgreSQL"],
          "preferredQualifications": ["Experience with Server-Sent Events", "AI agent orchestration"],
          "interviewDifficulty": "Hard"
        }
        Do not wrap in markdown.`
      },
      {
        role: "user",
        content: `JOB DESCRIPTION:\n${jobDescription}\n\nROLE CLASSIFICATION:\n${roleClassification}`
      }
    ];

    const responseText = await ModelAbstractionLayer.executeCompletion(messages, {
      responseFormat: "json_object"
    });

    let parsed: JDIntelligenceResult = {
      skills: [],
      skillGraph: [],
      seniority: "Mid",
      techStack: [],
      preferredQualifications: [],
      interviewDifficulty: "Medium"
    };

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
