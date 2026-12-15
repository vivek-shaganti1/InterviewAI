"use server";

import { db } from "@/lib/db/adapters/postgres";
import { replayEvents, interviewSessions } from "@/lib/db/schema";
import { and, desc, eq, ne } from "drizzle-orm";
import { requireSessionAccess } from "@/lib/auth/api-guard";

/**
 * Server actions are public endpoints. Each one checks that the caller is the
 * candidate of this session or a member of its organization; before, anyone
 * with a session id could read the timeline or inject "question_issued" rows
 * that change what a refresh restores.
 */
async function canAccess(sessionId: string): Promise<boolean> {
  if (!sessionId) return false;
  const auth = await requireSessionAccess(sessionId);
  return !auth.response;
}

/**
 * All replayEvents rows written from the candidate client store
 * `eventTimestamp` as **seconds elapsed since interviewSessions.startedAt**.
 * The replay scrubber reads them back with the same meaning.
 */
async function getSessionStartedAt(sessionId: string): Promise<Date | null> {
  const rows = await db
    .select({ startedAt: interviewSessions.startedAt })
    .from(interviewSessions)
    .where(eq(interviewSessions.id, sessionId))
    .limit(1);
  return rows[0]?.startedAt ? new Date(rows[0].startedAt) : null;
}

function relativeSeconds(startedAt: Date | null): number {
  if (!startedAt) return 0;
  return Math.max(0, Math.floor((Date.now() - startedAt.getTime()) / 1000));
}

export async function syncSessionStateAction(sessionId: string, payload: any) {
  try {
    // Basic validation
    if (!sessionId) throw new Error("Missing sessionId");
    if (!(await canAccess(sessionId))) return { success: false };

    const startedAt = await getSessionStartedAt(sessionId);

    // We use replayEvents to store a generic 'autosave' event which contains
    // the current transcript, code state, and behavioral stats.
    await db.insert(replayEvents).values({
      sessionId,
      eventType: "autosave",
      // seconds elapsed since the session started (see note above)
      eventTimestamp: relativeSeconds(startedAt),
      metadata: payload,
    });

    return { success: true };
  } catch (error) {
    console.error("Failed to sync session state:", error);
    return { success: false };
  }
}

export async function getLatestSessionStateAction(sessionId: string) {
  try {
    if (!(await canAccess(sessionId))) return { success: false, data: null, session: null, events: [] };
    const [events, latestAutosave, sessionRows] = await Promise.all([
      db
        .select()
        .from(replayEvents)
        .where(and(eq(replayEvents.sessionId, sessionId), ne(replayEvents.eventType, "autosave")))
        .orderBy(replayEvents.createdAt),
      db
        .select({ metadata: replayEvents.metadata })
        .from(replayEvents)
        .where(and(eq(replayEvents.sessionId, sessionId), eq(replayEvents.eventType, "autosave")))
        .orderBy(desc(replayEvents.createdAt))
        .limit(1),
      db
        .select({
          startedAt: interviewSessions.startedAt,
          completedAt: interviewSessions.completedAt,
          status: interviewSessions.status,
        })
        .from(interviewSessions)
        .where(eq(interviewSessions.id, sessionId))
        .limit(1),
    ]);

    const timelineEvents = events;

    return {
      success: true,
      data: latestAutosave.length > 0 ? latestAutosave[0].metadata : null,
      session: sessionRows[0]
        ? {
            startedAt: sessionRows[0].startedAt,
            completedAt: sessionRows[0].completedAt,
            status: sessionRows[0].status,
          }
        : null,
      events: timelineEvents.map(e => {
        const date = e.createdAt ? new Date(e.createdAt) : new Date();
        const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const metadata = e.metadata as any || {};
        return {
          time: timeStr,
          type: e.eventType,
          msg: metadata.message || metadata.action || `Event: ${e.eventType}`,
          alert: ["fullscreen_exit", "tab_switch", "copy_attempt", "paste_attempt", "focus_loss", "right_click_attempt"].includes(e.eventType)
        };
      })
    };
  } catch (error) {
    console.error("Failed to fetch session state:", error);
    return { success: false, data: null, session: null, events: [] };
  }
}
