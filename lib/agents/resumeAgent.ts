import { AgentRegistry } from "@/lib/orchestration/agentRegistry";
import { ModelAbstractionLayer } from "@/lib/orchestration/modelAbstraction";
import { db } from "@/lib/db/adapters/postgres";
import { candidateKnowledgeGraphs } from "@/lib/db/schema";

export interface CandidateExperienceItem {
  title: string;
  company: string;
  highlights: string[];
}

export interface CandidateEducationItem {
  degree: string;
  school: string;
}

export interface ResumeIntelligenceResult {
  skills: string[];
  experience: CandidateExperienceItem[];
  education: CandidateEducationItem[];
  strengths: string[];
  weaknesses: string[];
  likelyExaggerations: string[];
  resumeGaps: string[];
  probeAreas: string[];
}

export async function parseResumeIntelligence(candidateId: string, resumeText: string): Promise<ResumeIntelligenceResult> {
  return await AgentRegistry.runControlledTask("ResumeIntelligence", async () => {
    const messages = [
      {
        role: "system",
        content: `You are the enterprise ResumeIntelligence Agent. Parse the candidate's resume and extract their skills, professional experience, achievements, and education.
        Perform a thorough gap analysis to identify strengths, weaknesses, likely tech extensions/exaggerations, missing timeline periods, and specific probe areas for the interview.
        
        Return strictly a JSON object matching this schema:
        {
          "skills": ["Python", "React"],
          "experience": [{"title": "Software Engineer", "company": "Tech Corp", "highlights": ["Optimized DB performance"]}],
          "education": [{"degree": "B.S. Computer Science", "school": "University"}],
          "strengths": ["Deep distributed database tuning experience"],
          "weaknesses": ["Limited cloud native observability evidence"],
          "likelyExaggerations": ["Claiming 5 years of Kubernetes since they only have 2 years total experience"],
          "resumeGaps": ["Unaccounted timeline gap from June 2024 to Nov 2024"],
          "probeAreas": ["Ask about details of the Redis replication strategy they implemented at Tech Corp"]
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
    
    let parsed: ResumeIntelligenceResult = {
      skills: [],
      experience: [],
      education: [],
      strengths: [],
      weaknesses: [],
      likelyExaggerations: [],
      resumeGaps: [],
      probeAreas: []
    };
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
