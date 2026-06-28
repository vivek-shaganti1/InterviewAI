import { db } from "@/lib/db/adapters/postgres";
import { evaluationReports, hiringDecisions, interviewSessions, candidates } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export interface EvidenceNode {
  id: string;
  type: "question" | "rubric" | "answer" | "evidence" | "score" | "decision";
  label: string;
  details?: any;
}

export interface EvidenceEdge {
  source: string;
  target: string;
  relationship: string;
}

export interface TraceableEvidenceGraph {
  sessionId: string;
  candidateName: string;
  roleAppliedFor: string;
  nodes: EvidenceNode[];
  edges: EvidenceEdge[];
}

export class EvidenceGraphManager {
  /**
   * Constructs a fully traceable Directed Acyclic Graph (DAG) for recruiter audits.
   * Maps Question -> Expected Rubric -> Candidate Answer -> Evaluation Evidence -> Agent Score -> Final Decision.
   */
  static async getTraceableGraph(sessionId: string): Promise<TraceableEvidenceGraph | null> {
    if (!db) return null;

    try {
      // 1. Fetch Session & Candidate Info
      const [session] = await db.select().from(interviewSessions).where(eq(interviewSessions.id, sessionId)).limit(1);
      if (!session) return null;

      const [candidate] = await db.select().from(candidates).where(eq(candidates.id, session.candidateId)).limit(1);
      const candidateName = candidate?.fullName || "Candidate";

      // 2. Fetch all evaluation reports
      const reports = await db.select().from(evaluationReports).where(eq(evaluationReports.sessionId, sessionId));

      // 3. Fetch final hiring decision
      const [decision] = await db.select().from(hiringDecisions).where(eq(hiringDecisions.sessionId, sessionId)).limit(1);

      const nodes: EvidenceNode[] = [];
      const edges: EvidenceEdge[] = [];

      // Add final decision node
      const decisionNodeId = `decision-${sessionId}`;
      if (decision) {
        nodes.push({
          id: decisionNodeId,
          type: "decision",
          label: `Hiring Outcome: ${decision.decision} (${decision.confidenceScore}%)`,
          details: {
            summary: decision.executiveSummary,
            whyPassed: decision.whyPassed,
            whyFailed: decision.whyFailed
          }
        });
      }

      // 4. Trace each question segment
      reports.forEach((rep, idx) => {
        const qId = `q-${rep.id}`;
        const rId = `rubric-${rep.id}`;
        const aId = `ans-${rep.id}`;
        const eId = `ev-${rep.id}`;
        const sId = `score-${rep.id}`;

        // Nodes
        nodes.push({
          id: qId,
          type: "question",
          label: `Q${idx + 1}: ${rep.question.slice(0, 45)}...`,
          details: { fullQuestion: rep.question }
        });

        nodes.push({
          id: rId,
          type: "rubric",
          label: `Expected Rubric ${idx + 1}`,
          details: { expectedRubric: rep.expectedRubric || "Technical concept matching." }
        });

        nodes.push({
          id: aId,
          type: "answer",
          label: `Candidate Answer ${idx + 1}`,
          details: { answer: rep.answer }
        });

        nodes.push({
          id: eId,
          type: "evidence",
          label: `Evaluation Evidence ${idx + 1}`,
          details: { evidence: rep.evidence || { reasoning: "Passed baseline metrics." } }
        });

        nodes.push({
          id: sId,
          type: "score",
          label: `Scores: Tech: ${rep.technicalScore}, Comm: ${rep.communicationScore}`,
          details: {
            technicalScore: rep.technicalScore,
            communicationScore: rep.communicationScore,
            architectureScore: rep.architectureScore,
            authenticityScore: rep.authenticityScore
          }
        });

        // Edges
        edges.push({ source: qId, target: rId, relationship: "evaluated_by" });
        edges.push({ source: rId, target: aId, relationship: "compared_with" });
        edges.push({ source: aId, target: eId, relationship: "generated_evidence" });
        edges.push({ source: eId, target: sId, relationship: "scored_as" });

        if (decision) {
          edges.push({ source: sId, target: decisionNodeId, relationship: "contributed_to" });
        }
      });

      return {
        sessionId,
        candidateName,
        roleAppliedFor: session.roleAppliedFor,
        nodes,
        edges
      };
    } catch (err) {
      console.error("[EvidenceGraphManager Error]:", err);
      return null;
    }
  }
}
