"use server";

import { db } from "@/lib/db";
import { users, organizations, organizationMembers } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";

export async function updateProfileSettings(payload: {
  fullName: string;
  avatarUrl?: string;
  timeZone: string;
  notificationPreferences: { email: boolean; sms: boolean };
}) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const dbClient = db!;
    await dbClient.update(users)
      .set({
        fullName: payload.fullName,
        avatarUrl: payload.avatarUrl,
        timeZone: payload.timeZone,
        notificationPreferences: payload.notificationPreferences
      })
      .where(eq(users.id, user.id));

    revalidatePath("/", "layout");
    return { success: true };
  } catch (err: any) {
    console.error("Failed to update profile settings:", err);
    return { success: false, error: err.message || "Failed to update profile settings." };
  }
}

export async function updateOrganizationSettings(payload: { name: string }) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "Unauthorized" };
    }

    const dbClient = db!;
    const userRecs = await dbClient.select().from(users).where(eq(users.id, user.id)).limit(1);
    const userRec = userRecs[0];
    if (!userRec || !userRec.organizationId) {
      return { success: false, error: "No organization configured" };
    }

    // Verify current user is admin or owner
    const memberships = await dbClient.select().from(organizationMembers)
      .where(and(
        eq(organizationMembers.organizationId, userRec.organizationId),
        eq(organizationMembers.userId, user.id)
      ))
      .limit(1);
    
    if (memberships.length === 0) {
      return { success: false, error: "Access Denied: Not a member of the organization" };
    }

    const role = memberships[0].role;
    if (role !== "owner" && role !== "admin" && role !== "org_admin" && role !== "super_admin") {
      return { success: false, error: "Access Denied: Requires Administrator permissions" };
    }

    await dbClient.update(organizations)
      .set({ name: payload.name })
      .where(eq(organizations.id, userRec.organizationId));

    revalidatePath("/", "layout");
    return { success: true };
  } catch (err: any) {
    console.error("Failed to update organization settings:", err);
    return { success: false, error: err.message || "Failed to update organization settings." };
  }
}
