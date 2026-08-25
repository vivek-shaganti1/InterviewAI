"use server";

import { roomRepository } from "@/lib/db/repositories";
import {
    RoomConfig,
    DEFAULT_ROOM_CONFIG,
    sensitivityToAntiCheatLevel,
    strictnessToTelemetryLevel,
    withRoomCodeRetry,
} from "@/lib/enterprise/room-config";
import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { db } from "@/lib/db";
import { organizations, recruiters, users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

import { verifyUserPermission } from "@/lib/auth/rbac";
import { createAuditLog } from "@/lib/auth/audit";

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
    jobDescription: string;
    experienceLevel: string;
    skillsRequired: string[];
    interviewType: string;
    difficulty: string;
    department?: string;
    employmentType?: string;
}) {
    if (!db) throw new Error("Database not initialized");

    const authResult = await verifyUserPermission('create_room');
    if (!authResult.authorized) {
        throw new Error(authResult.error);
    }

    const orgId = authResult.orgId!;
    const userId = authResult.user!.id;

    // 2. Ensure a recruiter exists (FK chain: users -> recruiters -> interview_rooms.created_by)
    const existingRecruiter = await db.select().from(recruiters).where(eq(recruiters.id, userId)).limit(1);
    if (existingRecruiter.length === 0) {
        await db.insert(recruiters).values({
            id: userId,
            department: "Engineering",
        } as any);
    }
    const recruiterId = userId;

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
        roleTitle: data.name,
        jobDescription: data.jobDescription,
        experienceLevel: data.experienceLevel,
        skillsRequired: data.skillsRequired,
        interviewType: data.interviewType,
        difficulty: data.difficulty,
        // Previously collected by the form and then dropped: the Strictness
        // slider affected nothing, and department/employmentType were never sent.
        telemetryStrictness: strictnessToTelemetryLevel(data.strictness),
        antiCheatingLevel: sensitivityToAntiCheatLevel(data.cheatingSensitivity),
        department: data.department,
        employmentType: data.employmentType,
    };

    // 4. Create the room. room_code is UNIQUE and is also the join credential,
    // so it is generated with a CSPRNG and retried on collision instead of
    // surfacing a raw Postgres 23505 to the recruiter.
    const newRoom = await withRoomCodeRetry((roomCode) => roomRepository.create({
        organizationId: orgId,
        createdBy: recruiterId,
        name: data.name,
        roomCode,
        status: "active",
        templateId: null,
        roomConfig,
        maxCandidates: 20,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    }));

    await createAuditLog({
        userId: authResult.user?.id,
        userEmail: authResult.userEmail,
        organizationId: authResult.orgId,
        action: "create_room",
        targetType: "room",
        targetId: newRoom.id,
        severity: "info",
        metadata: { name: data.name, codingEnabled: data.codingEnabled }
    });

    revalidatePath("/enterprise/rooms");

    return { success: true, roomId: newRoom.id };
}
