"use server";

import { roomRepository } from "@/lib/db/repositories";
import { revalidatePath } from "next/cache";

import { verifyUserPermission } from "@/lib/auth/rbac";
import { createAuditLog } from "@/lib/auth/audit";

export async function deleteRoomAction(roomId: string) {
    try {
        const authResult = await verifyUserPermission('delete_room');
        if (!authResult.authorized) {
            return { success: false, error: authResult.error };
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
        await roomRepository.update(roomId, { status: 'paused' });
        
        await createAuditLog({
            userId: authResult?.user?.id || 'system',
            userEmail: authResult?.userEmail || 'system',
            organizationId: authResult?.orgId || 'system',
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
        await roomRepository.update(roomId, { status: 'active' });
        
        await createAuditLog({
            userId: authResult?.user?.id || 'system',
            userEmail: authResult?.userEmail || 'system',
            organizationId: authResult?.orgId || 'system',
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
