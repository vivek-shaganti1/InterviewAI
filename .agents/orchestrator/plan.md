# E2E Execution Plan

## 1. Setup & Discovery
- Check if application server is running (start `npm run dev` if not).
- Review `e2e-launch-validation.js` to ensure it accurately tests R1-R4 flows.
- Review DB tables via `lib/db/schema.js` and `rls_policies.sql`.

## 2. Execution - Track 1: End-to-End Core Flows (R1 - R4)
- Run `e2e-launch-validation.js`.
- If failures occur:
  - Spawn an Explorer agent to investigate the broken API routes.
  - Spawn a Worker agent to apply the necessary fix (ensure actual fixing, no mocking).
  - Re-run the validation script.
- Repeat until the script passes completely without critical failures.

## 3. Execution - Track 2: Security & Multi-Tenancy (R5)
- Run `test-rls.ts` or `verify-rls.js` to ensure cross-tenant data leaks do not happen.
- Fix any RLS / database leaks discovered.

## 4. Reporting
- Consolidate results.
- Create final report detailing Working features, Broken features, Security risks, Performance risks, and Launch readiness percentage.
- Report must include verification proofs (API/DB states).
