import { roomRepository } from "@/lib/db/repositories";
import { RoomsClient } from "./RoomsClient";

export const dynamic = 'force-dynamic';
import { db } from "@/lib/db";
import { organizations, users } from "@/lib/db/schema";
import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";

export default async function RoomsDashboardPage() {
    if (!db) {
        // DB not initialized — show empty state
        return <RoomsClient rooms={[]} />;
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login");
    }

    const userRecs = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
    let userRec = userRecs[0];
    let orgId = userRec?.organizationId;

    if (!orgId) {
        const { organizationMembers } = await import("@/lib/db/schema");
        const memberships = await db.select().from(organizationMembers).where(eq(organizationMembers.userId, user.id)).limit(1);
        if (memberships.length > 0) {
            orgId = memberships[0].organizationId;
            await db.update(users).set({ organizationId: orgId }).where(eq(users.id, user.id));
        }
    }

    if (!orgId) {
        redirect("/onboarding");
    }

    // Fetch rooms from PostgreSQL via repository
    const [rooms, orgRecs] = await Promise.all([
        roomRepository.findByOrganization(orgId),
        db.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, orgId)).limit(1),
    ]);

    return <RoomsClient rooms={rooms} orgName={orgRecs[0]?.name ?? null} />;
}
