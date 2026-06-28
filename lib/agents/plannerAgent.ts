import { AgentRegistry } from "@/lib/orchestration/agentRegistry";
import { ModelAbstractionLayer } from "@/lib/orchestration/modelAbstraction";
import { z } from "zod";

export interface PlannerInput {
  resumeText?: string;
  jobDescription: string;
  roleClassification: string;
  difficulty: string; // 'Easy', 'Medium', 'Hard'
  strictness: number; // 0-100
  weights: {
    technical: number;
    communication: number;
    architecture: number;
  };
  calibrationProfile?: string; // 'Startup' | 'FAANG' | 'AI Company' | 'Consulting'
}

export const InterviewBlueprintSchema = z.object({
  warmup_questions: z.array(z.string()).min(3),
  technical_questions: z.array(z.string()).min(4),
  behavioral_questions: z.array(z.string()).min(1),
  coding_questions: z.array(z.object({
    title: z.string(),
    description: z.string(),
    difficulty: z.string(),
    category: z.string(),
    visibleTestCases: z.array(z.object({
      input: z.string(),
      output: z.string()
    })),
    hiddenTestCases: z.array(z.object({
      input: z.string(),
      output: z.string()
    }))
  })).min(2),
  difficulty_progression: z.array(z.string())
});

export type InterviewBlueprint = z.infer<typeof InterviewBlueprintSchema>;

export async function planInterview(input: PlannerInput): Promise<InterviewBlueprint> {
  return await AgentRegistry.runControlledTask("InterviewPlanner", async () => {
    const calibrationPrompt = input.calibrationProfile ? `
    Apply Calibration Profile: ${input.calibrationProfile}
    - Startup: Emphasize practical trade-offs, ownership, speed, and real-world tools. Technical score weighs practical capability.
    - FAANG: Heavily focus on data structures, algorithmic complexity (strict Big-O checking), and clean modular scaling.
    - AI Company: Focus on RAG, agentic workflows, prompt routing, model evaluation, and Vector DB usage.
    - Consulting: Emphasize system integration, customer architecture trade-offs, and communication clarity.
    ` : "";

    const SYSTEM_PROMPT = `You are the core enterprise InterviewPlannerAgent.
    Your objective is to ingest a candidate's resume, a target Job Description (JD), target Role, and recruiter calibration settings, and generate a cohesive, evidence-grade 10-question Interview Blueprint.

    Here is the flow you are scheduling:
    1. Warmup (Questions 1-3): Tailored to resume projects, experience, skills, and accomplishments.
    2. JD Technical (Questions 4-7): Deep dives into job competencies.
       - If AI: target RAG, Vector DBs, Agents, evaluation.
       - If Backend: target API design, DB scaling, caching, microservices.
       - If Frontend: target React, rendering performance, accessibility, state systems.
    3. Behavioral (Question 8): STAR method query aligned with role.
    4. Coding Challenges (Questions 9-10): Sandboxed coding challenges with actual test cases.

    ${calibrationPrompt}

    Difficulty level: ${input.difficulty} (Strictness coefficient: ${input.strictness}/100)
    Evaluation weights: Technical ${input.weights.technical}%, Communication ${input.weights.communication}%, Architecture ${input.weights.architecture}%.

    You must return a valid JSON object matching the schema exactly. No markdown wrapping.
    `;

    const userPrompt = `
    CANDIDATE RESUME:
    ${input.resumeText || "No resume provided. Generate general-purpose warmup questions."}

    JOB DESCRIPTION:
    ${input.jobDescription}

    ROLE:
    ${input.roleClassification}
    `;

    try {
      const responseText = await ModelAbstractionLayer.executeCompletion([
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt }
      ], { responseFormat: "json_object" });

      const data = JSON.parse(responseText);
      return InterviewBlueprintSchema.parse(data);
    } catch (error) {
      console.error("PlannerAgent execution failed, returning fallback blueprint:", error);
      return {
        warmup_questions: [
          "Can you walk me through one of the scale bottlenecks you solved in your latest project?",
          "How did you design the automated components of your architecture?",
          "What specific tools or frameworks did you choose for testing reliability?"
        ],
        technical_questions: [
          "Explain the tradeoff between consistency and availability in your system database design.",
          "How do you handle event-driven race conditions or duplicate deliveries?",
          "Under what conditions would you prefer a cache-through vs cache-aside strategy?",
          "How would you measure and resolve memory leaks in this role's technology stack?"
        ],
        behavioral_questions: [
          "Describe a situation where you had a strong disagreement with a technical decision. How did you resolve it?"
        ],
        coding_questions: [
          {
            title: "Reverse Vowels of a String",
            description: "Given a string s, reverse only all the vowels in the string and return it.",
            difficulty: "Easy",
            category: "Strings",
            visibleTestCases: [{ input: "hello", output: "holle" }],
            hiddenTestCases: [{ input: "leetcode", output: "leotcede" }]
          },
          {
            title: "LRU Cache",
            description: "Design a data structure that follows the constraints of a Least Recently Used (LRU) cache.",
            difficulty: "Medium",
            category: "Design",
            visibleTestCases: [],
            hiddenTestCases: []
          }
        ],
        difficulty_progression: ["Easy", "Medium", "Hard"]
      };
    }
  });
}
