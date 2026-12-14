/**
 * Server-side reads for the recruiter decision workflow. Every query is scoped
 * to the caller's organization; callers pass the orgId they already verified.
 */
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db/adapters/postgres";
import { auditTrail, interviewRooms, roomCandidates } from "@/lib/db/schema";
import {
  HIRING_DECISION_AUDIT_ACTION,
  isDecisionAction,
  isPipelineStage,
  type DecisionAction,
  type PipelineStage,
  type HiringDecisionAuditMetadata,
  type Rubric,
} from "./pipeline";

export interface DecisionHistoryEntry {
  id: string;
  createdAt: string; // ISO, serializable for client components
  action: DecisionAction;
  from: PipelineStage;
  to: PipelineStage;
  aiDecision: string | null;
  aiScore: number | null;
  overridesAi: boolean;
  reason: string | null;
  rubric: Rubric | null;
  notifyCandidate: boolean;
  decidedByEmail: string | null;
  decidedByRole: string | null;
  /** The room application (room_candidates.id) the decision was made on. */
  roomCandidateId: string | null;
}

function toEntry(row: { id: string; createdAt: Date; metadata: unknown }): DecisionHistoryEntry | null {
  const m = (row.metadata ?? {}) as Partial<Record<keyof HiringDecisionAuditMetadata, unknown>>;
  if (!isDecisionAction(m.action) || !isPipelineStage(m.from) || !isPipelineStage(m.to)) return null;
  return {
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    action: m.action,
    from: m.from,
    to: m.to,
    aiDecision: typeof m.aiDecision === "string" ? m.aiDecision : null,
    aiScore: typeof m.aiScore === "number" ? m.aiScore : null,
    overridesAi: m.overridesAi === true,
    reason: typeof m.reason === "string" && m.reason ? m.reason : null,
    rubric: m.rubric && typeof m.rubric === "object" ? (m.rubric as Rubric) : null,
    notifyCandidate: m.notifyCandidate === true,
    decidedByEmail: typeof m.decidedByEmail === "string" ? m.decidedByEmail : null,
    decidedByRole: typeof m.decidedByRole === "string" ? m.decidedByRole : null,
    roomCandidateId: typeof m.roomCandidateId === "string" ? m.roomCandidateId : null,
  };
}

/** Full decision history for one candidate (candidates.id), newest first. */
export async function getDecisionHistory(orgId: string, candidateId: string): Promise<DecisionHistoryEntry[]> {
  const rows = await db
    .select({ id: auditTrail.id, createdAt: auditTrail.createdAt, metadata: auditTrail.metadata })
    .from(auditTrail)
    .where(and(
      eq(auditTrail.organizationId, orgId),
      eq(auditTrail.candidateId, candidateId),
      eq(auditTrail.action, HIRING_DECISION_AUDIT_ACTION),
    ))
    .orderBy(desc(auditTrail.createdAt));
  return rows.map(toEntry).filter((e): e is DecisionHistoryEntry => e !== null);
}

/** Latest decision per candidate, for list views. */
export async function getLatestDecisions(
  orgId: string,
  candidateIds: string[],
  roomCandidateIdByCandidate?: Map<string, string>,
): Promise<Map<string, DecisionHistoryEntry>> {
  const out = new Map<string, DecisionHistoryEntry>();
  if (candidateIds.length === 0) return out;
  const rows = await db
    .select({ id: auditTrail.id, candidateId: auditTrail.candidateId, createdAt: auditTrail.createdAt, metadata: auditTrail.metadata })
    .from(auditTrail)
    .where(and(
      eq(auditTrail.organizationId, orgId),
      eq(auditTrail.action, HIRING_DECISION_AUDIT_ACTION),
      inArray(auditTrail.candidateId, candidateIds),
    ))
    .orderBy(desc(auditTrail.createdAt));
  for (const r of rows) {
    if (!r.candidateId) continue;
    const e = toEntry(r);
    if (!e) continue;
    // One person can apply to several rooms. When the caller says which room
    // application it is showing, only that application's decisions count.
    const wanted = roomCandidateIdByCandidate?.get(r.candidateId);
    if (wanted && e.roomCandidateId && e.roomCandidateId !== wanted) continue;
    if (!out.has(r.candidateId)) out.set(r.candidateId, e);
  }
  return out;
}

export type RoomCandidateRow = {
  id: string;
  roomId: string;
  sessionId: string | null;
  status: string;
  pipelineStatus: string;
  overallScore: number | null;
};

/** room_candidates rows for the given sessions, restricted to the org's rooms. */
export async function getRoomCandidatesForSessions(orgId: string, sessionIds: string[]): Promise<Map<string, RoomCandidateRow>> {
  const out = new Map<string, RoomCandidateRow>();
  if (sessionIds.length === 0) return out;
  const rows = await db
    .select({
      id: roomCandidates.id,
      roomId: roomCandidates.roomId,
      sessionId: roomCandidates.sessionId,
      status: roomCandidates.status,
      pipelineStatus: roomCandidates.pipelineStatus,
      overallScore: roomCandidates.overallScore,
    })
    .from(roomCandidates)
    .innerJoin(interviewRooms, eq(interviewRooms.id, roomCandidates.roomId))
    .where(and(eq(interviewRooms.organizationId, orgId), inArray(roomCandidates.sessionId, sessionIds)));
  for (const r of rows) {
    if (r.sessionId && !out.has(r.sessionId)) out.set(r.sessionId, r);
  }
  return out;
}
