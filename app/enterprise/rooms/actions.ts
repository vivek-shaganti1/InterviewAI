"use server";

import { roomRepository } from "@/lib/db/repositories";
import { revalidatePath } from "next/cache";

export async function deleteRoomAction(roomId: string) {
    try {
        await roomRepository.delete(roomId);
        revalidatePath("/enterprise/rooms");
        return { success: true };
    } catch (error) {
        console.error("Failed to delete room:", error);
        return { success: false, error: "Failed to delete room" };
    }
}
