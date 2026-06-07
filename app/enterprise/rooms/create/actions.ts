"use server";

import { roomRepository } from "@/lib/db/repositories";
import { RoomConfig, DEFAULT_ROOM_CONFIG } from "@/lib/enterprise/room-config";
import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { db } from "@/lib/db";
import { organizations, recruiters, users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function createRoomAction(data: {
    name: string;
    duration: number;
    questions: number;
    webcamRequired: boolean;
    codingEnabled: boolean;
    codingDifficulty: "Easy" | "Medium" | "Hard" | "Mixed";
    codingQuestions: number;
    codingTime: number;
    codingCategories: string[];
    strictness: number;
    cheatingSensitivity: number;
    interviewerPersona: string;
    weights: { resume: number; jd: number; dsa: number; behavioral: number; systemDesign: number };
}) {
    if (!db) throw new Error("Database not initialized");

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) throw new Error("Unauthorized");

    // Make sure the auth user has a users row
    const existingUser = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
    if (existingUser.length === 0 || !existingUser[0].organizationId) {
        throw new Error("No organization configured. Please complete onboarding first.");
    }

    const orgId = existingUser[0].organizationId;

    // 2. Ensure a recruiter exists (FK chain: users -> recruiters -> interview_rooms.created_by)
    const existingRecruiter = await db.select().from(recruiters).where(eq(recruiters.id, user.id)).limit(1);
    if (existingRecruiter.length === 0) {
        await db.insert(recruiters).values({
            id: user.id,
            department: "Engineering",
        } as any);
    }
    const recruiterId = user.id;

    // 3. Build room config
    const roomConfig: RoomConfig = {
        ...DEFAULT_ROOM_CONFIG,
        webcamRequired: data.webcamRequired,
        authenticSensitivity: data.cheatingSensitivity * 10,
        interviewDuration: data.duration,
        questionCount: data.questions,
        enableCodingRound: data.codingEnabled,
        numberOfCodingQuestions: data.codingEnabled ? data.codingQuestions : 0,
        codingDifficulty: data.codingEnabled ? data.codingDifficulty : 'Mixed',
        codingTimeLimit: data.codingEnabled ? data.codingTime : 30,
        codingCategories: data.codingEnabled ? data.codingCategories : [],
        dsaFocus: data.weights.dsa,
        sysDesignFocus: data.weights.systemDesign,
        behavioralFocus: data.weights.behavioral,
        resumeFocus: data.weights.resume,
        jdFocus: data.weights.jd,
        stressTestIntensity: data.interviewerPersona === 'aggressive' ? 80 : 30,
        behavioralIntensity: data.interviewerPersona === 'startup_cto' ? 'deep' : 'medium',
    };

    // 4. Create the room
    const newRoom = await roomRepository.create({
        organizationId: orgId,
        createdBy: recruiterId,
        name: data.name,
        roomCode: `INT-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        status: "active",
        templateId: null,
        roomConfig,
        maxCandidates: 20,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    revalidatePath("/enterprise/rooms");

    return { success: true, roomId: newRoom.id };
}
