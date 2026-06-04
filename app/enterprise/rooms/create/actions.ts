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

    // 1. Ensure an organization exists
    let orgs = await db.select().from(organizations).limit(1);
    if (orgs.length === 0) {
        const [newOrg] = await db.insert(organizations).values({
            name: "Acme AI Corp",
            plan: "enterprise",
        }).returning();
        orgs = [newOrg];
    }
    const orgId = orgs[0].id;

    // 2. Ensure a recruiter exists (FK chain: users -> recruiters -> interview_rooms.created_by)
    let recruiterId: string;
    if (user) {
        // Make sure the auth user has a users row
        const existingUser = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
        if (existingUser.length === 0) {
            await db.insert(users).values({
                id: user.id,
                email: user.email || "recruiter@acmeai.com",
                fullName: user.user_metadata?.full_name || "Recruiter",
                role: "recruiter",
            } as any);
        }
        // Make sure a recruiter row exists for this user
        const existingRecruiter = await db.select().from(recruiters).where(eq(recruiters.id, user.id)).limit(1);
        if (existingRecruiter.length === 0) {
            await db.insert(recruiters).values({
                id: user.id,
                department: "Engineering",
            } as any);
        }
        recruiterId = user.id;
    } else {
        // No auth user — use or create a demo recruiter
        const existingRecruiters = await db.select().from(recruiters).limit(1);
        if (existingRecruiters.length > 0) {
            recruiterId = existingRecruiters[0].id;
        } else {
            // Create a demo user + recruiter
            const demoUserId = crypto.randomUUID();
            await db.insert(users).values({
                id: demoUserId,
                email: "demo@acmeai.com",
                fullName: "Demo Recruiter",
                role: "recruiter",
            } as any);
            await db.insert(recruiters).values({
                id: demoUserId,
                department: "Engineering",
            } as any);
            recruiterId = demoUserId;
        }
    }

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
