# Runtime Risks

Generated: 2026-06-03

## Resolved In This Pass

- Production build no longer depends on fetching Google Fonts at build time.
- `/interview/live` no longer 404s.
- Judge0 request timeout cleanup is now reliable.
- Webcam detection no longer starts overlapping face-api inference loops.
- Webcam async startup is guarded against route-transition unmounts.
- Speech recognition is less likely to restart or lose transcript state because parent callbacks changed identity.
- Interview speech synthesis is cancelled during effect cleanup.

## Remaining Risks

- `next build` needs permission to bind a local Turbopack helper port in this environment. Without escalation, the sandbox reports `Operation not permitted`.
- Next.js warns that workspace root inference selected `/Users/vivekshaganti` because multiple lockfiles exist. This should be resolved with `turbopack.root` or lockfile cleanup in a separate repo hygiene pass.
- The `middleware` file convention is deprecated in Next.js 16 and should be migrated to `proxy` later.
- Judge0, AI providers, Supabase, dpaste, latexonline, and PostHog remain external availability dependencies.
- Whole-repo lint remains red from broad existing lint debt.

## Not Treated As Blocking

- Cosmetic lint warnings.
- Existing `any` usage across orchestration/evaluation/reporting modules.
- Deprecated middleware warning, because migrating routing middleware was outside safe stabilization scope.

