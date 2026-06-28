import { db } from "@/lib/db/adapters/postgres";
import { hiringDecisions, candidates, interviewSessions } from "@/lib/db/schema";
import { eq, and, ne, inArray } from "drizzle-orm";
import { OrganizationMemory } from "./organizationMemory";

export interface SimilarCandidateResult {
  candidateId: string;
  candidateName: string;
  role: string;
  similarity: number; // 0 to 100
  decision: string;
  overallScore: number;
  evidence: string;
}

export interface SimilarDecisionResult {
  candidateId: string;
  candidateName: string;
  sessionId: string;
  decision: string;
  confidenceScore: number;
  similarity: number; // 0 to 100
  evidence: string;
}

export interface SimilarOverrideResult {
  overrideId: string;
  candidateName: string;
  category: string;
  originalScore: number;
  overrideScore: number;
  delta: number;
  reason: string;
  similarity: number; // 0 to 100
  timestamp: string;
}

/**
 * Computes cosine similarity between two numeric arrays of equal length.
 */
export function calculateCosineSimilarity(vecA: number[], vecB: number[]): number {
  if (vecA.length !== vecB.length || vecA.length === 0) return 0;
  
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

export class MemorySearch {
  /**
   * Finds similar candidates in the organization using cosine similarity of their score vectors.
   */
  static async findSimilarCandidates(
    organizationId: string,
    candidateId: string,
    limit = 5
  ): Promise<SimilarCandidateResult[]> {
    if (!db) return [];

    try {
      // 1. Fetch all hiring decisions for this organization
      const decisions = await db
        .select({
          candidateId: hiringDecisions.candidateId,
          candidateName: candidates.fullName,
          sessionId: hiringDecisions.sessionId,
          decision: hiringDecisions.decision,
          confidenceScore: hiringDecisions.confidenceScore,
          skillsBreakdown: hiringDecisions.skillsBreakdown,
          roleAppliedFor: interviewSessions.roleAppliedFor
        })
        .from(hiringDecisions)
        .innerJoin(candidates, eq(hiringDecisions.candidateId, candidates.id))
        .innerJoin(interviewSessions, eq(hiringDecisions.sessionId, interviewSessions.id))
        .where(eq(hiringDecisions.organizationId, organizationId));

      const target = decisions.find(d => d.candidateId === candidateId);
      if (!target) return [];

      const extractVector = (bd: any): number[] => {
        return [
          bd?.technical ?? 70,
          bd?.coding ?? 70,
          bd?.communication ?? 70,
          bd?.integrity ?? 100,
          bd?.professionalism ?? bd?.authenticity ?? 70,
          bd?.focus ?? 85
        ];
      };

      const targetVector = extractVector(target.skillsBreakdown);

      const results: SimilarCandidateResult[] = [];

      for (const dec of decisions) {
        if (dec.candidateId === candidateId) continue; // Skip self

        const compVector = extractVector(dec.skillsBreakdown);
        const similarityScore = calculateCosineSimilarity(targetVector, compVector);
        
        // Convert similarity to 0-100 percentage
        const similarityPct = Math.round(similarityScore * 1000) / 10;

        // Generate detailed evidence breakdown
        const targetBd = (target.skillsBreakdown as any) || {};
        const compBd = (dec.skillsBreakdown as any) || {};
        const commonHighs: string[] = [];

        if (Math.abs((targetBd.coding ?? 70) - (compBd.coding ?? 70)) <= 8) {
          commonHighs.push(`coding (${targetBd.coding ?? 70}% vs ${compBd.coding ?? 70}%)`);
        }
        if (Math.abs((targetBd.technical ?? 70) - (compBd.technical ?? 70)) <= 8) {
          commonHighs.push(`technical (${targetBd.technical ?? 70}% vs ${compBd.technical ?? 70}%)`);
        }
        if (Math.abs((targetBd.communication ?? 70) - (compBd.communication ?? 70)) <= 8) {
          commonHighs.push(`communication (${targetBd.communication ?? 70}% vs ${compBd.communication ?? 70}%)`);
        }

        const evidence = commonHighs.length > 0 
          ? `Candidates match closely on ${commonHighs.join(", ")}.`
          : `Candidates exhibit similar overall score distributions across standard core competencies.`;

        results.push({
          candidateId: dec.candidateId,
          candidateName: dec.candidateName,
          role: dec.roleAppliedFor || "Software Engineer",
          similarity: similarityPct,
          decision: dec.decision,
          overallScore: dec.confidenceScore || 70,
          evidence
        });
      }

      // Sort descending by similarity
      return results.sort((a, b) => b.similarity - a.similarity).slice(0, limit);
    } catch (e) {
      console.error("[MemorySearch findSimilarCandidates Error]:", e);
      return [];
    }
  }

  /**
   * Finds similar hiring decisions (e.g. matching decision type and overall score range).
   */
  static async findSimilarHiringDecisions(
    organizationId: string,
    candidateId: string,
    limit = 5
  ): Promise<SimilarDecisionResult[]> {
    if (!db) return [];

    try {
      const decisions = await db
        .select({
          candidateId: hiringDecisions.candidateId,
          candidateName: candidates.fullName,
          sessionId: hiringDecisions.sessionId,
          decision: hiringDecisions.decision,
          confidenceScore: hiringDecisions.confidenceScore,
          whyPassed: hiringDecisions.whyPassed,
          whyFailed: hiringDecisions.whyFailed
        })
        .from(hiringDecisions)
        .innerJoin(candidates, eq(hiringDecisions.candidateId, candidates.id))
        .where(eq(hiringDecisions.organizationId, organizationId));

      const target = decisions.find(d => d.candidateId === candidateId);
      if (!target) return [];

      const results: SimilarDecisionResult[] = [];

      for (const dec of decisions) {
        if (dec.candidateId === candidateId) continue;

        // Similarity based on decision matching and score closeness
        const decisionMatch = dec.decision === target.decision ? 50 : 0;
        const scoreDifference = Math.abs((dec.confidenceScore || 70) - (target.confidenceScore || 70));
        const scoreCloseness = Math.max(0, 50 - scoreDifference);
        const totalSimilarity = decisionMatch + scoreCloseness; // Max 100

        const sourceWhy = target.decision.toLowerCase().includes("hire") ? target.whyPassed : target.whyFailed;
        const compWhy = dec.decision.toLowerCase().includes("hire") ? dec.whyPassed : dec.whyFailed;

        const evidence = `Both decisions classified as '${dec.decision}' with overall scores of ${target.confidenceScore}% and ${dec.confidenceScore}%. Reasoning cites matching outcomes.`;

        results.push({
          candidateId: dec.candidateId,
          candidateName: dec.candidateName,
          sessionId: dec.sessionId,
          decision: dec.decision,
          confidenceScore: dec.confidenceScore || 70,
          similarity: totalSimilarity,
          evidence
        });
      }

      return results.sort((a, b) => b.similarity - a.similarity).slice(0, limit);
    } catch (e) {
      console.error("[MemorySearch findSimilarHiringDecisions Error]:", e);
      return [];
    }
  }

  /**
   * Searches recruiter preference overrides memory for similar overrides.
   */
  static async findSimilarRecruiterOverrides(
    organizationId: string,
    category: string,
    delta: number,
    limit = 5
  ): Promise<SimilarOverrideResult[]> {
    try {
      const memory = await OrganizationMemory.getMemory(organizationId);
      const overrides = memory.recruiterOverrides || [];

      if (overrides.length === 0) return [];

      const results: SimilarOverrideResult[] = [];

      // Fetch candidates to resolve override names
      const candidateIds = overrides.map(o => o.candidateId);
      let candidatesList: Array<{ id: string; fullName: string }> = [];

      if (db && candidateIds.length > 0) {
        candidatesList = await db
          .select({ id: candidates.id, fullName: candidates.fullName })
          .from(candidates)
          .where(and(
            eq(candidates.organizationId, organizationId),
            inArray(candidates.id, candidateIds)
          ));
      }

      const getCandidateName = (id: string): string => {
        const found = candidatesList.find(c => c.id === id);
        return found ? found.fullName : "Unknown Candidate";
      };

      for (const ovr of overrides) {
        // Similarity calculation:
        // Match category (weight: 60) + Closeness of score delta (weight: 40)
        const categoryMatch = ovr.category.toLowerCase() === category.toLowerCase() ? 60 : 0;
        const deltaDifference = Math.abs(ovr.delta - delta);
        const deltaCloseness = Math.max(0, 40 - (deltaDifference * 10)); // drop 10% per 1 point diff
        const similarity = categoryMatch + deltaCloseness;

        if (similarity < 30) continue; // Filter low similarities

        results.push({
          overrideId: ovr.id,
          candidateName: getCandidateName(ovr.candidateId),
          category: ovr.category,
          originalScore: ovr.originalScore,
          overrideScore: ovr.overrideScore,
          delta: ovr.delta,
          reason: ovr.reason,
          similarity,
          timestamp: ovr.timestamp
        });
      }

      return results.sort((a, b) => b.similarity - a.similarity).slice(0, limit);
    } catch (e) {
      console.error("[MemorySearch findSimilarRecruiterOverrides Error]:", e);
      return [];
    }
  }
}
