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
  warmup_questions: z.array(z.string()).min(2),
  technical_questions: z.array(z.string()).min(3),
  system_design_questions: z.array(z.string()).min(1),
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
  difficulty_progression: z.array(z.string()),
  target_skills: z.array(z.string())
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

    Here is the exact Interview Phase flow you must plan:
    1. INTRODUCTION & WARMUP (Questions 1-2): Simple candidate ice-breaking and resume project highlights.
    2. RESUME DRILLDOWN & TECHNICAL (Questions 3-4): Probing candidate skills and verifying listed projects.
    3. JD TECHNICAL (Questions 5-6): Job competencies.
    4. SYSTEM DESIGN & ARCHITECTURE (Question 7): Scalability, database tuning, caching, trade-offs.
    5. BEHAVIORAL STAR (Question 8): STAR scenario (Situation, Task, Action, Result) matching.
    6. CODING CHALLENGE (Questions 9-10): Handboxed code problems with clear test suites.

    ${calibrationPrompt}

    Difficulty level: ${input.difficulty} (Strictness coefficient: ${input.strictness}/100)
    Evaluation weights: Technical ${input.weights.technical}%, Communication ${input.weights.communication}%, Architecture ${input.weights.architecture}%.

    Output strictly one JSON object with EXACTLY these keys (the prompt used to
    say "match the target schema" without giving it, so every plan failed
    validation and fell back to a static template):
    {
      "warmup_questions": ["string", "string"],
      "technical_questions": ["string", "string", "string"],
      "system_design_questions": ["string"],
      "behavioral_questions": ["string"],
      "coding_questions": [
        {
          "title": "string",
          "description": "string",
          "difficulty": "Easy" | "Medium" | "Hard",
          "category": "string",
          "visibleTestCases": [{ "input": "string", "output": "string" }],
          "hiddenTestCases": [{ "input": "string", "output": "string" }]
        },
        { "...": "second coding question, same shape" }
      ],
      "difficulty_progression": ["string"],
      "target_skills": ["string"]
    }
    At least 2 warmup, 3 technical, 1 system design, 1 behavioral and 2 coding questions.
    Keep each question under 60 words. Do not wrap in markdown.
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
      ], { responseFormat: "json_object", maxTokens: 3000 });

      const parsedJson = JSON.parse(responseText);
      // Accept a plan wrapped in a single top-level key ({"blueprint": {...}}).
      const data = parsedJson && !parsedJson.warmup_questions && typeof parsedJson === "object"
        && Object.keys(parsedJson).length === 1 && typeof Object.values(parsedJson)[0] === "object"
        ? (Object.values(parsedJson)[0] as any)
        : parsedJson;
      
      // Inject fallback system design questions if model omits it
      if (!data.system_design_questions) {
        data.system_design_questions = [
          "How would you design a rate limiter for a cluster of 50 microservices sharing state?"
        ];
      }
      if (!data.target_skills) {
        data.target_skills = ["System Design", "Algorithms", "Communication"];
      }

      return InterviewBlueprintSchema.parse(data);
    } catch (error) {
      console.error("PlannerAgent execution failed, returning fallback blueprint:", error);
      return {
        warmup_questions: [
          "Can you walk me through one of the scale bottlenecks you solved in your latest project?",
          "How did you design the automated components of your architecture?"
        ],
        technical_questions: [
          "Explain the tradeoff between consistency and availability in your system database design.",
          "How do you handle event-driven race conditions or duplicate deliveries?",
          "Under what conditions would you prefer a cache-through vs cache-aside strategy?"
        ],
        system_design_questions: [
          "Design a real-time analytics pipeline parsing 100k events/sec. Detail queuing and storage options."
        ],
        behavioral_questions: [
          "Describe a situation where you had a strong technical disagreement. How did you resolve it?"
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
        difficulty_progression: ["Easy", "Medium", "Hard"],
        target_skills: ["System Design", "DSA", "SQL", "Communication"]
      };
    }
  });
}
