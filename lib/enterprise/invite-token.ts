import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Team-invitation tokens and the rules for accepting one.
 *
 * Pure (node:crypto only) so the plain-node test script can import it.
 *
 * Only the SHA-256 hash of a token is stored (in team_invitations.metadata,
 * the table has no dedicated column). The raw token exists only in the link
 * that is emailed / shown once to the inviting admin. Resending rotates the
 * hash, which invalidates every earlier link.
 */

export const INVITE_TOKEN_BYTES = 32;
export const INVITE_TTL_DAYS = 7;
export const INVITE_TTL_MS = INVITE_TTL_DAYS * 24 * 60 * 60 * 1000;

/** Roles an admin may assign. 'manager' is the legacy name for recruiter. */
export const INVITABLE_ROLES = ["admin", "manager", "recruiter", "hiring_manager", "observer"] as const;
export type InvitableRole = (typeof INVITABLE_ROLES)[number];

export function isInvitableRole(role: unknown): role is InvitableRole {
  return typeof role === "string" && (INVITABLE_ROLES as readonly string[]).includes(role);
}

export function normalizeEmail(email: unknown): string {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export function isPlausibleEmail(email: string): boolean {
  return email.length <= 320 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/** 32 random bytes, base64url: 43 URL-safe characters. */
export function generateInviteToken(): string {
  return randomBytes(INVITE_TOKEN_BYTES).toString("base64url");
}

/** Tokens we issue are exactly 43 base64url characters. */
export function isWellFormedInviteToken(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}

export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function tokenMatchesHash(token: string, storedHash: unknown): boolean {
  if (typeof storedHash !== "string" || storedHash.length !== 64) return false;
  const a = Buffer.from(hashInviteToken(token), "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Shape of team_invitations.metadata written by this module. */
export interface InviteMetadata {
  tokenHash?: string;
  expiresAt?: string;
  sentAt?: string;
  resendCount?: number;
  [key: string]: unknown;
}

export function buildInviteMetadata(
  previous: unknown,
  tokenHash: string,
  now: Date,
): InviteMetadata {
  const prev = (previous && typeof previous === "object" ? previous : {}) as InviteMetadata;
  const rest: InviteMetadata = { ...prev };
  delete rest.acceptedBy;
  return {
    ...rest,
    tokenHash,
    sentAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + INVITE_TTL_MS).toISOString(),
    resendCount: typeof prev.tokenHash === "string" ? (Number(prev.resendCount) || 0) + 1 : Number(prev.resendCount) || 0,
  };
}

/**
 * Expiry of an invite. Invites created before tokens existed have no
 * expiresAt; they expire INVITE_TTL_DAYS after creation.
 */
export function inviteExpiresAt(invite: { metadata: unknown; createdAt: Date | string | null }): Date {
  const meta = (invite.metadata ?? {}) as InviteMetadata;
  if (typeof meta.expiresAt === "string") {
    const d = new Date(meta.expiresAt);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const created = invite.createdAt ? new Date(invite.createdAt) : new Date(0);
  return new Date(created.getTime() + INVITE_TTL_MS);
}

export type InviteRejection =
  | "invalid"
  | "revoked"
  | "already-accepted"
  | "expired"
  | "email-mismatch";

/**
 * Decide whether `token` presented by a user signed in as `signedInEmail`
 * may accept `invite`. Pass `signedInEmail = null` to validate the link only
 * (accept-page preview before sign-in).
 */
export function evaluateInvite(
  invite: { status: string; email: string; metadata: unknown; createdAt: Date | string | null } | null | undefined,
  token: string,
  signedInEmail: string | null,
  now: Date = new Date(),
): { ok: true } | { ok: false; reason: InviteRejection } {
  if (!invite || !isWellFormedInviteToken(token)) return { ok: false, reason: "invalid" };
  const meta = (invite.metadata ?? {}) as InviteMetadata;
  if (!tokenMatchesHash(token, meta.tokenHash)) return { ok: false, reason: "invalid" };
  if (invite.status === "revoked") return { ok: false, reason: "revoked" };
  if (invite.status === "accepted") return { ok: false, reason: "already-accepted" };
  if (invite.status !== "pending") return { ok: false, reason: "invalid" };
  if (inviteExpiresAt(invite).getTime() <= now.getTime()) return { ok: false, reason: "expired" };
  if (signedInEmail !== null && normalizeEmail(signedInEmail) !== normalizeEmail(invite.email)) {
    return { ok: false, reason: "email-mismatch" };
  }
  return { ok: true };
}

/** Build the accept link for a raw token. */
export function buildInviteLink(baseUrl: string, token: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/signup/invite?token=${encodeURIComponent(token)}`;
}
