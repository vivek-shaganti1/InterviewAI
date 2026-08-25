'use server'

import { interviewRepository } from '@/lib/db/repositories'
import { db } from "@/lib/db/adapters/postgres";
import { interviewSessions, candidates, roomCandidates, interviewRooms } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";
import { verifyUserPermission } from "@/lib/auth/rbac";

/**
 * Server actions are publicly callable POST endpoints. Both actions below expose
 * candidate PII, scores and room configuration, so each one authenticates the
 * caller and confirms the session belongs to the caller's organization.
 */
async function assertSessionInOrg(sessionId: string, orgId: string): Promise<boolean> {
  const rows = await db.select({ id: interviewSessions.id })
    .from(interviewSessions)
    .where(and(
      eq(interviewSessions.id, sessionId),
      eq(interviewSessions.organizationId, orgId)
    ))
    .limit(1);
  return rows.length > 0;
}

export async function getSessionTelemetry(sessionId: string) {
  try {
    const authResult = await verifyUserPermission('view_candidates');
    if (!authResult.authorized) {
      return { data: null, error: authResult.error || 'Unauthorized' };
    }

    if (!await assertSessionInOrg(sessionId, authResult.orgId!)) {
      return { data: null, error: 'Session not found' };
    }

    const telemetry = await interviewRepository.getTelemetry(sessionId);
    return { data: telemetry, error: null };
  } catch (err: any) {
    return { data: null, error: err.message || 'Failed to fetch telemetry' };
  }
}

export async function getSessionDetails(sessionId: string) {
  try {
    const authResult = await verifyUserPermission('view_candidates');
    if (!authResult.authorized) {
      return { data: null, error: authResult.error || 'Unauthorized' };
    }

    const sessionRes = await db.select({
      id: interviewSessions.id,
      status: interviewSessions.status,
      roleAppliedFor: interviewSessions.roleAppliedFor,
      candidateId: interviewSessions.candidateId,
      candidateName: candidates.fullName,
      organizationId: candidates.organizationId,
      overallScore: interviewSessions.overallScore,
      hiringDecision: interviewSessions.hiringDecision,
      modelVersion: interviewSessions.modelVersion,
      roomConfig: interviewRooms.roomConfig,
      roomStatus: interviewRooms.status,
    })
    .from(interviewSessions)
    .leftJoin(candidates, eq(interviewSessions.candidateId, candidates.id))
    .leftJoin(roomCandidates, eq(interviewSessions.id, roomCandidates.sessionId))
    .leftJoin(interviewRooms, eq(roomCandidates.roomId, interviewRooms.id))
    .where(and(
      eq(interviewSessions.id, sessionId),
      eq(interviewSessions.organizationId, authResult.orgId!)
    ))
    .limit(1);

    if (sessionRes.length === 0) {
      return { data: null, error: "Session not found" };
    }

    return { data: sessionRes[0], error: null };
  } catch (err: any) {
    return { data: null, error: err.message || 'Failed to fetch session' };
  }
}
