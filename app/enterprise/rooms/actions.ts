"use server";

import { db } from "@/lib/db/adapters/postgres";
import { interviewRooms } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";
import { roomRepository } from "@/lib/db/repositories";
import { revalidatePath } from "next/cache";

import { verifyUserPermission } from "@/lib/auth/rbac";
import { createAuditLog } from "@/lib/auth/audit";

/**
 * Confirms the room exists AND belongs to the given organization.
 * Room ids are opaque UUIDs supplied by the client, so every mutation below
 * must prove tenancy before it touches the row.
 */
async function assertRoomInOrg(roomId: string, orgId: string): Promise<boolean> {
    const rows = await db.select({ id: interviewRooms.id })
        .from(interviewRooms)
        .where(and(
            eq(interviewRooms.id, roomId),
            eq(interviewRooms.organizationId, orgId)
        ))
        .limit(1);
    return rows.length > 0;
}

export async function deleteRoomAction(roomId: string) {
    try {
        const authResult = await verifyUserPermission('delete_room');
        if (!authResult.authorized) {
            return { success: false, error: authResult.error };
        }

        if (!await assertRoomInOrg(roomId, authResult.orgId!)) {
            return { success: false, error: "Room not found" };
        }

        await roomRepository.delete(roomId);

        await createAuditLog({
            userId: authResult.user?.id,
            userEmail: authResult.userEmail,
            organizationId: authResult.orgId,
            action: "delete_room",
            targetType: "room",
            targetId: roomId,
            severity: "warning",
            metadata: { roomId }
        });

        revalidatePath("/enterprise/rooms");
        return { success: true };
    } catch (error) {
        console.error("Failed to delete room:", error);
        return { success: false, error: "Failed to delete room" };
    }
}

export async function pauseRoomAction(roomId: string) {
    try {
        const authResult = await verifyUserPermission('create_room');
        if (!authResult.authorized) {
            return { success: false, error: authResult.error };
        }

        if (!await assertRoomInOrg(roomId, authResult.orgId!)) {
            return { success: false, error: "Room not found" };
        }

        await roomRepository.update(roomId, { status: 'paused' });

        await createAuditLog({
            userId: authResult.user?.id,
            userEmail: authResult.userEmail,
            organizationId: authResult.orgId,
            action: "pause_room",
            targetType: "room",
            targetId: roomId,
            severity: "info",
            metadata: { roomId }
        }).catch(() => {});

        revalidatePath(`/enterprise/rooms/${roomId}`);
        revalidatePath("/enterprise/rooms");
        return { success: true };
    } catch (error: any) {
        console.error("Failed to pause room:", error);
        return { success: false, error: error.message || "Failed to pause room" };
    }
}

export async function resumeRoomAction(roomId: string) {
    try {
        const authResult = await verifyUserPermission('create_room');
        if (!authResult.authorized) {
            return { success: false, error: authResult.error };
        }

        if (!await assertRoomInOrg(roomId, authResult.orgId!)) {
            return { success: false, error: "Room not found" };
        }

        await roomRepository.update(roomId, { status: 'active' });

        await createAuditLog({
            userId: authResult.user?.id,
            userEmail: authResult.userEmail,
            organizationId: authResult.orgId,
            action: "resume_room",
            targetType: "room",
            targetId: roomId,
            severity: "info",
            metadata: { roomId }
        }).catch(() => {});

        revalidatePath(`/enterprise/rooms/${roomId}`);
        revalidatePath("/enterprise/rooms");
        return { success: true };
    } catch (error: any) {
        console.error("Failed to resume room:", error);
        return { success: false, error: error.message || "Failed to resume room" };
    }
}
