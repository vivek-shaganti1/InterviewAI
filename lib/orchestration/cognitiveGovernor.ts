import { AgentRegistry } from "./agentRegistry";

// NOTE: the DB client is intentionally NOT imported at module scope. This module
// is on the hot path of every agent call; a static `@/lib/db/adapters/postgres`
// import dragged a Postgres connection into every one of them. The only method
// that needs the database loads it lazily.

export interface GovernedTaskOptions {
  /**
   * When true, the default validator refuses a score-bearing result that has no
   * accompanying evidence/reason field. Opt in only for agents whose schema
   * actually carries such a field.
   */
  requireEvidence?: boolean;
}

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
   *
   * `options.requireEvidence` opts a task INTO the "no score without evidence"
   * rule. It is off by default on purpose: the previous default rejected any
   * result object containing a key matching /score/ unless it also had a key
   * matching /evidence|reason/. Structured agents such as CodeReview
   * (ten `*_score` fields, prose kept in `*_details`) could therefore never
   * pass, burning three LLM calls per submission before throwing.
   */
  static async executeGovernedTask<T>(
    agentName: string,
    taskFn: () => Promise<T>,
    fallbackFn?: () => Promise<T>,
    validationFn?: (result: T) => { valid: boolean; confidence: number; evidenceQuality: number; errorReason?: string },
    options: GovernedTaskOptions = {}
  ): Promise<T> {
    const overallStart = Date.now();
    let attempts = 0;
    // Governed tasks nest (question graph -> question generator, each with
    // its own inner retries), so 3 attempts here multiplied into as many as 18
    // LLM calls for one question. Two is enough to regenerate a bad output.
    const maxAttempts = 2;

    // Default verification: hiring DECISIONS always require traceability.
    // Score-bearing results are only evidence-checked when the caller opts in.
    const valFn = validationFn || ((res: any) => {
      let valid = true;
      const confidence = 85;
      const evidenceQuality = 80;
      let errorReason = "";

      if (res && typeof res === "object") {
        if (options.requireEvidence) {
          const hasScoreKeys = Object.keys(res).some(k => k.toLowerCase().includes("score"));
          if (hasScoreKeys) {
            const evidenceKey = Object.keys(res).find(k => k.toLowerCase().includes("evidence") || k.toLowerCase().includes("reason"));
            const evidenceVal = evidenceKey ? res[evidenceKey] : null;
            if (!evidenceVal || (typeof evidenceVal === "string" && evidenceVal.length < 10)) {
              valid = false;
              errorReason = "Evidence required for score values was missing or insufficient";
            }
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
      // Latency is measured per ATTEMPT. Measuring from before the retry loop
      // meant attempt 3 reported the cost of attempts 1-3 combined, which
      // permanently corrupted the EWMA in AgentRegistry.
      const attemptStart = Date.now();
      try {
        const result = await taskFn();
        const latency = Date.now() - attemptStart;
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
          meta.latencyMs = meta.totalCalls === 0
            ? latency
            : Math.round((meta.latencyMs * 0.7) + (latency * 0.3));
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
        console.error(`[CognitiveGovernor Error]: Agent ${agentName} task threw exception:`, err?.message ?? err);
        const meta = AgentRegistry.getAgent(agentName);
        if (meta) {
          meta.totalCalls++;
          meta.totalErrors++;
          meta.status = "failing";
        }
        // Rate limited: retrying immediately only burns more of the budget
        // and makes the candidate wait. Go straight to the fallback.
        if (/\[429\]|rate limit/i.test(String(err?.message ?? err))) break;
      }
    }

    console.warn(`[CognitiveGovernor Alert]: Agent ${agentName} failed validation after ${maxAttempts} attempts. Routing to fallback.`);
    this.healthLogs.push({
      agentName,
      status: "failing",
      latencyMs: Date.now() - overallStart,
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

    // Validates alignment by matching keywords or category tags.
    const matchesJd = jdKeywords.length === 0 || jdKeywords.some(k => text.includes(k.toLowerCase()));
    const matchesResume = resumeSkills.length === 0 || resumeSkills.some(k => text.includes(k.toLowerCase()));

    // NOTE: difficulty is deliberately not asserted here. Question text does not
    // contain its own difficulty label, so the old check
    // (`text.includes(targetDifficulty) || true`) could never be false and was
    // dead validation dressed up as a safeguard. Difficulty is gated upstream by
    // the adaptive difficulty agent.
    void targetDifficulty;

    return matchesJd || matchesResume;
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
    // Loaded lazily so the DB client stays off the agent hot path.
    const { db } = await import("@/lib/db/adapters/postgres");
    const { evaluationReports, hiringDecisions } = await import("@/lib/db/schema");
    const { eq } = await import("drizzle-orm");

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
