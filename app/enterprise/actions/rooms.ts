"use server";

import { db } from "@/lib/db/adapters/postgres";
import { candidateInvitations, interviewRooms, organizations } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import crypto from "crypto";
import { EmailService } from "@/lib/email/email.service";

export async function inviteCandidateAction(roomId: string, candidateEmail: string, candidateName: string) {
    try {
        // Fetch room to get organizationId
        const roomResult = await db.select().from(interviewRooms).where(eq(interviewRooms.id, roomId));
        if (!roomResult.length) return { success: false, error: "Room not found" };
        
        const room = roomResult[0];
        
        // Generate secure token
        const token = require('crypto').randomBytes(32).toString('hex');
        
        // Insert invitation
        const inviteResult = await db.insert(candidateInvitations).values({
            organizationId: room.organizationId,
            roomId: room.id,
            candidateEmail,
            candidateName,
            token,
            status: 'pending'
        }).returning();

        // Get Org name
        const orgs = await db.select().from(organizations).where(eq(organizations.id, room.organizationId));
        const orgName = orgs.length ? orgs[0].name : "InterviewAI";
        const roleTitle = room.roomConfig ? (room.roomConfig as any).roleTitle || room.name : room.name;
        
        // Use an env variable for base URL if available, else hardcode for local/demo
        const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
        const inviteUrl = `${baseUrl}/join/${room.roomCode}?token=${token}`;
        
        await EmailService.sendInvitation(candidateEmail, {
            candidateName,
            orgName,
            roleTitle,
            inviteUrl,
            expiryHours: 48
        });

        return { success: true, invitation: inviteResult[0] };
    } catch (e: any) {
        console.error("Failed to invite candidate:", e);
        return { success: false, error: e.message || "Failed to invite candidate" };
    }
}
