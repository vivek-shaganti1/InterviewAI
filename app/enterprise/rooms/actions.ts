"use server";

import { roomRepository } from "@/lib/db/repositories";
import { revalidatePath } from "next/cache";
import { verifyUserPermission } from "@/lib/auth/rbac";
import { createAuditLog } from "@/lib/auth/audit";
import { RoomConfig } from "@/lib/enterprise/room-config";
import { generateRoomCode } from "@/lib/enterprise/room-config";

export async function updateRoomAction(
    roomId: string,
    data: {
        name: string;
        maxCandidates: number;
        roomConfig: Partial<RoomConfig> & Record<string, any>;
    }
) {
    try {
        const authResult = await verifyUserPermission('manage_settings');
        if (!authResult.authorized) {
            return { success: false, error: authResult.error };
        }

        const existingRoom = await roomRepository.findById(roomId);
        if (!existingRoom) {
            return { success: false, error: "Room not found" };
        }

        const mergedConfig = {
            ...(existingRoom.roomConfig as Record<string, any> || {}),
            ...data.roomConfig
        };

        const updated = await roomRepository.update(roomId, {
            name: data.name,
            maxCandidates: data.maxCandidates,
            roomConfig: mergedConfig as any
        });

        await createAuditLog({
            userId: authResult.user?.id,
            userEmail: authResult.userEmail,
            organizationId: authResult.orgId,
            action: "update_room_config",
            targetType: "room",
            targetId: roomId,
            severity: "info",
            metadata: { roomId, name: data.name }
        });

        revalidatePath(`/enterprise/rooms/${roomId}`);
        revalidatePath("/enterprise/rooms");
        return { success: true, room: updated };
    } catch (error) {
        console.error("Failed to update room:", error);
        return { success: false, error: "Failed to update room settings" };
    }
}

export async function archiveRoomAction(roomId: string) {
    try {
        const authResult = await verifyUserPermission('manage_settings');
        if (!authResult.authorized) {
            return { success: false, error: authResult.error };
        }

        await roomRepository.update(roomId, { status: 'archived' });

        await createAuditLog({
            userId: authResult.user?.id,
            userEmail: authResult.userEmail,
            organizationId: authResult.orgId,
            action: "archive_room",
            targetType: "room",
            targetId: roomId,
            severity: "warning",
            metadata: { roomId }
        });

        revalidatePath(`/enterprise/rooms/${roomId}`);
        revalidatePath("/enterprise/rooms");
        return { success: true };
    } catch (error) {
        console.error("Failed to archive room:", error);
        return { success: false, error: "Failed to archive room" };
    }
}

export async function duplicateRoomAction(roomId: string) {
    try {
        const authResult = await verifyUserPermission('create_room');
        if (!authResult.authorized) {
            return { success: false, error: authResult.error };
        }

        const existingRoom = await roomRepository.findById(roomId);
        if (!existingRoom) {
            return { success: false, error: "Room to duplicate not found" };
        }

        const newCode = `INT-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

        const newRoom = await roomRepository.create({
            organizationId: existingRoom.organizationId,
            createdBy: authResult.user!.id,
            name: `${existingRoom.name} (Copy)`,
            roomCode: newCode,
            status: "active",
            templateId: existingRoom.templateId,
            roomConfig: existingRoom.roomConfig,
            maxCandidates: existingRoom.maxCandidates,
            expiresAt: existingRoom.expiresAt ? new Date(existingRoom.expiresAt) : null,
        });

        await createAuditLog({
            userId: authResult.user?.id,
            userEmail: authResult.userEmail,
            organizationId: authResult.orgId,
            action: "duplicate_room",
            targetType: "room",
            targetId: newRoom.id,
            severity: "info",
            metadata: { originalRoomId: roomId, newRoomId: newRoom.id }
        });

        revalidatePath("/enterprise/rooms");
        return { success: true, roomId: newRoom.id };
    } catch (error) {
        console.error("Failed to duplicate room:", error);
        return { success: false, error: "Failed to duplicate room" };
    }
}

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
