# ENTERPRISE OWNERSHIP REPAIR REPORT

## PHASE 1 — ROOT CAUSE ANALYSIS

**A. Root Cause:**
1. `app/auth/callback/route.ts` creates the base `users` record but **fails to create the required `recruiters` record** for recruiter signups.
2. `app/onboarding/actions.ts` attempts to insert into `organization_members`, which strictly references `recruiters.id` via a foreign key (`user_id -> recruiters.id`).
3. For organic signups, because the `recruiters` record is missing, `completeOnboardingAction` throws a Postgres Foreign Key Violation midway. This rolls back or halts execution before relationships are properly bound.
4. For automated testing, the backend scripts (`test-hiring-decision.js`, `test-enterprise-proctoring.js`, etc.) insert mock tenants directly using raw `pg` queries (e.g., `INSERT INTO organizations (name) VALUES ('Acme Corp 9441')`). These scripts entirely omit `owner_id`, `users.organization_id`, and `organization_members` linkages, flooding the database with detached mock records.

**B. Affected Files:**
- `app/auth/callback/route.ts` (Missing `recruiters` insert)
- `app/onboarding/actions.ts` (Lack of transaction rollback, missing `recruiters` fallback insert)
- `lib/db/schema.ts` (FK constraints strictly enforced on `recruiters.id` instead of `users.id` for members)
- Test scripts (`test-*.js`)

**C. Broken Relationships:**
- `organizations.owner_id` is globally `NULL`.
- `users.organization_id` is globally `NULL`.
- `organization_members` is completely empty.
- Organic users exist in `users` but not in `recruiters` (unless manually patched during testing).

---

## PHASE 2 — DATABASE AUDIT

**Organizations (Orphans: 10/10):**
- ID: `7556ddcc...` | Name: Acme AI Corp | Owner: NULL | Members: 0
- ID: `72a35181...` | Name: Acme Corp | Owner: NULL | Members: 0
- ID: `15314cd8...` | Name: Acme Corp | Owner: NULL | Members: 0
- ID: `5936b1c6...` | Name: Acme Corp 72825 | Owner: NULL | Members: 0
- ID: `a5b22735...` | Name: Acme Corp 9441 | Owner: NULL | Members: 0
- ID: `9b2f7394...` | Name: Acme Corp 12567 | Owner: NULL | Members: 0
- ID: `60cb48e5...` | Name: Acme Corp 83118 | Owner: NULL | Members: 0
- ID: `99d1cd36...` | Name: Acme Corp 88208 | Owner: NULL | Members: 0
- ID: `901c1bb7...` | Name: Acme Corp 3087 | Owner: NULL | Members: 0
- ID: `03f333e2...` | Name: Acme Corp 7573 | Owner: NULL | Members: 0

**Recruiters (Orphans: 9/9):**
- ID: `70332ab2...` | Email: vivekshaganti@gmail.com | OrgID: NULL
- ID: `5559e283...` | Email: recruiter@acme.com | OrgID: NULL
- ID: `b1657350...` | Email: recruiter72825@acme.com | OrgID: NULL
- ID: `b85ec409...` | Email: recruiter9441@acme.com | OrgID: NULL
- ID: `1127da37...` | Email: recruiter12567@acme.com | OrgID: NULL
- ID: `59592bcc...` | Email: recruiter83118@acme.com | OrgID: NULL
- ID: `8d9dc84b...` | Email: recruiter88208@acme.com | OrgID: NULL
- ID: `8bda3293...` | Email: recruiter3087@acme.com | OrgID: NULL
- ID: `0480f50a...` | Email: recruiter7573@acme.com | OrgID: NULL

---

## PHASE 3 — REPAIR MIGRATION

```sql
-- 1. Create missing recruiter records for any user who is a recruiter but missing from the table
INSERT INTO recruiters (id)
SELECT id FROM users WHERE role = 'recruiter'
ON CONFLICT (id) DO NOTHING;

-- 2. Link the primary real organization to the real user
UPDATE organizations 
SET owner_id = (SELECT id FROM users WHERE email = 'vivekshaganti@gmail.com')
WHERE name = 'Acme AI Corp';

-- 3. Update users table with the correct organization_id
UPDATE users 
SET organization_id = (SELECT id FROM organizations WHERE name = 'Acme AI Corp' LIMIT 1)
WHERE email = 'vivekshaganti@gmail.com';

-- 4. Create the organization_members ownership record
INSERT INTO organization_members (organization_id, user_id, role, permissions)
SELECT 
    (SELECT id FROM organizations WHERE name = 'Acme AI Corp' LIMIT 1),
    (SELECT id FROM users WHERE email = 'vivekshaganti@gmail.com'),
    'owner',
    '["manage_team", "view_reports", "create_rooms"]'::jsonb
WHERE NOT EXISTS (
    SELECT 1 FROM organization_members 
    WHERE user_id = (SELECT id FROM users WHERE email = 'vivekshaganti@gmail.com')
);
```

---

## PHASE 4 — TEST DATA CLEANUP

**Identified Mock Tenants (Automated Test Artifacts):**
- `Acme Corp 72825`
- `Acme Corp 9441`
- `Acme Corp 12567`
- `Acme Corp 83118`
- `Acme Corp 88208`
- `Acme Corp 3087`
- `Acme Corp 7573`
- `Acme Corp` (x2 duplicates)

**Cleanup SQL (DO NOT EXECUTE YET):**
```sql
BEGIN;

-- Delete mock test candidates, sessions, and reports tied to these mock organizations
DELETE FROM hiring_decisions WHERE organization_id IN (SELECT id FROM organizations WHERE name != 'Acme AI Corp');
DELETE FROM coding_reviews WHERE session_id IN (SELECT id FROM interview_sessions WHERE organization_id IN (SELECT id FROM organizations WHERE name != 'Acme AI Corp'));
DELETE FROM evaluation_reports WHERE session_id IN (SELECT id FROM interview_sessions WHERE organization_id IN (SELECT id FROM organizations WHERE name != 'Acme AI Corp'));
DELETE FROM behavioral_telemetry WHERE session_id IN (SELECT id FROM interview_sessions WHERE organization_id IN (SELECT id FROM organizations WHERE name != 'Acme AI Corp'));
DELETE FROM interview_sessions WHERE organization_id IN (SELECT id FROM organizations WHERE name != 'Acme AI Corp');
DELETE FROM interview_rooms WHERE organization_id IN (SELECT id FROM organizations WHERE name != 'Acme AI Corp');
DELETE FROM organization_members WHERE organization_id IN (SELECT id FROM organizations WHERE name != 'Acme AI Corp');
DELETE FROM candidate_invitations WHERE organization_id IN (SELECT id FROM organizations WHERE name != 'Acme AI Corp');

-- Delete the mock users/recruiters generated by test scripts
DELETE FROM recruiters WHERE id IN (SELECT id FROM users WHERE email LIKE 'recruiter%@acme.com');
DELETE FROM users WHERE email LIKE 'recruiter%@acme.com';

-- Finally, delete the mock organizations
DELETE FROM organizations WHERE name != 'Acme AI Corp';

COMMIT;
```

---

## PHASE 5 — VALIDATION PLAN

After running the repair migration and cleanup scripts, I will execute a validation query that proves:
1. `SELECT owner_id FROM organizations` returns exactly one UUID (the primary user).
2. `SELECT organization_id FROM users WHERE role = 'recruiter'` returns the matched UUID.
3. `SELECT * FROM organization_members` returns exactly 1 row with `role = 'owner'`.
4. The application code (`onboarding/actions.ts` and `auth/callback/route.ts`) is patched to use database transactions and proper cascading inserts to prevent this state from ever happening again.

Awaiting your command to proceed with execution.
