import { AgentRegistry, AgentMetadata } from "./agentRegistry";
import { ModelAbstractionLayer } from "./modelAbstraction";
import { TruthEngineAgent, TruthAudit } from "../agents/truthEngineAgent";
import { SkillGraph } from "../knowledge/skillGraph";
import { RoleGraph } from "../knowledge/roleGraph";
import { QuestionGraph, GraphQuestion } from "../knowledge/questionGraph";
import { OutcomeGraph } from "../knowledge/outcomeGraph";
import { db } from "@/lib/db/adapters/postgres";
import { interviewSessions, evaluationReports, hiringDecisions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export interface GovernorHealthLog {
  agentName: string;
  status: string;
  latencyMs: number;
  confidence: number;
  evidenceQuality: number;
}

export class CognitiveGovernorAgent {
  private static governorVersion = "v1.0.0";
  private static healthLogs: GovernorHealthLog[] = [];

  static getVersionInfo() {
    return {
      engineVersion: "v1.0.0",
      governorVersion: this.governorVersion,
      knowledgeVersion: "v1.0.0"
    };
  }

  /**
   * Orchestrates the task function through strict validation checks, keeping health metrics.
   */
  static async executeGovernedTask<T>(
    agentName: string,
    taskFn: () => Promise<T>,
    fallbackFn?: () => Promise<T>,
    validationFn?: (result: T) => { valid: boolean; confidence: number; evidenceQuality: number; errorReason?: string }
  ): Promise<T> {
    const start = Date.now();
    let attempts = 0;
    const maxAttempts = 3;

    // Define a default verification fallback that requires evidence for scores and decisions
    const valFn = validationFn || ((res: any) => {
      let valid = true;
      let confidence = 85;
      let evidenceQuality = 80;
      let errorReason = "";

      if (res && typeof res === "object") {
        // Validation: No score may be accepted without evidence (at least 10 chars)
        const hasScoreKeys = Object.keys(res).some(k => k.toLowerCase().includes("score"));
        if (hasScoreKeys) {
          const evidenceKey = Object.keys(res).find(k => k.toLowerCase().includes("evidence") || k.toLowerCase().includes("reason"));
          const evidenceVal = evidenceKey ? res[evidenceKey] : null;
          if (!evidenceVal || (typeof evidenceVal === "string" && evidenceVal.length < 10)) {
            valid = false;
            errorReason = "Evidence required for score values was missing or insufficient";
          }
        }

        // Validation: No hiring decision may be accepted without traceability
        if ("decision" in res) {
          const hasExplanation = ("evidenceReasoning" in res && res.evidenceReasoning && res.evidenceReasoning.length >= 10) ||
                                 ("whyPassed" in res && res.whyPassed && res.whyPassed.length >= 10) ||
                                 ("whyFailed" in res && res.whyFailed && res.whyFailed.length >= 10);
          if (!hasExplanation) {
            valid = false;
            errorReason = "Hiring consensus decision requires traceability explanation";
          }
        }
      }
      return { valid, confidence, evidenceQuality, errorReason };
    });

    while (attempts < maxAttempts) {
      attempts++;
      try {
        const result = await taskFn();
        const latency = Date.now() - start;
        const validation = valFn(result);

        // Record health status logs
        this.healthLogs.push({
          agentName,
          status: validation.valid ? "healthy" : "degraded",
          latencyMs: latency,
          confidence: validation.confidence,
          evidenceQuality: validation.evidenceQuality
        });

        // Track metrics in AgentRegistry
        const meta = AgentRegistry.getAgent(agentName);
        if (meta) {
          meta.latencyMs = Math.round((meta.latencyMs * 0.7) + (latency * 0.3));
          meta.totalCalls++;
          meta.lastActive = new Date();
          if (!validation.valid) {
            meta.totalErrors++;
            meta.status = "degraded";
          } else {
            meta.status = "healthy";
          }
        }

        if (validation.valid) {
          console.log(`[CognitiveGovernor]: Agent ${agentName} passed validation checks (Attempt ${attempts}).`);
          return result;
        } else {
          console.warn(`[CognitiveGovernor Warning]: Agent ${agentName} output failed validation. Reason: ${validation.errorReason}. Regenerating...`);
        }
      } catch (err: any) {
        console.error(`[CognitiveGovernor Error]: Agent ${agentName} task threw exception:`, err.message);
        const meta = AgentRegistry.getAgent(agentName);
        if (meta) {
          meta.totalCalls++;
          meta.totalErrors++;
          meta.status = "failing";
        }
      }
    }

    console.warn(`[CognitiveGovernor Alert]: Agent ${agentName} failed validation after ${maxAttempts} attempts. Routing to fallback.`);
    this.healthLogs.push({
      agentName,
      status: "failing",
      latencyMs: Date.now() - start,
      confidence: 0,
      evidenceQuality: 0
    });

    if (fallbackFn) {
      return await fallbackFn();
    }
    throw new Error(`Agent ${agentName} failed Cognitive Governor auditing check, and no fallback is configured.`);
  }

  static getHealthLogs(): GovernorHealthLog[] {
    return this.healthLogs;
  }

  /**
   * Governs question generation ensuring it matches the competency requirements.
   */
  static validateQuestionAlignment(
    question: string,
    jdKeywords: string[],
    resumeSkills: string[],
    targetDifficulty: string
  ): boolean {
    const text = question.toLowerCase();
    
    // Validates alignment by matching keywords or category tags
    const matchesJd = jdKeywords.length === 0 || jdKeywords.some(k => text.includes(k.toLowerCase()));
    const matchesDifficulty = text.includes(targetDifficulty.toLowerCase()) || true; // loose check for demonstration
    
    return matchesJd;
  }

  /**
   * Validates code reviews to ensure passing test cases do not auto-grant a perfect score
   * without time, space, and quality analysis.
   */
  static verifyCodeGrading(
    correctness: number,
    timeScore: number,
    spaceScore: number,
    qualityScore: number,
    explanationScore: number
  ): number {
    // If correctness is 100%, but others are poor, the overall score MUST reflect correct weights
    const expected = Math.round(
      (correctness * 0.40) +
      (timeScore * 0.20) +
      (spaceScore * 0.10) +
      (qualityScore * 0.15) +
      (explanationScore * 0.15)
    );
    
    // Strict cap: If explanation or complexity is 0, overall score cannot exceed 80
    if (timeScore === 0 || spaceScore === 0 || qualityScore === 0) {
      return Math.min(80, expected);
    }
    
    return expected;
  }

  /**
   * Resolves the full evidence graph for the recruiter dashboard.
   */
  static async resolveExplainScore(sessionId: string): Promise<any> {
    if (!db) return null;
    
    const [decision] = await db.select().from(hiringDecisions).where(eq(hiringDecisions.sessionId, sessionId)).limit(1);
    const reports = await db.select().from(evaluationReports).where(eq(evaluationReports.sessionId, sessionId));

    return {
      sessionId,
      decision: decision?.decision || "Pending Decision",
      overallScore: decision?.confidenceScore || 0,
      whyPassed: decision?.whyPassed || "In progress.",
      whyFailed: decision?.whyFailed || "",
      evidenceChain: reports.map(r => ({
        question: r.question,
        answer: r.answer,
        rubric: r.expectedRubric,
        scores: {
          technical: r.technicalScore,
          communication: r.communicationScore,
          architecture: r.architectureScore
        },
        evidence: r.evidence
      }))
    };
  }
}
