'use server'

import { revalidatePath } from 'next/cache'
import { roomRepository } from '@/lib/db/repositories'
import { db } from '@/lib/db/adapters/postgres'
import { interviewSessions, roomCandidates } from '@/lib/db/schema'
import { and, eq } from 'drizzle-orm'
import { verifyUserPermission } from '@/lib/auth/rbac'

/**
 * Resolves an id coming from the replay UI (which passes an
 * `interview_sessions.id`) into everything `recruiter_notes` actually requires:
 * the owning organization and the matching `room_candidates.id`.
 * Returns null when the session does not belong to the caller's organization.
 */
async function resolveNoteSubject(sessionId: string, orgId: string) {
  const rows = await db.select({
    sessionId: interviewSessions.id,
    organizationId: interviewSessions.organizationId,
    roomCandidateId: roomCandidates.id,
  })
    .from(interviewSessions)
    .leftJoin(roomCandidates, eq(roomCandidates.sessionId, interviewSessions.id))
    .where(and(
      eq(interviewSessions.id, sessionId),
      eq(interviewSessions.organizationId, orgId)
    ))
    .limit(1);

  return rows[0] ?? null;
}

export async function getSessionNotes(sessionId: string) {
  try {
    const authResult = await verifyUserPermission('view_candidates');
    if (!authResult.authorized) {
      return { data: null, error: authResult.error || 'Unauthorized' };
    }

    const subject = await resolveNoteSubject(sessionId, authResult.orgId!);
    if (!subject) {
      return { data: null, error: 'Session not found' };
    }

    // The adapter matches notes on either the session id or the
    // room_candidates id, so prefer the room-candidate key when one exists.
    const notes = await roomRepository.getNotesByCandidate(subject.roomCandidateId ?? subject.sessionId);
    return { data: notes, error: null };
  } catch (err: any) {
    return { data: null, error: err.message || 'Failed to fetch notes' };
  }
}

export async function addCandidateNote(formData: FormData) {
  try {
    const authResult = await verifyUserPermission('view_candidates');
    if (!authResult.authorized) {
      return { data: null, error: authResult.error || 'Unauthorized' };
    }

    // The replay UI sends the interview session id under the `candidateId` key.
    const subjectId = formData.get('candidateId') as string;
    const content = formData.get('content') as string;
    const type = (formData.get('type') as string) || 'general';
    const rawTimestamp = formData.get('timestamp');
    const timestamp = rawTimestamp ? parseInt(rawTimestamp as string, 10) : null;

    if (!subjectId || !content?.trim()) {
      return { data: null, error: 'A note requires a session and content' };
    }

    const subject = await resolveNoteSubject(subjectId, authResult.orgId!);
    if (!subject) {
      return { data: null, error: 'Session not found' };
    }

    const note = await roomRepository.addNote({
      organizationId: subject.organizationId,
      candidateId: subject.roomCandidateId,
      sessionId: subject.sessionId,
      recruiterId: authResult.user!.id,
      content,
      type,
      tags: [type],
      timestamp,
    });

    revalidatePath(`/dashboard/replay/[sessionId]`, 'page')

    return { data: note, error: null }
  } catch (err: any) {
    console.error('Failed to add note:', err);
    return { data: null, error: err.message || 'Failed to add note' }
  }
}
