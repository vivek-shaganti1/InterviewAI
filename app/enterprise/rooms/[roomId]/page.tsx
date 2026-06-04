import { roomRepository } from "@/lib/db/repositories";
import { RoomDetailClient } from "./RoomDetailClient";

export const dynamic = 'force-dynamic';

export default async function RoomDetailPage({ params }: { params: Promise<{ roomId: string }> }) {
    const { roomId } = await params;
    
    // Postgres strictly requires UUIDs, so intercept non-UUID URLs
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(roomId);
    
    let room = null;
    let candidates: any[] = [];
    
    if (isUuid) {
        try {
            room = await roomRepository.findById(roomId);
            if (room) {
                candidates = await roomRepository.getCandidates(roomId);
            }
        } catch (e) {
            console.error("Failed to fetch room:", e);
        }
    }

    return <RoomDetailClient room={room} candidates={candidates} />;
}
