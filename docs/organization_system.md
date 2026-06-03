# Organization Isolation System

## Multi-Tenancy Design
While currently leaning heavily on Supabase Auth, the database layer handles organization-level isolation.

## Membership Structure
- `users`: Managed by Supabase Auth (auth.users).
- `organizations`: (Public Schema) Contains `id`, `name`, `domain`.
- `organization_members`: Junction table mapping `user_id` to `org_id` with an internal role (e.g., owner, member).

## Implementation in the Application
- When a recruiter logs in, their JWT or database profile contains their `org_id`.
- The `/enterprise/rooms` query strictly filters `where org_id = user.org_id`.
- This ensures that Recruiter A from Company A can never view the Executive Reports or Replays of candidates interviewed by Company B.

*Note: The frontend UI for managing these organization invites is slated for the upcoming Dashboard Polish phase.*
