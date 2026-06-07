"use server";

import { db } from "@/lib/db/adapters/postgres";
import { organizations, organizationMembers, interviewRooms, users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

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

  await db.transaction(async (tx) => {
    // 1. Create Organization
    const [org] = await tx.insert(organizations).values({
      name: orgName,
      slug: orgName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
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
      role: 'owner',
      permissions: ["manage_team", "view_reports", "create_rooms"],
    });

    // 4. Create initial Interview Room
    await tx.insert(interviewRooms).values({
      organizationId: org.id,
      createdBy: user.id, // we treat recruiterId as userId in this context
      name: roleTitle,
      roomCode: Math.random().toString(36).substring(2, 8).toUpperCase(),
      roomConfig: {
        roleTitle,
        jobDescription: jd,
        persona: "technical_interviewer"
      }
    });

    // 5. Integrity Validation
    if (!org.ownerId) {
      throw new Error("CRITICAL ERROR: Organization ownerId is null.");
    }
  });

  revalidatePath("/", "layout");
  redirect("/enterprise/dashboard");
}
