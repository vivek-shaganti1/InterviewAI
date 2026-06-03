# Unresolved Edge Cases

Generated: 2026-06-03

## Still Open

1. Browser-permission edge cases: camera denied, camera already in use, microphone denied, unsupported `SpeechRecognition`, and mobile Safari behavior need real-device QA.
2. External service outages: Judge0, AI providers, Supabase, dpaste, latexonline, and PostHog can still degrade flows.
3. Judge0 concurrency spikes: `/api/execute-code` does not queue or retry if the public Judge0 service rate-limits or returns 5xx.
4. Report generation: offline/local mode can fall back to HTML LaTeX source instead of a real PDF when remote compilation fails.
5. Replay ordering: client timestamps can drift when async evaluation/reporting responses return late.
6. Whole-repo lint: `npm run lint` remains blocked by broad existing lint debt.
7. Next.js repo hygiene: build warns about multiple lockfiles and deprecated `middleware` convention.

## Not Blocking Current Stabilization

- `npx tsc --noEmit` passes.
- `npm run build` passes with the sandbox network/bind permission allowed.
- All requested routes return HTTP 200 after the `/interview/live` repair.

