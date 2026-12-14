// Who receives the "interview evaluation completed" email.
//
// Order: the recruiter who created the room, then the organization owner, then
// the earliest admin. Each must still be a member of the organization (someone
// who left must not keep getting candidate reports) and must not have turned
// email notifications off. If nobody qualifies, no email is sent: the result is
// on the dashboard anyway, and a placeholder address would only bounce.

import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db/adapters/postgres";
import { interviewRooms, organizationMembers, organizations, roomCandidates, users } from "@/lib/db/schema";

export interface RecipientCandidate {
  userId: string;
  email: string | null;
  /** organization_members.role, or null if not a member. */
  memberRole: string | null;
  notificationPreferences: unknown;
}

export interface ReportRecipient {
  email: string;
  userId: string;
  reason: "room_creator" | "org_owner" | "org_admin";
}

function emailOff(prefs: unknown): boolean {
  return !!prefs && typeof prefs === "object" && (prefs as { email?: unknown }).email === false;
}

function usable(c: RecipientCandidate | undefined): c is RecipientCandidate & { email: string } {
  return !!c && !!c.memberRole && !!c.email && c.email.includes("@") && !emailOff(c.notificationPreferences);
}

/** Pure selection, unit-tested. `admins` should be ordered oldest first. */
export function pickReportRecipient(input: {
  roomCreator?: RecipientCandidate;
  orgOwner?: RecipientCandidate;
  admins: RecipientCandidate[];
}): ReportRecipient | null {
  if (usable(input.roomCreator)) return { email: input.roomCreator.email, userId: input.roomCreator.userId, reason: "room_creator" };
  if (usable(input.orgOwner)) return { email: input.orgOwner.email, userId: input.orgOwner.userId, reason: "org_owner" };
  const admin = input.admins.find((a) => a.memberRole === "admin" && usable(a));
  if (admin) return { email: admin.email!, userId: admin.userId, reason: "org_admin" };
  return null;
}

async function loadMember(organizationId: string, userId: string | null | undefined): Promise<RecipientCandidate | undefined> {
  if (!userId) return undefined;
  const [row] = await db
    .select({
      userId: users.id,
      email: users.email,
      notificationPreferences: users.notificationPreferences,
      memberRole: organizationMembers.role,
    })
    .from(users)
    .leftJoin(
      organizationMembers,
      and(eq(organizationMembers.userId, users.id), eq(organizationMembers.organizationId, organizationId)),
    )
    .where(eq(users.id, userId))
    .limit(1);
  return row ? { ...row, memberRole: row.memberRole ?? null } : undefined;
}

export async function resolveReportRecipient(organizationId: string, sessionId: string): Promise<ReportRecipient | null> {
  const [room] = await db
    .select({ createdBy: interviewRooms.createdBy })
    .from(roomCandidates)
    .innerJoin(interviewRooms, eq(roomCandidates.roomId, interviewRooms.id))
    .where(and(eq(roomCandidates.sessionId, sessionId), eq(interviewRooms.organizationId, organizationId)))
    .limit(1);
  const roomCreator = await loadMember(organizationId, room?.createdBy);
  if (usable(roomCreator)) return pickReportRecipient({ roomCreator, admins: [] });

  const [org] = await db.select({ ownerId: organizations.ownerId }).from(organizations).where(eq(organizations.id, organizationId)).limit(1);
  const orgOwner = await loadMember(organizationId, org?.ownerId);

  const admins = await db
    .select({
      userId: users.id,
      email: users.email,
      notificationPreferences: users.notificationPreferences,
      memberRole: organizationMembers.role,
    })
    .from(organizationMembers)
    .innerJoin(users, eq(users.id, organizationMembers.userId))
    .where(and(eq(organizationMembers.organizationId, organizationId), eq(organizationMembers.role, "admin")))
    .orderBy(asc(organizationMembers.createdAt))
    .limit(10);

  return pickReportRecipient({ roomCreator, orgOwner, admins });
}
