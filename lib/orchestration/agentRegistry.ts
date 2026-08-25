export interface AgentMetadata {
  name: string;
  role: string;
  version: string;
  status: "healthy" | "degraded" | "failing";
  lastActive: Date;
  latencyMs: number;
  totalCalls: number;
  totalErrors: number;
}

export class AgentRegistry {
  private static registry: Map<string, AgentMetadata> = new Map();

  static initialize() {
    const agents = [
      { name: "ResumeIntelligence", role: "Resume Parsing & Knowledge Graphs", version: "v1.0" },
      { name: "JDIntelligence", role: "Job Competency Mapping", version: "v1.0" },
      { name: "GapAnalysis", role: "Matched & Missing Skills Mapping", version: "v1.0" },
      { name: "InterviewPlanner", role: "A/B Blueprint Sequencing", version: "v1.1" },
      { name: "QuestionGenerator", role: "Contextual JD Question Delivery", version: "v1.0" },
      { name: "AdaptiveDifficulty", role: "Real-time Escalation Gating", version: "v1.2" },
      { name: "CodingAssessment", role: "Deterministic Repository Gating", version: "v1.0" },
      { name: "CodeReview", role: "Judge0 Compilation Grading", version: "v1.1" },
      { name: "IntegrityEngine", role: "Browser & Proctoring Penalty Monitor", version: "v1.0" },
      { name: "CommunicationEngine", role: "Voice Filler & Pacing Evaluator", version: "v1.0" },
      { name: "VisionEngine", role: "Gaze, Attention & Face Tracker", version: "v1.0" },
      { name: "HiringDecision", role: "Explainable Consensus Reporting", version: "v1.3" },
      { name: "TruthEngine", role: "Factual Accuracy & Logical Audit", version: "v1.0" }
    ];

    for (const a of agents) {
      if (!this.registry.has(a.name)) {
        this.registry.set(a.name, {
          name: a.name,
          role: a.role,
          version: a.version,
          status: "healthy",
          lastActive: new Date(),
          latencyMs: 0,
          totalCalls: 0,
          totalErrors: 0
        });
      }
    }
  }

  static getAgent(name: string): AgentMetadata | undefined {
    if (this.registry.size === 0) this.initialize();
    return this.registry.get(name);
  }

  static registerAgent(meta: AgentMetadata) {
    this.registry.set(meta.name, meta);
  }

  static getAllAgents(): AgentMetadata[] {
    if (this.registry.size === 0) this.initialize();
    return Array.from(this.registry.values());
  }

  /**
   * Controller wrapper that runs an agent action, measures execution metrics,
   * updates health statuses, and executes fallbacks.
   */
  static async runControlledTask<T>(
    agentName: string,
    taskFn: () => Promise<T>,
    fallbackFn?: () => Promise<T>,
    options?: { requireEvidence?: boolean }
  ): Promise<T> {
    if (this.registry.size === 0) this.initialize();

    // Dynamically import CognitiveGovernorAgent to avoid circular dependency
    const { CognitiveGovernorAgent } = await import("./cognitiveGovernor");
    return await CognitiveGovernorAgent.executeGovernedTask(agentName, taskFn, fallbackFn, undefined, options);
  }

  static getHealthReport() {
    if (this.registry.size === 0) this.initialize();
    const list = this.getAllAgents();
    const healthyCount = list.filter(a => a.status === "healthy").length;
    const degradedCount = list.filter(a => a.status === "degraded").length;
    const failingCount = list.filter(a => a.status === "failing").length;

    return {
      totalAgents: list.length,
      healthyCount,
      degradedCount,
      failingCount,
      report: list.map(a => ({
        name: a.name,
        version: a.version,
        status: a.status,
        latencyMs: a.latencyMs,
        successRate: a.totalCalls > 0 ? `${(((a.totalCalls - a.totalErrors) / a.totalCalls) * 100).toFixed(1)}%` : "N/A"
      }))
    };
  }
}
