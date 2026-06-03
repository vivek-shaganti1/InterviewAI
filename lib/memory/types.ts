import { z } from "zod";

export const CandidateMemoryStateSchema = z.object({
  strong_domains: z.array(z.string()).default([]),
  weak_domains: z.array(z.string()).default([]),
  suspicious_domains: z.array(z.string()).default([]),
  verified_expertise: z.array(z.string()).default([]),
  contradiction_history: z.array(z.string()).default([]),
  
  confidence_timeline: z.array(z.number()).default([]),
  behavioral_timeline: z.array(z.number()).default([]),
  authenticity_timeline: z.array(z.number()).default([]),
  
  interviewer_confidence: z.number().min(0).max(100).default(50),
  next_best_strategy: z.string().default("Probe fundamentals"),
  
  // A compressed summary of what the candidate claims to know vs what they actually know
  compressed_context: z.string().default("New interview started.")
});

export type CandidateMemoryState = z.infer<typeof CandidateMemoryStateSchema>;
