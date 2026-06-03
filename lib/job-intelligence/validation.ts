import { z } from "zod";

export const InterviewBlueprintSchema = z.object({
  target_skills: z.array(z.string()).default([]),
  role_classification: z.string().default("Unknown"),
  difficulty_level: z.enum(["Startup", "FAANG", "Practical", "DSA"]).default("Practical"),
  skill_gap: z.object({
    matching_score: z.number().min(0).max(100).default(50),
    missing_skills: z.array(z.string()).default([]),
  }),
  interview_focus: z.array(z.string()).default([]),
  adaptive_strategy: z.string().default("Balanced evaluation across theoretical and practical concepts"),
});

export type InterviewBlueprint = z.infer<typeof InterviewBlueprintSchema>;
