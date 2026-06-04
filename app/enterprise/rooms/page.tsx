import { roomRepository } from "@/lib/db/repositories";
import { RoomsClient } from "./RoomsClient";

export const dynamic = 'force-dynamic';
import { db } from "@/lib/db";
import { organizations } from "@/lib/db/schema";

export default async function RoomsDashboardPage() {
    if (!db) {
        // DB not initialized — show empty state
        return <RoomsClient rooms={[]} />;
    }

    // Get or create an organization
    let orgs = await db.select().from(organizations).limit(1);
    if (orgs.length === 0) {
        const [newOrg] = await db.insert(organizations).values({
            name: "Acme AI Corp",
            plan: "enterprise",
        }).returning();
        orgs = [newOrg];
    }
    const orgId = orgs[0].id;

    // Fetch rooms from PostgreSQL via repository
    const rooms = await roomRepository.findByOrganization(orgId);

    return <RoomsClient rooms={rooms} />;
}
