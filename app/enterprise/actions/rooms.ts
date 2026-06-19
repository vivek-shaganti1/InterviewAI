"use server";

import { db } from "@/lib/db/adapters/postgres";
import { candidateInvitations, interviewRooms, organizations, users } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import crypto from "crypto";
import { sendInterviewLinkEmail } from "@/lib/email/resend";
import { createClient } from "@/utils/supabase/server";

export async function inviteCandidateAction(roomId: string, candidateEmail: string, candidateName: string) {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return { success: false, error: "Unauthorized" };

        const dbClient = db!;
        const userRecs = await dbClient.select().from(users).where(eq(users.id, user.id)).limit(1);
        const userRec = userRecs[0];
        if (!userRec || !userRec.organizationId) {
            return { success: false, error: "No organization configured" };
        }

        // Fetch room and verify organizationId matches
        const roomResult = await dbClient.select().from(interviewRooms).where(and(
            eq(interviewRooms.id, roomId),
            eq(interviewRooms.organizationId, userRec.organizationId)
        ));
        if (!roomResult.length) return { success: false, error: "Room not found" };
        
        const room = roomResult[0];
        
        // Generate secure token
        const token = crypto.randomBytes(32).toString('hex');
        
        // Insert invitation
        const inviteResult = await dbClient.insert(candidateInvitations).values({
            organizationId: room.organizationId,
            roomId: room.id,
            candidateEmail,
            candidateName,
            token,
            status: 'pending'
        }).returning();

        // Get Org name
        const orgs = await dbClient.select().from(organizations).where(eq(organizations.id, room.organizationId));
        const orgName = orgs.length ? orgs[0].name : "InterviewAI";
        const roleTitle = room.roomConfig ? (room.roomConfig as any).roleTitle || room.name : room.name;
        
        const baseUrl = process.env.NEXT_PUBLIC_APP_URL;
        if (!baseUrl) throw new Error("NEXT_PUBLIC_APP_URL is not set");
        const inviteUrl = `${baseUrl}/join/${room.roomCode}?token=${token}`;
        
        await sendInterviewLinkEmail(
            candidateEmail,
            candidateName,
            orgName,
            roleTitle,
            inviteUrl,
            room.organizationId,
            undefined,
            user?.email || undefined
        );

        return { success: true, invitation: inviteResult[0] };
    } catch (e: any) {
        console.error("Failed to invite candidate:", e);
        return { success: false, error: e.message || "Failed to invite candidate" };
    }
}

export async function getRoomsAction() {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return { success: false, error: "Unauthorized" };

        const dbClient = db!;
        const userRecs = await dbClient.select().from(users).where(eq(users.id, user.id)).limit(1);
        const userRec = userRecs[0];
        if (!userRec || !userRec.organizationId) {
            return { success: false, error: "No organization found" };
        }

        const rooms = await dbClient.select().from(interviewRooms).where(eq(interviewRooms.organizationId, userRec.organizationId));
        return { success: true, rooms };
    } catch (e: any) {
        console.error("Failed to get rooms:", e);
        return { success: false, error: e.message || "Failed to get rooms" };
    }
}
