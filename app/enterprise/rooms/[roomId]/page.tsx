import { db } from "@/lib/db";
import { codingReviews, evaluationReports, interviewRooms, users } from "@/lib/db/schema";
import { and, eq, inArray, sql } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { roomRepository } from "@/lib/db/repositories";
import { RoomDetailClient } from "./RoomDetailClient";

export const dynamic = 'force-dynamic';

export default async function RoomDetailPage({ params }: { params: Promise<{ roomId: string }> }) {
    const { roomId } = await params;

    // Postgres strictly requires UUIDs, so intercept non-UUID URLs
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(roomId);
    if (!isUuid) {
        notFound();
    }

    const dbClient = db!;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        redirect("/login");
    }

    const userRecs = await dbClient.select().from(users).where(eq(users.id, user.id)).limit(1);
    const userRec = userRecs[0];
    if (!userRec || !userRec.organizationId) {
        redirect("/onboarding");
    }

    // Only resolve the room if it belongs to the viewer's organization. A room id
    // alone must never be enough to read another tenant's config or candidates.
    const ownedRooms = await dbClient.select({ id: interviewRooms.id })
        .from(interviewRooms)
        .where(and(
            eq(interviewRooms.id, roomId),
            eq(interviewRooms.organizationId, userRec.organizationId)
        ))
        .limit(1);
    if (ownedRooms.length === 0) {
        notFound();
    }

    let room = null;
    let candidates: any[] = [];

    try {
        room = await roomRepository.findById(roomId);
        if (room) {
            candidates = await roomRepository.getCandidates(roomId);
        }
    } catch (e) {
        console.error("Failed to fetch room:", e);
    }

    if (!room) {
        notFound();
    }

    // Real per-session skill breakdowns for the in-room A/B comparison. Sessions
    // with no evaluation/coding data simply get no entry, and the UI shows "—".
    const sessionIds = candidates
        .map((c: any) => c.sessionId)
        .filter((id: string | null): id is string => Boolean(id));

    const skillBreakdowns: Record<string, {
        technical: number | null;
        communication: number | null;
        coding: number | null;
        authenticity: number | null;
    }> = {};

    if (sessionIds.length > 0) {
        try {
            const round = (v: unknown) => (v === null || v === undefined ? null : Math.round(Number(v)));

            const [evalRows, codingRows] = await Promise.all([
                dbClient.select({
                    sessionId: evaluationReports.sessionId,
                    technical: sql<number | null>`avg(${evaluationReports.technicalScore})`,
                    communication: sql<number | null>`avg(${evaluationReports.communicationScore})`,
                    authenticity: sql<number | null>`avg(${evaluationReports.authenticityScore})`,
                })
                    .from(evaluationReports)
                    .where(inArray(evaluationReports.sessionId, sessionIds))
                    .groupBy(evaluationReports.sessionId),
                dbClient.select({
                    sessionId: codingReviews.sessionId,
                    coding: sql<number | null>`avg(${codingReviews.overallScore})`,
                })
                    .from(codingReviews)
                    .where(inArray(codingReviews.sessionId, sessionIds))
                    .groupBy(codingReviews.sessionId),
            ]);

            for (const row of evalRows) {
                skillBreakdowns[row.sessionId] = {
                    technical: round(row.technical),
                    communication: round(row.communication),
                    authenticity: round(row.authenticity),
                    coding: null,
                };
            }
            for (const row of codingRows) {
                const existing = skillBreakdowns[row.sessionId] ?? {
                    technical: null, communication: null, authenticity: null, coding: null,
                };
                skillBreakdowns[row.sessionId] = { ...existing, coding: round(row.coding) };
            }
        } catch (e) {
            console.error("Failed to load skill breakdowns:", e);
        }
    }

    return <RoomDetailClient room={room} candidates={candidates} skillBreakdowns={skillBreakdowns} />;
}
