-- Migration required by lib/enterprise/team-invitations.ts
-- Pending team invites are stored here instead of as placeholder `users` rows,
-- which made it impossible for an invitee to ever complete signup (the auth
-- callback collided on the users.email unique index).

CREATE TABLE IF NOT EXISTS team_invitations (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL REFERENCES organizations(id),
    email         text NOT NULL,
    role          text NOT NULL DEFAULT 'manager',
    status        text NOT NULL DEFAULT 'pending',
    invited_by    uuid,
    metadata      jsonb DEFAULT '{}'::jsonb,
    created_at    timestamp NOT NULL DEFAULT now(),
    accepted_at   timestamp
);

-- One live invite per (email, org). Re-inviting updates the existing row.
CREATE UNIQUE INDEX IF NOT EXISTS team_invitations_email_org_uniq
    ON team_invitations (lower(email), organization_id);

CREATE INDEX IF NOT EXISTS team_invitations_email_idx
    ON team_invitations (lower(email))
    WHERE status = 'pending';

-- Clean up any placeholder user rows left behind by the previous implementation.
-- These rows block their owners from ever signing up.
DELETE FROM organization_members om
  USING users u
 WHERE om.user_id = u.id
   AND u.full_name = 'Pending Invite';

DELETE FROM users WHERE full_name = 'Pending Invite';
