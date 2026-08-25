"use server";

import { db } from "@/lib/db";
import { users, organizations, organizationMembers } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";

export async function updateProfileSettings(payload: {
  fullName: string;
  avatarUrl?: string;
  jobTitle?: string;
  bio?: string;
  linkedIn?: string;
  phoneNumber?: string;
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
        jobTitle: payload.jobTitle,
        bio: payload.bio,
        linkedIn: payload.linkedIn,
        phoneNumber: payload.phoneNumber,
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

import { verifyUserPermission } from "@/lib/auth/rbac";
import { createAuditLog } from "@/lib/auth/audit";
import { generateOrgSlug, isUniqueViolation } from "@/lib/enterprise/room-config";

export async function updateOrganizationSettings(payload: { 
  name: string;
  logoUrl?: string;
  website?: string;
  industry?: string;
  companySize?: string;
  description?: string;
  brandColor?: string;
  aiConfiguration?: any;
}) {
  try {
    const authResult = await verifyUserPermission('manage_settings');
    if (!authResult.authorized) {
      return { success: false, error: authResult.error };
    }

    const dbClient = db!;
    const orgs = await dbClient.select().from(organizations).where(eq(organizations.id, authResult.orgId!)).limit(1);
    const org = orgs[0];
    if (!org) return { success: false, error: "Organization not found" };

    // Merge, never replace. This payload only carries the four branding-screen
    // fields (difficulty/strictness/antiCheat/weights); writing it wholesale
    // destroyed `calibrationProfile` and `customWeights`, which are written by
    // updateCalibrationProfileAction / saveCustomWeightsAction and consumed by
    // ranking — so every branding save silently reset the org's AI weights.
    const existingConfig = (org.aiConfiguration as any) || {};
    const mergedConfig = payload.aiConfiguration
      ? { ...existingConfig, ...payload.aiConfiguration }
      : existingConfig;

    const valuesToSet: any = {
      name: payload.name,
      logoUrl: payload.logoUrl,
      website: payload.website,
      industry: payload.industry,
      companySize: payload.companySize,
      description: payload.description,
      brandColor: payload.brandColor,
      aiConfiguration: mergedConfig
    };

    // Keep the slug in step with a renamed organization instead of letting it
    // go stale. The suffix keeps it unique against the UNIQUE slug column.
    if (payload.name && payload.name !== org.name) {
      valuesToSet.slug = generateOrgSlug(payload.name);
    }

    try {
      await dbClient.update(organizations)
        .set(valuesToSet)
        .where(eq(organizations.id, authResult.orgId!));
    } catch (err: any) {
      if (isUniqueViolation(err) && valuesToSet.slug) {
        // Astronomically unlikely, but retry once with a fresh suffix.
        valuesToSet.slug = generateOrgSlug(payload.name);
        await dbClient.update(organizations)
          .set(valuesToSet)
          .where(eq(organizations.id, authResult.orgId!));
      } else {
        throw err;
      }
    }

    await createAuditLog({
      userId: authResult.user?.id,
      userEmail: authResult.userEmail,
      organizationId: authResult.orgId,
      action: "update_settings",
      targetType: "organization",
      targetId: authResult.orgId,
      severity: "info",
      metadata: { name: payload.name }
    });

    revalidatePath("/", "layout");
    return { success: true };
  } catch (err: any) {
    console.error("Failed to update organization settings:", err);
    return { success: false, error: err.message || "Failed to update organization settings." };
  }
}

export async function updateCalibrationProfileAction(profile: string) {
  try {
    const authResult = await verifyUserPermission('manage_settings');
    if (!authResult.authorized) {
      return { success: false, error: authResult.error };
    }

    const dbClient = db!;
    const orgs = await dbClient.select().from(organizations).where(eq(organizations.id, authResult.orgId!)).limit(1);
    const org = orgs[0];
    if (!org) return { success: false, error: "Organization not found" };

    const currentConfig = (org.aiConfiguration as any) || {};
    const newConfig = {
      ...currentConfig,
      calibrationProfile: profile
    };

    await dbClient.update(organizations)
      .set({ aiConfiguration: newConfig })
      .where(eq(organizations.id, authResult.orgId!));

    await createAuditLog({
      userId: authResult.user?.id,
      userEmail: authResult.userEmail,
      organizationId: authResult.orgId,
      action: "update_calibration_profile",
      targetType: "organization",
      targetId: authResult.orgId,
      severity: "info",
      metadata: { profile }
    });

    revalidatePath("/", "layout");
    return { success: true };
  } catch (err: any) {
    console.error("Failed to update calibration profile:", err);
    return { success: false, error: err.message || "Failed to update calibration profile." };
  }
}

export async function saveCustomWeightsAction(profile: string, weights: any) {
  try {
    const authResult = await verifyUserPermission('manage_settings');
    if (!authResult.authorized) {
      return { success: false, error: authResult.error };
    }

    const dbClient = db!;
    const orgs = await dbClient.select().from(organizations).where(eq(organizations.id, authResult.orgId!)).limit(1);
    const org = orgs[0];
    if (!org) return { success: false, error: "Organization not found" };

    const currentConfig = (org.aiConfiguration as any) || {};
    const customWeights = currentConfig.customWeights || {};
    customWeights[profile] = weights;

    const newConfig = {
      ...currentConfig,
      calibrationProfile: profile,
      customWeights
    };

    await dbClient.update(organizations)
      .set({ aiConfiguration: newConfig })
      .where(eq(organizations.id, authResult.orgId!));

    await createAuditLog({
      userId: authResult.user?.id,
      userEmail: authResult.userEmail,
      organizationId: authResult.orgId,
      action: "save_custom_weights",
      targetType: "organization",
      targetId: authResult.orgId,
      severity: "info",
      metadata: { profile, weights }
    });

    revalidatePath("/", "layout");
    return { success: true };
  } catch (err: any) {
    console.error("Failed to save custom weights:", err);
    return { success: false, error: err.message || "Failed to save custom weights." };
  }
}
