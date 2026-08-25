"use server";

import { db } from "@/lib/db/adapters/postgres";
import { replayEvents, interviewSessions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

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

/**
 * Persist the question that has just been put in front of the candidate so a
 * mid-interview refresh can restore it. The event index is the position of the
 * question inside the questions array (which equals history.length while the
 * question is still unanswered).
 */
export async function recordQuestionIssuedAction(
  sessionId: string,
  question: {
    index: number;
    questionText: string;
    questionType?: string;
    codingMetadata?: any;
  }
) {
  try {
    if (!sessionId || !question?.questionText) {
      return { success: false };
    }

    const startedAt = await getSessionStartedAt(sessionId);

    await db.insert(replayEvents).values({
      sessionId,
      eventType: "question_issued",
      eventTimestamp: relativeSeconds(startedAt),
      metadata: {
        message: question.questionText,
        index: question.index,
        questionText: question.questionText,
        questionType: question.questionType || "text",
        codingMetadata: question.codingMetadata || null,
      },
    });

    return { success: true };
  } catch (error) {
    console.error("Failed to record issued question:", error);
    return { success: false };
  }
}

/**
 * Returns the most recently issued question for this session, so the client can
 * decide whether it is still unanswered and needs to be restored after a reload.
 */
export async function getIssuedQuestionsAction(sessionId: string) {
  try {
    if (!sessionId) return { success: false, questions: [] as any[] };

    const events = await db
      .select()
      .from(replayEvents)
      .where(eq(replayEvents.sessionId, sessionId))
      .orderBy(replayEvents.createdAt);

    const questions = events
      .filter((e) => e.eventType === "question_issued")
      .map((e) => {
        const metadata = (e.metadata as any) || {};
        return {
          index: typeof metadata.index === "number" ? metadata.index : 0,
          questionText: metadata.questionText || metadata.message || "",
          questionType: metadata.questionType || "text",
          codingMetadata: metadata.codingMetadata || null,
        };
      })
      .filter((q) => q.questionText);

    return { success: true, questions };
  } catch (error) {
    console.error("Failed to load issued questions:", error);
    return { success: false, questions: [] as any[] };
  }
}

export async function getLatestSessionStateAction(sessionId: string) {
  try {
    const [events, sessionRows] = await Promise.all([
      db
        .select()
        .from(replayEvents)
        .where(eq(replayEvents.sessionId, sessionId))
        .orderBy(replayEvents.createdAt),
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

    const autosaves = events.filter(e => e.eventType === "autosave").reverse();
    const timelineEvents = events.filter(e => e.eventType !== "autosave");

    return {
      success: true,
      data: autosaves.length > 0 ? autosaves[0].metadata : null,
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
