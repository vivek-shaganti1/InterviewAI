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
    const userRec = userRecs[0];

    if (!userRec || !userRec.organizationId) {
        redirect("/onboarding");
    }

    const orgId = userRec.organizationId;

    // Fetch rooms from PostgreSQL via repository
    const [rooms, orgRecs] = await Promise.all([
        roomRepository.findByOrganization(orgId),
        db.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, orgId)).limit(1),
    ]);

    return <RoomsClient rooms={rooms} orgName={orgRecs[0]?.name ?? null} />;
}
