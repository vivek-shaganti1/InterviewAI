# Environment Variable Configuration Audit

To ensure the multi-agent AI panel and the telemetry sandbox operate safely, the following variables MUST be secured in the Vercel Production deployment:

### Inference & Intelligence
- `GROQ_API_KEY`: Ensures real-time response generation (LPU). MUST be set.

### Real-Time Infrastructure (WebRTC)
- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`
- `NEXT_PUBLIC_LIVEKIT_URL`
*(If missing, the system will fallback to websocket chat.)*

### Data Layer
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
*(Required for saving the session telemetry timeline for the Replay Engine.)*

### Security Flags
- `NEXT_PUBLIC_DEMO_MODE=true`
*(Must be set to `true` to ensure `/demo` routes do not execute real API charges against Groq/Livekit unless intended for live processing.)*
