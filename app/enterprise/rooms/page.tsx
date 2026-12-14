import { roomRepository } from "@/lib/db/repositories";
import { RoomsClient } from "./RoomsClient";

export const dynamic = 'force-dynamic';
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import { getOrgContext } from "@/lib/enterprise/org-context";

export default async function RoomsDashboardPage() {
    if (!db) {
        // DB not initialized — show empty state
        return <RoomsClient rooms={[]} />;
    }

    const ctx = await getOrgContext();
    if (!ctx.ok) {
        redirect(ctx.reason === "unauthorized" ? "/login" : "/onboarding");
    }

    const rooms = await roomRepository.findByOrganization(ctx.org.id);
    return <RoomsClient rooms={rooms} orgName={ctx.org.name ?? null} />;
}
