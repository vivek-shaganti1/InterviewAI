'use server'

import { interviewRepository } from '@/lib/db/repositories'
import { db } from "@/lib/db/adapters/postgres";
import { interviewSessions, candidates, roomCandidates, interviewRooms } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function getSessionTelemetry(sessionId: string) {
  try {
    const telemetry = await interviewRepository.getTelemetry(sessionId);
    return { data: telemetry, error: null };
  } catch (err: any) {
    return { data: null, error: err.message || 'Failed to fetch telemetry' };
  }
}

export async function getSessionDetails(sessionId: string) {
  try {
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
    .where(eq(interviewSessions.id, sessionId))
    .limit(1);

    if (sessionRes.length === 0) {
      return { data: null, error: "Session not found" };
    }

    return { data: sessionRes[0], error: null };
  } catch (err: any) {
    return { data: null, error: err.message || 'Failed to fetch session' };
  }
}
