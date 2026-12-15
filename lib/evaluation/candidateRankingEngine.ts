import { db } from "@/lib/db/adapters/postgres";
import { 
  hiringDecisions, 
  candidates, 
  interviewSessions, 
  agentMemories, 
  feedbackCalibrationLogs,
  roomCandidates
} from "@/lib/db/schema";
import { eq, inArray, and } from "drizzle-orm";
import { PercentileEngine } from "./percentileEngine";
import { createAuditLog } from "@/lib/auth/audit";

export interface ScoreWeights {
  technical: number;
  coding: number;
  communication: number;
  integrity: number;
  authenticity: number;
  focus: number;
}

export interface CandidateRankResult {
  candidateId: string;
  candidateName: string;
  sessionId: string;
  role: string;
  rank: number;
  rankScore: number;
  percentile: number;
  cohortBand: string;
  rawMetrics: ScoreWeights;
  calibratedMetrics: ScoreWeights;
  strengths: string[];
  weaknesses: string[];
  explanation: string;
}

export const CALIBRATION_PROFILES: Record<string, ScoreWeights> = {
  FAANG: { technical: 40, coding: 30, communication: 10, integrity: 10, authenticity: 5, focus: 5 },
  Startup: { technical: 30, coding: 40, communication: 10, integrity: 10, authenticity: 5, focus: 5 },
  Enterprise: { technical: 30, coding: 25, communication: 20, integrity: 15, authenticity: 5, focus: 5 },
  Consulting: { technical: 25, coding: 25, communication: 25, integrity: 15, authenticity: 5, focus: 5 },
  AI_Company: { technical: 35, coding: 35, communication: 10, integrity: 10, authenticity: 5, focus: 5 }
};

export class CandidateRankingEngine {
  /**
   * Run the self-calibration learning loop for an organization.
   * Reads feedback logs and updates calibration offsets in agent memories.
   */
  static async runLearningLoop(organizationId: string): Promise<Record<string, number>> {
    if (!db) return {};

    try {
      // 1. Fetch all calibration overrides for completed sessions in this org
      const sessions = await db
        .select({ id: interviewSessions.id })
        .from(interviewSessions)
        .where(eq(interviewSessions.organizationId, organizationId));

      if (sessions.length === 0) return {};

      const sessionIds = sessions.map(s => s.id);
      const logs = await db
        .select()
        .from(feedbackCalibrationLogs)
        .where(inArray(feedbackCalibrationLogs.sessionId, sessionIds));

      // 2. Compute average deltas per agent/category
      const categoryDeltas: Record<string, { sum: number; count: number }> = {};
      for (const log of logs) {
        const cat = log.agentName.toLowerCase();
        if (!categoryDeltas[cat]) {
          categoryDeltas[cat] = { sum: 0, count: 0 };
        }
        categoryDeltas[cat].sum += (log.overrideScore - log.originalScore);
        categoryDeltas[cat].count++;
      }

      // 3. Save computed calibrationOffset to agent_memories
      const offsets: Record<string, number> = {};
      for (const [cat, data] of Object.entries(categoryDeltas)) {
        const offset = Math.round((data.sum / data.count) * 10) / 10; // round to 1 decimal
        offsets[cat] = offset;

        // Find existing memory
        const match = await db
          .select()
          .from(agentMemories)
          .where(
            and(
              eq(agentMemories.organizationId, organizationId),
              eq(agentMemories.agentName, cat)
            )
          )
          .limit(1);

        if (match.length > 0) {
          await db
            .update(agentMemories)
            .set({
              memoryData: { ...((match[0].memoryData as any) || {}), calibrationOffset: offset },
              updatedAt: new Date()
            })
            .where(eq(agentMemories.id, match[0].id));
        } else {
          await db.insert(agentMemories).values({
            organizationId,
            agentName: cat,
            memoryData: { calibrationOffset: offset }
          });
        }
      }

      // Log ranking recalculation
      await createAuditLog({
        userId: null,
        userEmail: null,
        organizationId,
        action: "ranking_recalculation",
        targetType: "organization",
        targetId: organizationId,
        severity: "info",
        metadata: { offsets }
      });

      return offsets;
    } catch (err) {
      console.error("Failed to run Calibration Learning Loop:", err);
      return {};
    }
  }

  /**
   * Helper to fetch active offsets for an organization
   */
  static async getCalibrationOffsets(organizationId: string): Promise<Record<string, number>> {
    if (!db) return {};
    try {
      const memories = await db
        .select()
        .from(agentMemories)
        .where(eq(agentMemories.organizationId, organizationId));
      
      const offsets: Record<string, number> = {};
      for (const m of memories) {
        offsets[m.agentName.toLowerCase()] = (m.memoryData as any)?.calibrationOffset ?? 0;
      }
      return offsets;
    } catch (e) {
      console.error("Failed to get offsets:", e);
      return {};
    }
  }

  /**
   * Ranks candidates based on active profile weights and recruiter offsets.
   */
  static async rankCandidates(options: {
    organizationId: string;
    campaignId?: string; // roomId
    roleName?: string;
    activeProfile?: string;
    customWeights?: Partial<ScoreWeights>;
  }): Promise<CandidateRankResult[]> {
    if (!db) return [];

    const { organizationId, campaignId, roleName, activeProfile = "FAANG", customWeights } = options;

    try {
      // 1. Resolve scoring profile weights
      let profileWeights = CALIBRATION_PROFILES[activeProfile] || CALIBRATION_PROFILES.FAANG;
      if (customWeights) {
        profileWeights = {
          ...profileWeights,
          ...customWeights
        };
      }

      // 2. Fetch offsets from learning loop memories
      const offsets = await this.getCalibrationOffsets(organizationId);

      // 3. Query DB candidates, sessions, decisions
      let query = db
        .select({
          candidateId: candidates.id,
          candidateName: candidates.fullName,
          sessionId: interviewSessions.id,
          role: interviewSessions.roleAppliedFor,
          skillsBreakdown: hiringDecisions.skillsBreakdown,
          authenticityScore: hiringDecisions.authenticityScore,
          truthConfidenceScore: hiringDecisions.truthConfidenceScore
        })
        .from(hiringDecisions)
        .innerJoin(candidates, eq(hiringDecisions.candidateId, candidates.id))
        .innerJoin(interviewSessions, eq(hiringDecisions.sessionId, interviewSessions.id))
        .where(eq(hiringDecisions.organizationId, organizationId))
        .$dynamic();

      // Apply Campaign filter if specified
      if (campaignId) {
        query = query.innerJoin(roomCandidates, and(
          eq(roomCandidates.sessionId, interviewSessions.id),
          eq(roomCandidates.roomId, campaignId)
        ));
      }

      // Apply Role filter if specified
      if (roleName) {
        query = query.where(eq(interviewSessions.roleAppliedFor, roleName));
      }

      const records = await query;

      // 4. Score and calculate ranking metrics
      const tempResults = records.map(rec => {
        const bd = (rec.skillsBreakdown as any) || {};
        
        // Extract raw metrics (Drizzle has overall score or breakdown)
        const rawMetrics: ScoreWeights = {
          technical: bd.technical ?? 70,
          coding: bd.coding ?? 70,
          communication: bd.communication ?? 70,
          integrity: bd.integrity ?? bd.integrityScore ?? 100,
          authenticity: rec.authenticityScore ?? bd.authenticity ?? 70,
          focus: bd.focus ?? bd.focusScore ?? 85
        };

        // Apply learned recruiter offsets
        const calibratedMetrics: ScoreWeights = {
          technical: Math.max(0, Math.min(100, rawMetrics.technical + (offsets.technical ?? 0))),
          coding: Math.max(0, Math.min(100, rawMetrics.coding + (offsets.coding ?? 0))),
          communication: Math.max(0, Math.min(100, rawMetrics.communication + (offsets.communication ?? 0))),
          integrity: Math.max(0, Math.min(100, rawMetrics.integrity + (offsets.integrity ?? 0))),
          authenticity: Math.max(0, Math.min(100, rawMetrics.authenticity + (offsets.authenticity ?? 0))),
          focus: Math.max(0, Math.min(100, rawMetrics.focus + (offsets.focus ?? 0)))
        };

        // Only measured components count. A missing one is left out and its
        // weight shared by the rest, instead of scoring as a made-up value.
        const measured: Record<keyof ScoreWeights, boolean> = {
          technical: bd.technical != null,
          coding: bd.coding != null,
          communication: bd.communication != null,
          integrity: (bd.integrity ?? bd.integrityScore) != null,
          authenticity: (rec.authenticityScore ?? bd.authenticity) != null,
          focus: (bd.focus ?? bd.focusScore) != null,
        };
        const keys = (Object.keys(profileWeights) as Array<keyof ScoreWeights>).filter(k => measured[k]);
        const totalWeight = keys.reduce((sum, k) => sum + profileWeights[k], 0);
        const weightedSum = keys.reduce((sum, k) => sum + calibratedMetrics[k] * profileWeights[k], 0);

        const rankScore = totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;

        // Deterministic strengths & weaknesses based on actual evidence
        const strengths: string[] = [];
        if (measured.coding && calibratedMetrics.coding >= 85) strengths.push("Excellent coding proficiency");
        if (measured.technical && calibratedMetrics.technical >= 85) strengths.push("Strong technical depth");
        if (measured.authenticity && calibratedMetrics.authenticity >= 85) strengths.push("Consistent and authentic communication");
        if (measured.integrity && calibratedMetrics.integrity >= 95) strengths.push("Perfect assessment integrity");

        const weaknesses: string[] = [];
        if (measured.coding && calibratedMetrics.coding < 60) weaknesses.push("Coding implementation gaps");
        if (measured.technical && calibratedMetrics.technical < 60) weaknesses.push("Technical explanation deficits");
        if (measured.authenticity && calibratedMetrics.authenticity < 60) weaknesses.push("Suspicious or contradictory statements");
        if (measured.integrity && calibratedMetrics.integrity < 70) weaknesses.push("High proctoring flags / tab switches");

        return {
          candidateId: rec.candidateId,
          candidateName: rec.candidateName,
          sessionId: rec.sessionId,
          role: rec.role || "Software Engineer",
          rankScore,
          rawMetrics,
          calibratedMetrics,
          strengths,
          weaknesses
        };
      });

      // 5. Sort candidates descending by rank score. Use candidateName/ID as stable tie-breaker.
      tempResults.sort((a, b) => {
        if (b.rankScore !== a.rankScore) {
          return b.rankScore - a.rankScore;
        }
        return a.candidateName.localeCompare(b.candidateName);
      });

      // 6. Apply dynamic Percentile Calculations in cohort
      const allScores = tempResults.map(t => t.rankScore);
      const rankedResults: CandidateRankResult[] = tempResults.map((t, idx) => {
        const rank = idx + 1;
        const percentile = PercentileEngine.calculatePercentile(allScores, t.rankScore);
        const cohortBand = PercentileEngine.getCohortBand(percentile);

        // Generate dynamic explainable evidence ranking text
        const topMetrics: string[] = [];
        if (t.calibratedMetrics.coding >= 85) topMetrics.push(`${t.calibratedMetrics.coding}% Coding`);
        if (t.calibratedMetrics.technical >= 85) topMetrics.push(`${t.calibratedMetrics.technical}% Tech`);
        if (t.calibratedMetrics.authenticity >= 85) topMetrics.push(`${t.calibratedMetrics.authenticity}% Authenticity`);
        if (t.strengths.includes("Perfect assessment integrity")) topMetrics.push("zero proctoring flags");

        const highlightsStr = topMetrics.length > 0 
          ? `highlighted by ${topMetrics.join(", ")}` 
          : `with consistent baseline metrics`;

        const explanation = `Ranked #${rank} out of ${allScores.length} candidates in cohort ${highlightsStr}, placing in ${cohortBand}.`;

        return {
          ...t,
          rank,
          percentile,
          cohortBand,
          explanation
        };
      });

      return rankedResults;
    } catch (err) {
      console.error("Failed to rank candidates:", err);
      return [];
    }
  }
}
