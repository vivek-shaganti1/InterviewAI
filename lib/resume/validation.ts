import { z } from "zod";

export const CandidateIntelligenceSchema = z.object({
  candidate_profile: z.object({
    name: z.string().default("Unknown"),
    email: z.string().default(""),
    phone: z.string().default(""),
    skills: z.array(z.string()).default([]),
    technologies: z.array(z.string()).default([]),
    education: z.array(
      z.object({
        degree: z.string().default(""),
        institution: z.string().default(""),
        year: z.string().default(""),
      })
    ).default([]),
    experience: z.array(
      z.object({
        role: z.string().default(""),
        company: z.string().default(""),
        duration: z.string().default(""),
        highlights: z.array(z.string()).default([]),
      })
    ).default([]),
    projects: z.array(
      z.object({
        name: z.string().default(""),
        description: z.string().default(""),
        technologies: z.array(z.string()).default([]),
      })
    ).default([]),
  }),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  probable_role_fit: z.string().default("Unknown"),
  skill_weights: z.record(z.string(), z.number()).default({}),
  project_depth: z.object({
    architecture_complexity: z.string().default("Unknown"),
    originality: z.string().default("Unknown"),
    technical_depth: z.string().default("Unknown"),
    production_readiness: z.boolean().default(false),
  }),
  authenticity_score: z.object({
    score: z.number().min(0).max(100).default(50),
    flags: z.array(z.string()).default([]),
  }),
});

export type CandidateIntelligence = z.infer<typeof CandidateIntelligenceSchema>;
