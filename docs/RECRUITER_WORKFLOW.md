# Recruiter Workflow Optimization

## 1. Candidate Generation
Recruiters generate unique secure session links via the Enterprise Dashboard (`/enterprise/dashboard`). These links have built-in time-to-live (TTL) logic and authenticate the candidate directly to the sandbox.

## 2. Live Monitoring (The God View)
Via `/dashboard/live/[sessionId]`, the recruiter can observe multiple simultaneous AI interviews.
- **Real-time WebRTC Feeds**: Live video from the candidate.
- **Active Node Tracker**: Which question is the AI currently deploying?
- **Suspicion Alerts**: Live push notifications if a candidate drops visual focus or triggers anti-cheat heuristics.

## 3. Asynchronous Replay (The Replay Engine)
Via `/dashboard/replay/[sessionId]`, recruiters can review the entire session asynchronously.
The timeline features heatmaps showing exact moments where the candidate excelled or struggled, mapped directly to video timestamps.

## 4. The Dossier
Once an interview completes, the platform compiles the `/api/pdf` LaTeX dossier. This allows recruiters to bypass reading transcripts entirely—they receive a pristine 1-page PDF summarizing Candidate Percentile, Role Readiness, and Multi-Agent Consensus to forward to the VP of Engineering.
