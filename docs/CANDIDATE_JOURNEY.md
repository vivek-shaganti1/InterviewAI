# The Candidate Journey

## 1. Cinematic Onboarding
The journey begins at `/join/[roomCode]`.
Candidates are greeted with a futuristic system boot sequence. Sound effects fire as WebRTC device mounting (camera, mic) is negotiated, setting a high-stakes, premium tone for the interview.

## 2. The Sandbox
The main interview phase (`/interview/session/[id]`) acts as a secure container.
- The UI mounts the `Monaco Editor` for live coding, with external hydration errors suppressed by the `RuntimeShield`.
- The candidate can code while conversing with the AI in real-time, matching the cognitive load of a real on-site engineering interview.

## 3. Post-Interview Gamification
Upon finishing, the candidate does not get an immediate hard rejection or acceptance.
Instead, they are routed to `/network/dashboard` where they see a gamified breakdown of their communication clarity and logic pacing, generating a positive UX loop even if they are ultimately not selected by the recruiter.
