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
    // Get the most recent autosave
    const events = await db.select()
      .from(replayEvents)
      .where(eq(replayEvents.sessionId, sessionId))
      .orderBy(replayEvents.createdAt); // We'd ideally want descending, but we can just grab the last one.
    
    // Reverse array to get latest
    const autosaves = events.filter(e => e.eventType === "autosave").reverse();
    
    if (autosaves.length > 0) {
      return { success: true, data: autosaves[0].metadata };
    }
    
    return { success: true, data: null };
  } catch (error) {
    console.error("Failed to fetch session state:", error);
    return { success: false, data: null };
  }
}
