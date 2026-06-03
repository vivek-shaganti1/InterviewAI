# InterviewAI Safe System Audit

Generated: 2026-06-03

## Scope

This audit was performed before code repair work and focused on the requested enterprise-critical paths: routes, API handlers, AI orchestration, coding runtime, telemetry/webcam, voice, replay, reporting, and persistence.

The repository is a Next.js 16.2.6 App Router application. Per the local `node_modules/next/dist/docs` guidance, pages/layouts are Server Components by default, Client Components are required for browser APIs and lifecycle logic, and App Router route handlers live under `app/**/route.ts`.

## Route Surface

Validated route files exist for the requested paths:

- `/`
- `/login`
- `/signup`
- `/reset-password`
- `/demo`
- `/demo/live`
- `/demo/report`
- `/demo/replay`
- `/demo/leaderboard`
- `/interview`
- `/interview/session/[id]`
- `/dashboard`
- `/dashboard/live/[sessionId]`
- `/dashboard/replay/[sessionId]`
- `/enterprise/reports`
- `/network/dashboard`
- `/network/leaderboard`
- `/join/[roomCode]`

Also present: `/features`, `/pricing`, `/testimonials`, `/waitlist`, `/onboarding`, `/u/[username]`, `/interview/results/[id]`, `/dashboard/candidates`, and enterprise room routes.

## API Surface

Key API handlers are present:

- `/api/execute-code`
- `/api/evaluation`
- `/api/evaluation/code`
- `/api/orchestration/next-question`
- `/api/memory/compress`
- `/api/reporting`
- `/api/reports`
- `/api/reports/generate`
- `/api/pdf`
- `/api/resume`
- `/api/resume-intelligence`
- `/api/job-intelligence`
- test endpoints for agents, orchestration, memory, reporting, evaluation, code execution, resume intelligence, job intelligence, and voice.

## Broken Or Unstable Flows

1. Coding execution depends on public Judge0 from an Edge route.
   - File: `app/api/execute-code/route.ts`
   - Risk: local/offline mode cannot execute code; network failures become user-visible runtime failures. Timeout cleanup only happens after `fetch` returns, so abort/error paths can leave the timeout uncleared.

2. Webcam initialization lacks cancellation during model/video startup.
   - File: `components/ui/WebcamAnalyzer.tsx`
   - Risk: if a user leaves the route while models or camera permissions are pending, async work can still call `detectFace`, attach streams, or set state after unmount.

3. Webcam face detection interval can overlap async inference.
   - File: `components/ui/WebcamAnalyzer.tsx`
   - Risk: if `faceapi.detectSingleFace` takes longer than the 1s interval, concurrent detections can stack and increase CPU/memory pressure.

4. Webcam telemetry emits stale `focusScore` and `blinkRate` values.
   - File: `components/ui/WebcamAnalyzer.tsx`
   - Risk: `onAnalysisUpdate` uses React state from the previous render instead of the just-computed values, which can desynchronize dashboard telemetry and replay/event reasoning.

5. Voice hook recreates `SpeechRecognition` whenever the silence callback identity changes.
   - File: `hooks/useConversationalVoice.ts`
   - Risk: callback churn from the interview page can cause recognition teardown/recreation, lost transcripts, or stop/start loops during active interviews.

6. Interview session speech synthesis effect omits callback dependencies.
   - File: `app/interview/session/[id]/page.tsx`
   - Risk: `isListening`, `startListening`, and `interviewerMode` are read in an effect that only depends on question indexes. This can lead to stale voice-start decisions after route transitions or mode changes.

7. Report PDF generation depends on external dpaste and latexonline services.
   - Files: `app/api/reports/generate/route.ts`, `lib/reporting/services/compile-report.ts`
   - Risk: local/offline operation falls back to an HTML LaTeX source view instead of a PDF. This is acceptable as a graceful failure but not production-grade report persistence.

8. Supabase browser clients assume public env vars exist.
   - Files: `app/login/page.tsx`, `app/signup/page.tsx`, `app/reset-password/page.tsx`
   - Risk: auth routes may crash or show opaque errors in local/offline mode if `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` are absent.

## Risky Files

- `app/interview/session/[id]/page.tsx`: large client component controlling orchestration, voice, telemetry, coding, timers, and anti-cheating listeners.
- `components/ui/CodeEditorPanel.tsx`: Monaco lifecycle, external execution API, editor telemetry, output rendering.
- `components/ui/WebcamAnalyzer.tsx`: MediaStream lifecycle, face-api model loading, interval inference loop, high-frequency state updates.
- `hooks/useConversationalVoice.ts`: browser speech APIs, silence timers, auto-submit behavior.
- `app/api/execute-code/route.ts`: network-bound code execution in Edge runtime.
- `lib/reporting/services/compile-report.ts`: external LaTeX compilation dependency with long timeout.
- `lib/db/repositories/index.ts`: dynamic adapter selection with runtime `require` fallback.

## Hydration Risks

- Many page files are marked `"use client"`, which avoids direct server/client browser API mismatches but increases bundle size and hydration surface.
- `app/layout.tsx` uses `suppressHydrationWarning` on both `html` and `body` because theme/client state can differ. This is intentional but can hide real hydration warnings if they appear elsewhere.
- Auth pages instantiate Supabase browser clients in client components; missing env configuration is the main hydration/runtime concern rather than a Server Component mismatch.

## Runtime Risks

- External network dependencies: Judge0, dpaste, latexonline, AI providers, Supabase, PostHog.
- Browser permission dependencies: webcam, speech recognition, speech synthesis, clipboard, visibility events.
- Long-lived timers/listeners: interview countdown, telemetry intervals, webcam detection loop, speech silence timer, route visibility/paste listeners.
- Monaco editor cancellation errors are intentionally suppressed in providers/interview page, but this can hide adjacent unhandled rejection classes if the filter is too broad.

## Memory Leak Risks

- Webcam model/video initialization after unmount.
- Overlapping face-api detections.
- Speech recognition callbacks and silence timers when callbacks churn.
- Speech synthesis utterances continuing across route transitions unless consistently cancelled.
- Report generation long-running fetches without a local cancellation/persistence strategy.

## Preservation Notes

The system should not be rewritten. The strongest candidates for surgical repair are:

- Ensure `execute-code` clears its timeout on all paths and returns a stable offline/local fallback error.
- Add cancellation and overlap guards to `WebcamAnalyzer`.
- Stabilize `useConversationalVoice` callback handling with a ref so recognition is not recreated on every parent render.
- Cancel speech synthesis on interview route cleanup.
- Add auth env guards that fail gracefully without changing the auth architecture.

