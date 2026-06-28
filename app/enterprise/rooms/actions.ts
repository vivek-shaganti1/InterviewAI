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
