import { pgTable, jsonb, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { organizations } from '@/lib/db/schema';

/**
 * Pending team invitations.
 *
 * Previously an invite wrote a placeholder row into `users` with a random uuid
 * and the invitee's email. Because `users.email` is NOT NULL UNIQUE, the auth
 * callback's `onConflictDoUpdate({ target: users.id })` could not absorb that
 * row when the invitee actually signed up: the insert collided on the EMAIL
 * unique index instead, the transaction threw, and the invitee was bounced to
 * `/login?error=auth-callback-failed` — they could never create an account.
 *
 * Pending invites therefore live in their own table keyed by (email,
 * organization_id) and hold no `users` row at all. The auth callback consumes
 * them after the user row exists. See `lib/enterprise/team-invitations.sql`
 * for the migration.
 *
 * Invite links: `metadata.tokenHash` holds the SHA-256 of a random 32-byte
 * token (the raw token is only ever in the emailed link), with
 * `metadata.expiresAt` (7 days) and `metadata.sentAt`. Resend rotates the hash.
 * Acceptance is lib/enterprise/team-invite-service.ts; the page is
 * app/signup/invite. No schema change was needed.
 */
export const teamInvitations = pgTable('team_invitations', {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').references(() => organizations.id).notNull(),
    email: text('email').notNull(),
    role: text('role').notNull().default('manager'),
    status: text('status').notNull().default('pending'), // 'pending' | 'accepted' | 'revoked'
    invitedBy: uuid('invited_by'),
    metadata: jsonb('metadata').default({}),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    acceptedAt: timestamp('accepted_at'),
});

export type TeamInvitation = typeof teamInvitations.$inferSelect;
