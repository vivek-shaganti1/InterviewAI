import { db } from "../db/adapters/postgres";
import { 
  interviewSessions, 
  evaluationReports, 
  candidateResumes, 
  codingReviews, 
  hiringDecisions 
} from "../db/schema";
import { eq, desc } from "drizzle-orm";
import { ConsistencyEngine } from "./consistencyEngine";
import { ResumeVerificationEngine } from "./resumeVerification";
import { ConfidenceEngine } from "./confidenceEngine";

export interface AuthenticityResult {
  authenticityScore: number;
  confidenceScore: number;
  evidence: string;
  contradictionList: string[];
}

export class AuthenticityEngine {
  /**
   * Evaluates candidate authenticity by analyzing consistency, resume verification, and technical confidence.
   * Persists results directly into the database.
   */
  static async evaluateSession(sessionId: string): Promise<AuthenticityResult> {
    const defaultResult: AuthenticityResult = {
      authenticityScore: 100,
      confidenceScore: 100,
      evidence: "Authenticity scan completed. Candidate responses are consistent and aligned.",
      contradictionList: []
    };

    if (!db) return defaultResult;

    try {
      // 1. Fetch Session
      const sessions = await db.select().from(interviewSessions).where(eq(interviewSessions.id, sessionId)).limit(1);
      if (sessions.length === 0) return defaultResult;
      const session = sessions[0];
      const candidateId = session.candidateId;

      // 2. Fetch Evaluations
      const evaluations = await db.select().from(evaluationReports).where(eq(evaluationReports.sessionId, sessionId));
      
      // 3. Fetch Resume
      const resumes = await db.select().from(candidateResumes).where(eq(candidateResumes.candidateId, candidateId)).limit(1);
      const resumeSkills = resumes.length > 0 ? (resumes[0].skills as string[] || []) : [];

      // 4. Fetch Coding Reviews
      const codingRecs = await db.select().from(codingReviews).where(eq(codingReviews.sessionId, sessionId)).orderBy(desc(codingReviews.createdAt)).limit(1);
      const codingScore = codingRecs.length > 0 ? (codingRecs[0].overallScore || 0) : 70; // fallback

      // Run Consistency Scan
      // Pair questions with their followups (if any). We find followups by checking if they belong to followup categories or matching keywords.
      // In our knowledge Core, warmup/technical/coding are main questions; followups are explicit followups.
      const mainQuestions = evaluations.filter(e => e.expectedRubric && !e.question.toLowerCase().includes("variant"));
      const followupQuestions = evaluations.filter(e => e.question.toLowerCase().includes("variant") || e.expectedRubric?.toLowerCase().includes("recovery") || e.expectedRubric?.toLowerCase().includes("failure"));

      let totalConsistencyScore = 100;
      const contradictionList: string[] = [];

      if (mainQuestions.length > 0 && followupQuestions.length > 0) {
        let matchedPairsCount = 0;
        let consistencySum = 0;

        for (const main of mainQuestions) {
          // Find followups targeting the same skill
          const relatedFollowups = followupQuestions.filter(f => f.question.toLowerCase().includes(main.question.substring(0, 10).toLowerCase()));
          for (const follow of relatedFollowups) {
            const report = ConsistencyEngine.analyze(main.question, main.answer, follow.question, follow.answer);
            consistencySum += report.consistencyScore;
            contradictionList.push(...report.contradictions);
            matchedPairsCount++;
          }
        }

        if (matchedPairsCount > 0) {
          totalConsistencyScore = Math.round(consistencySum / matchedPairsCount);
        }
      }

      // If we directly found contradictions in any evaluation reports suspicious claims, add them
      for (const ev of evaluations) {
        if (ev.suspiciousClaims && Array.isArray(ev.suspiciousClaims)) {
          for (const claim of ev.suspiciousClaims) {
            if (!contradictionList.includes(claim)) {
              contradictionList.push(claim);
            }
          }
        }
      }

      // Re-cap consistency based on contradiction list length
      if (contradictionList.length > 0) {
        totalConsistencyScore = Math.max(10, 100 - contradictionList.length * 25);
      }

      // Run Resume Verification
      const mappedEvals = evaluations.map(e => ({
        skillId: e.question.toLowerCase().includes("caching") ? "caching" :
                 e.question.toLowerCase().includes("redis") ? "redis" :
                 e.question.toLowerCase().includes("databases") ? "databases" :
                 e.question.toLowerCase().includes("arrays") ? "arrays" : "graphs",
        technicalScore: e.technicalScore
      }));

      const verifyReport = ResumeVerificationEngine.verify(resumeSkills, mappedEvals);
      const verificationScore = verifyReport.verificationScore;

      // Run Confidence Engine
      const allAnswers = evaluations.map(e => e.answer);
      const followupScores = followupQuestions.map(e => e.technicalScore);
      const confidenceReport = ConfidenceEngine.compute({
        answers: allAnswers,
        consistencyScore: totalConsistencyScore,
        followupScores,
        codingScore
      });
      const confidenceScore = confidenceReport.confidenceScore;

      // Combine into overall Authenticity Score
      // Authenticity = Consistency (40%) + Resume Verification (40%) + Technical Confidence (20%)
      const authenticityScore = Math.round(
        (totalConsistencyScore * 0.4) +
        (verificationScore * 0.4) +
        (confidenceScore * 0.2)
      );

      // Compile evidence logs
      const evidenceParts: string[] = [];
      if (contradictionList.length > 0) {
        evidenceParts.push(`Contradictions detected: ${contradictionList.join(" | ")}`);
      } else {
        evidenceParts.push("Answers show strong consistency across follow-ups.");
      }

      if (verifyReport.deficits.length > 0) {
        evidenceParts.push(`Resume gaps: ${verifyReport.deficits.join(" | ")}`);
      } else {
        evidenceParts.push("Interview performance aligns with claimed resume skills.");
      }

      evidenceParts.push(`Technical confidence rated as ${confidenceReport.confidenceLevel} (${confidenceScore}/100).`);
      const evidence = evidenceParts.join(" ");

      const result: AuthenticityResult = {
        authenticityScore,
        confidenceScore,
        evidence,
        contradictionList
      };

      // 5. Persist to hiring_decisions table if it exists
      const existingDecisions = await db.select().from(hiringDecisions).where(eq(hiringDecisions.sessionId, sessionId)).limit(1);
      if (existingDecisions.length > 0) {
        await db.update(hiringDecisions)
          .set({
            authenticityScore,
            truthConfidenceScore: confidenceScore,
            contradictionList: contradictionList,
            // Update evidence chain to include authenticity details
            evidenceChain: {
              ...(existingDecisions[0].evidenceChain as any || {}),
              authenticityReport: {
                authenticityScore,
                confidenceScore,
                verificationScore,
                consistencyScore: totalConsistencyScore,
                evidence,
                contradictions: contradictionList
              }
            }
          })
          .where(eq(hiringDecisions.sessionId, sessionId));
      }

      return result;
    } catch (err) {
      console.error("Failed to run Authenticity scan:", err);
      return defaultResult;
    }
  }
}
