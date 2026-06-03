# Production Deployment Checklist

## Environment
- [ ] Ensure all Edge-compatible modules are used in `/api/*` routes. No raw `fs` or `child_process` in Edge routes.
- [ ] Database credentials (Supabase/Neon) are set in production `.env`.
- [ ] Groq LPU API key is configured with sufficient rate limits (minimum 300 TPS).
- [ ] Judge0 API credentials are authenticated and callback URLs are correct.

## Performance & Stability
- [ ] `RuntimeShield` is deployed in `app/layout.tsx` to trap non-fatal React hydration mismatches (like Monaco editor warnings).
- [ ] Server-Side Rendering (SSR) is working correctly on all dashboards.
- [ ] PostHog initialization is wrapped in `typeof window !== 'undefined'` to prevent SSR crashing.

## Virality & Polish
- [ ] All `/demo/*` routes are publicly accessible without authentication.
- [ ] Audio nodes (Oscillators) in the onboarding screen correctly catch browser auto-play policies (silently failing if required).

## Replay Integrity
- [ ] Telemetry JSON buffers do not exceed Edge function memory limits.
- [ ] `MOCK_REPLAY_EVENTS` are correctly synchronized to the 10-minute cinematic timeline.
