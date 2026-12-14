"use server";

import { db } from "@/lib/db/adapters/postgres";
import { organizations, organizationMembers, interviewRooms, recruiters, users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { generateOrgSlug, generateRoomCode, isUniqueViolation } from "@/lib/enterprise/room-config";

export async function completeOnboardingAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  const orgName = formData.get("orgName") as string;
  const recruiterName = formData.get("recruiterName") as string;
  const roleTitle = formData.get("roleTitle") as string;
  const jd = formData.get("jd") as string;

  if (!orgName || !recruiterName || !roleTitle || !jd) {
    throw new Error("Missing required fields");
  }

  // A user who already owns or belongs to an organization goes to it instead
  // of creating a second one (a double submit or revisiting /onboarding used
  // to create duplicates).
  const [owned, member] = await Promise.all([
    db.select({ id: organizations.id }).from(organizations).where(eq(organizations.ownerId, user.id)).limit(1),
    db.select({ id: organizationMembers.id }).from(organizationMembers).where(eq(organizationMembers.userId, user.id)).limit(1),
  ]);
  if (owned.length > 0 || member.length > 0) {
    redirect("/enterprise/dashboard");
  }

  // The whole transaction is retried on a unique violation, because two of its
  // inserts hit UNIQUE columns whose values are generated (organizations.slug
  // and interview_rooms.room_code). Without this, the second company named
  // "Acme" got a raw Postgres 23505, the transaction aborted, and the user was
  // left permanently stuck on /onboarding.
  const MAX_ATTEMPTS = 5;
  let lastErr: any = null;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      await db.transaction(async (tx) => {
        // 1. Create Organization. The slug carries a random suffix so identically
        // named organizations do not collide on the UNIQUE slug column.
        const [org] = await tx.insert(organizations).values({
          name: orgName,
          slug: generateOrgSlug(orgName),
          ownerId: user.id,
        }).returning();

        // 2. Update user name
        await tx.update(users)
          .set({ fullName: recruiterName, organizationId: org.id })
          .where(eq(users.id, user.id));

        // 3. Add to organizationMembers
        await tx.insert(organizationMembers).values({
          organizationId: org.id,
          userId: user.id,
          role: 'admin',
          permissions: ["manage_team", "view_reports", "create_rooms"],
        });

        // 4. Ensure a recruiters row exists. interview_rooms.created_by has a
        // FK to recruiters.id, but the auth callback only creates a recruiters
        // row for 'manager' signups — so an 'admin' previously hit an FK
        // violation here and the entire onboarding transaction rolled back.
        await tx.insert(recruiters).values({ id: user.id }).onConflictDoNothing();

        // 5. Create initial Interview Room with a cryptographically random code.
        await tx.insert(interviewRooms).values({
          organizationId: org.id,
          createdBy: user.id,
          name: roleTitle,
          roomCode: generateRoomCode(),
          roomConfig: {
            roleTitle,
            jobDescription: jd,
            persona: "technical_interviewer"
          }
        });

        // 6. Integrity Validation
        if (!org.ownerId) {
          throw new Error("CRITICAL ERROR: Organization ownerId is null.");
        }
      });

      lastErr = null;
      break;
    } catch (err: any) {
      lastErr = err;
      if (!isUniqueViolation(err)) throw err;
    }
  }

  if (lastErr) {
    throw new Error("Could not complete setup due to a naming conflict. Please try again.");
  }

  revalidatePath("/", "layout");
  redirect("/enterprise/dashboard");
}
