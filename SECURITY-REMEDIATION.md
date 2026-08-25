# Security remediation runbook

Findings from an end-to-end audit of the codebase and of the live deployment at
https://interviewai.qzz.io. Items in **Part 1 require your action** — they are
credential rotations and console settings I cannot perform for you. Part 2 lists
what was fixed in code.

---

## Part 1 — DO THESE FIRST (credentials are currently exposed)

### 1.1 Rotate the Supabase Postgres password — CRITICAL

`lib/db/env-setup.ts` contained a live production connection string, committed
to git and present in history (commit `43027e6`):

```
postgresql://postgres:<password>@db.secgfqjzzbdeyzknoaag.supabase.co:5432/postgres
```

This is the `postgres` superuser role. It bypasses every RLS policy in the
project. Anyone with access to the repository — or to any clone, fork, CI log,
or backup of it — has full read/write/DROP on the production tenant database.

**Do this now:**
1. Supabase Dashboard → Project `secgfqjzzbdeyzknoaag` → Settings → Database →
   **Reset database password**.
2. Update `DATABASE_URL` in Vercel (all environments) and in your local
   `.env.local`.
3. Redeploy.
4. Review Supabase → Logs for unexpected connections prior to the rotation.

The literal has been removed from the file, which now throws when
`DATABASE_URL` is unset rather than silently pointing local tooling at
production. **Removing it from the working tree does not remove it from git
history** — rotation is the only fix.

### 1.2 Rotate the Groq API key — CRITICAL

`lib/groqClient.ts:211` contained a hardcoded key literal
(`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`), committed and in
history. Rotate at https://console.groq.com/keys, then update `GROQ_API_KEY`
everywhere. The literal has been removed from the code.

### 1.3 Purge both secrets from git history

```bash
pipx install git-filter-repo
git filter-repo --path lib/db/env-setup.ts --path lib/groqClient.ts --invert-paths --force
```

Then re-add the current (cleaned) versions of both files and force-push. Rotate
first regardless — history rewriting does not help if a clone already exists.

### 1.4 Delete the stray decrypted env files from your working tree

There are 14 `.env*` files on disk, including `.env.vercel.decrypted.prod` and
`.env.vercel-production`. They are correctly gitignored and **not** committed,
but decrypted production secrets sitting in a working directory are an
unnecessary exposure. Keep `.env.local` and `.env.example`; delete the rest.

### 1.5 Make the `reports` storage bucket private

`app/api/reports/generate/route.ts:266` and `app/api/pdf/route.ts:337` upload
candidate reports and then call `getPublicUrl()` with the filename
`${sessionId}.pdf`. If that bucket is public, **every hiring report — scores,
resume content, integrity findings — is retrievable by anyone who has a session
UUID**, permanently, bypassing the org checks performed earlier in the same
route. Meanwhile `app/enterprise/candidates/[candidateId]/page.tsx:105` assumes
the bucket is *private* and mints a signed URL, so the two paths disagree.

Supabase Dashboard → Storage → `reports` → set to **Private**, and confirm the
code paths use `createSignedUrl(fileName, 300)`.

### 1.6 Assume the leaked data is compromised

While the credentials were live, `GET /api/admin/emails` returned every row of
`email_logs` across **all tenants** — candidate email addresses, organization
IDs, candidate IDs, room IDs, delivery metadata — to any unauthenticated
visitor. I confirmed this against production. Depending on your jurisdiction and
customer contracts, this may be a notifiable personal-data breach. Preserve your
access logs before they roll off.

---

## Part 2 — Fixed in code

### Confirmed live on production before the fix

I probed the deployed site directly. These endpoints responded to completely
unauthenticated requests:

| Endpoint | Observed behaviour | Impact |
|---|---|---|
| `GET /api/admin/emails` | 200 — returned real candidate emails and org IDs | Cross-tenant PII breach |
| `POST /api/generate` | 200 — ran the LLM and returned questions | Uncapped billing abuse |
| `POST /api/evaluate` | 200 — ran the LLM | Uncapped billing abuse |
| `POST /api/execute-code` | 200 — executed Python, returned stdout | Sandbox abuse via your Judge0 quota |
| `GET /api/agents/test` | 200 — ran the full multi-agent chain | Most expensive call in the app, free to anyone |
| `GET /api/test-email` | Sent mail from your verified domain to any address | Open relay / domain reputation |
| `POST /api/integrity/*` | Accepted writes against any session ID | Anyone could flag a competitor's candidate as a cheat |

Correctly guarded already: `/api/reports` (401), `/api/pdf` (403),
`/api/system/*` (403), and all `/enterprise/*` pages (307 → `/login`).

### Central authorization layer

New file `lib/auth/api-guard.ts`. Every API route now goes through one of:

- `requireUser()` — any authenticated user
- `requireOrgPermission(permission)` — org member holding a specific permission
- `requireSessionAccess(sessionId)` — the candidate who owns the session, or a
  member of the owning org; returns 404 for both "not found" and "not yours" so
  it cannot be used to enumerate session IDs across tenants
- `requireRoomAccess(roomId, permission)` — room verified to belong to the
  caller's org

This matters because the app talks to Postgres over a service connection that
**bypasses RLS entirely**. Every policy in `rls_policies.sql` is dead code for
the application's real data path, so route-level authorization is the only
control that exists.

### Authentication and privilege escalation

- **Removed a global auth bypass.** `lib/auth/rbac.ts` exported a mutable
  `mockUserOverride` that `verifyUserPermission` checked *before* Supabase. As
  module-global state in a long-lived server process, anything setting it would
  have impersonated that identity for every concurrent request, process-wide.
- **Stopped trusting `user_metadata.role`.** It is fully client-writable — a
  user can call `supabase.auth.updateUser({data:{role:'admin'}})` from the
  browser console. Both `app/login/actions.ts` and `app/auth/callback/route.ts`
  previously copied it into `users.role` on **every** login, so a demoted user
  could re-promote themselves at will. The role is now set only on first insert,
  and the authoritative role is re-read from the database.
- **Closed a host-header injection and an open redirect** in
  `app/auth/callback/route.ts`. `x-forwarded-host` was used unvalidated to build
  the post-login redirect, and `?next=` was concatenated with no same-origin
  check — together, a way to land a freshly-authenticated user on an attacker's
  host. Both are now validated against an allowlist.
- **Removed PII logging** of the OAuth code, user ID, email, and full
  `user_metadata` from the callback, and per-request role logging from the
  middleware.

### Fail-closed instead of fail-open

Three places silently disabled a security control on misconfiguration:

- `utils/supabase/middleware.ts` skipped **all** route guards when
  `NEXT_PUBLIC_SUPABASE_URL` was missing, making `/enterprise` and `/dashboard`
  fully public. Now redirects in production.
- `middleware.ts` bypassed rate limiting entirely when the Upstash env vars were
  absent, or when Redis threw. Now returns 503 in production.
- `lib/groqClient.ts` returned a **mock LLM client** with canned evaluations
  when `GROQ_API_KEY` was missing — producing plausible-looking hiring decisions
  with no error surfaced anywhere. Now throws in production; the mock requires an
  explicit `USE_MOCK_LLM=true` and is refused in production regardless.

### Rate limiting

The protected-route list named `/api/ai/`, which does not exist, and omitted the
entire `/api/evaluation/*` fan-out (six parallel LLM calls per request). It now
covers every LLM, PDF, and code-execution endpoint, and keys on the
authenticated user rather than IP alone.

### Also hardened

- `GET /api/admin/emails` now requires `view_audit_logs` and is scoped to the
  caller's organization, with a row limit.
- `lib/db/env-setup.ts` throws instead of falling back to a production DSN.
- `lib/groqClient.ts` gained a 30s timeout, `maxRetries: 1`, and a default
  `max_tokens` — the SDK default is a 10-minute timeout, which hangs a live
  interview rather than failing it.

---

## Part 3 — Recommended next

1. Add `organization_id` to the 12 tables that hold tenant data without it
   (`behavioral_telemetry`, `replay_events`, `coding_*`, `agent_consensus_logs`,
   `assessment_integrity_*`, `candidate_memory_states`, …). Right now no org
   filter is even expressible on them, which is the root cause of the IDOR class
   of bugs.
2. Enable RLS on the 28 of 38 tables that currently have it off, as defence in
   depth behind the route guards.
3. Note that `apply-rls.js` writes policies keyed on
   `current_setting('app.current_org_id')`, and **nothing in the codebase ever
   sets that variable** — those policies evaluate to NULL and deny everything.
   Either set it per-transaction on the Drizzle connection or remove them, but
   do not leave them looking like protection.
4. Self-host the code-execution sandbox. `app/api/execute-code` proxies the free
   public `ce.judge0.com`, which rate-limits aggressively and was returning
   `500 "Network connection lost"` in production during this audit.
5. Stop sending confidential dossiers to third-party public services.
   `lib/reporting/services/compile-report.ts` POSTs the full LaTeX report —
   candidate name, scores, transcript-derived verdicts — to `latexonline.cc`,
   and score series to `quickchart.io`.
