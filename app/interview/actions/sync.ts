"use server";

import { db } from "@/lib/db/adapters/postgres";
import { replayEvents, interviewSessions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function syncSessionStateAction(sessionId: string, payload: any) {
  try {
    // Basic validation
    if (!sessionId) throw new Error("Missing sessionId");

    // We use replayEvents to store a generic 'autosave' event which contains
    // the current transcript, code state, and behavioral stats.
    await db.insert(replayEvents).values({
      sessionId,
      eventType: "autosave",
      eventTimestamp: Math.floor(Date.now() / 1000), // absolute for now, or relative if you track start time
      metadata: payload,
    });

    // We can also update interviewSessions.updatedAt if we had one, but we don't.
    // So this is sufficient.
    return { success: true };
  } catch (error) {
    console.error("Failed to sync session state:", error);
    return { success: false };
  }
}

export async function getLatestSessionStateAction(sessionId: string) {
  try {
    // Get all events
    const events = await db.select()
      .from(replayEvents)
      .where(eq(replayEvents.sessionId, sessionId))
      .orderBy(replayEvents.createdAt);
    
    const autosaves = events.filter(e => e.eventType === "autosave").reverse();
    const timelineEvents = events.filter(e => e.eventType !== "autosave");
    
    return { 
      success: true, 
      data: autosaves.length > 0 ? autosaves[0].metadata : null,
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
    return { success: false, data: null, events: [] };
  }
}
