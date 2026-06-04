"use server";

import { db } from "@/lib/db/adapters/postgres";
import { sessionRecordings, interviewSessions, roomCandidates } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";

export async function saveSessionRecordingAction(sessionId: string, recordingType: string, storageUrl: string, timestamp?: number) {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            return { success: false, error: "auth_required" };
        }

        // Fetch session to get organizationId, candidateId
        const sessions = await db.select().from(interviewSessions).where(eq(interviewSessions.id, sessionId));
        if (!sessions.length) return { success: false, error: "Session not found" };
        const session = sessions[0];

        // Look up roomId from roomCandidates
        const roomCandidateRows = await db.select({ roomId: roomCandidates.roomId })
            .from(roomCandidates)
            .where(eq(roomCandidates.sessionId, sessionId))
            .limit(1);
        const roomId = roomCandidateRows[0]?.roomId || session.organizationId; // fallback to orgId if no room link

        await db.insert(sessionRecordings).values({
            sessionId: session.id,
            organizationId: session.organizationId,
            candidateId: session.candidateId,
            roomId,
            recordingType,
            storageUrl,
            timestamp
        });

        return { success: true };
    } catch (e: any) {
        console.error("Failed to save recording:", e);
        return { success: false, error: e.message || "Failed to save recording" };
    }
}

export async function uploadRecordingBuffer(formData: FormData) {
    try {
        const file = formData.get("file") as File;
        const sessionId = formData.get("sessionId") as string;
        const recordingType = formData.get("recordingType") as string;
        
        if (!file || !sessionId || !recordingType) {
            return { success: false, error: "Missing required fields" };
        }

        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            return { success: false, error: "auth_required" };
        }

        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        
        const fileExt = file.name.split('.').pop() || "webm";
        const fileName = `${sessionId}/${recordingType}_${Date.now()}.${fileExt}`;

        const { data, error } = await supabase.storage
            .from("recordings")
            .upload(fileName, buffer, {
                contentType: file.type || "video/webm",
                upsert: true,
            });

        if (error) {
            throw error;
        }

        const { data: publicUrlData } = supabase.storage.from("recordings").getPublicUrl(fileName);
        
        // Also save to database
        await saveSessionRecordingAction(sessionId, recordingType, publicUrlData.publicUrl);

        return { success: true, url: publicUrlData.publicUrl };
    } catch (e: any) {
        console.error("Failed to upload recording:", e);
        return { success: false, error: e.message || "Failed to upload recording" };
    }
}
