import { db } from "@/lib/db/adapters/postgres";
import { hiringDecisions, candidates, interviewSessions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export interface MappedCandidateRank {
  candidateId: string;
  candidateName: string;
  role: string;
  overallScore: number;
  rankScore: number;
  breakdown: {
    technical: number;
    coding: number;
    communication: number;
    integrity: number;
    focus: number;
    professionalism: number;
  };
}

export class CandidateRankingEngine {
  /**
   * Computes the CandidateRankScore using the Governor's exact weights:
   * Technical: 40%, Coding: 30%, Communication: 10%, Integrity: 10%, Focus: 5%, Professionalism: 5%.
   */
  static calculateRankScore(metrics: {
    technical: number; // 0-100
    coding: number; // 0-100
    communication: number; // 0-100
    integrity: number; // 0-100
    focus: number; // 0-100
    professionalism: number; // 0-100
  }): number {
    return Math.round(
      (metrics.technical * 0.40) +
      (metrics.coding * 0.30) +
      (metrics.communication * 0.10) +
      (metrics.integrity * 0.10) +
      (metrics.focus * 0.05) +
      (metrics.professionalism * 0.05)
    );
  }

  /**
   * Fetches all completed candidates for an organization and ranks them by CandidateRankScore.
   */
  static async rankOrganizationCandidates(organizationId: string): Promise<MappedCandidateRank[]> {
    if (!db) return [];

    try {
      // 1. Fetch completed decisions
      const records = await db.select({
        candidateId: hiringDecisions.candidateId,
        candidateName: candidates.fullName,
        role: interviewSessions.roleAppliedFor,
        overallScore: hiringDecisions.confidenceScore,
        skillsBreakdown: hiringDecisions.skillsBreakdown
      })
      .from(hiringDecisions)
      .innerJoin(candidates, eq(hiringDecisions.candidateId, candidates.id))
      .innerJoin(interviewSessions, eq(hiringDecisions.sessionId, interviewSessions.id))
      .where(eq(hiringDecisions.organizationId, organizationId));

      // 2. Map and compute rank scores
      const mappedList: MappedCandidateRank[] = records.map(r => {
        const breakdown = (r.skillsBreakdown as any) || {
          technical: 70,
          coding: 70,
          communication: 70,
          integrity: 100,
          focus: 85,
          professionalism: 70
        };

        const rankScore = this.calculateRankScore({
          technical: breakdown.technical ?? 70,
          coding: breakdown.coding ?? 70,
          communication: breakdown.communication ?? 70,
          integrity: breakdown.integrity ?? 100,
          focus: breakdown.focus ?? 85,
          professionalism: breakdown.professionalism ?? breakdown.authenticity ?? 70
        });

        return {
          candidateId: r.candidateId,
          candidateName: r.candidateName,
          role: r.role || "Software Engineer",
          overallScore: r.overallScore || rankScore,
          rankScore,
          breakdown: {
            technical: breakdown.technical ?? 70,
            coding: breakdown.coding ?? 70,
            communication: breakdown.communication ?? 70,
            integrity: breakdown.integrity ?? 100,
            focus: breakdown.focus ?? 85,
            professionalism: breakdown.professionalism ?? 70
          }
        };
      });

      // 3. Sort by rank score descending
      return mappedList.sort((a, b) => b.rankScore - a.rankScore);
    } catch (err) {
      console.error("[CandidateRankingEngine Error]:", err);
      return [];
    }
  }
}
