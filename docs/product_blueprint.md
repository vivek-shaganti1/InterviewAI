# OFFICIAL PRODUCT DESIGN + APP THEME DOCUMENTATION
**AI INTERVIEW INTELLIGENCE PLATFORM: ENTERPRISE EXPERIENCE BLUEPRINT**

---

## 1. PRODUCT OVERVIEW

**Platform Vision:** To become the definitive, bias-free intelligence layer for global technical hiring, replacing subjective human screening with empirical, multi-agent AI consensus.

**Mission Statement:** To eliminate the "Engineer Tax"—the thousands of hours senior engineers waste conducting early-stage interviews—while providing recruiters with mathematically verified, fraud-resistant candidate data.

**Product Positioning:** InterviewAI is not an "AI Chatbot." It is an **Enterprise Hiring Intelligence System**. It sits between the Applicant Tracking System (ATS) and the final human hiring manager, acting as a highly scalable, distributed intelligence mesh that tests, verifies, and audits candidates simultaneously.

**The Shift to Adaptive Intelligence:**
We are shifting the paradigm from *manual, synchronous interviews* (which are easily gamified, highly biased, and bottlenecked by human calendars) to *adaptive, intelligence-driven evaluations* (which are asynchronous, continuously scaling, mathematically rigorous, and fully auditable via the Replay Engine).

---

## 2. APP THEME SYSTEM

The visual identity is designed to inspire **trust, technical superiority, and calm intelligence.** It must feel like the command center of a top-tier aerospace company, not a generic HR portal.

**Primary Theme (Dark Mode Default):**
- **Background (`brand-bg`):** `#09090B` (Deep, almost-black slate).
- **Foreground (`brand-fg`):** `#FAFAFA` (Crisp off-white).

**Secondary Theme (Accents & Intelligence):**
- **Accent Green:** `#00FF87` (Represents system success, technical pass, and AI consensus).
- **Alert Red:** `#FF4444` (Represents fraud detection, integrity violations, and critical system alerts).
- **Processing Blue:** `#3B82F6` (Represents the AI actively thinking or executing code).

**Typography System:**
- **Primary Font:** *Inter* (Sleek, highly legible for dense telemetry data).
- **Display Font:** *Outfit* or *Geist* (Used for massive headers, creating a slight tech-startup edge).
- **Monospace Font:** *Fira Code* (Used strictly for candidate code inputs and raw telemetry logs).

**Glassmorphism & Material Standards:**
UI elements do not float in space; they sit on heavily layered glass planes.
- Panels use `bg-white/[0.02]` with a 1px border of `border-white/[0.05]`.
- Backdrops utilize extreme blur (`backdrop-blur-3xl`) to create depth without distraction.

**Motion & Interaction Philosophy:**
- **Micro-animations:** Every interaction (hover, click, submit) must have a snappy, frictionless response (Framer Motion `spring`, stiffness `300`, damping `30`).
- **AI Thinking States:** The UI must never freeze. When the AI is orchestrating, subtle ambient glows and pulsing border radii visually communicate "heavy cognitive load."

---

## 3. GLOBAL UX PHILOSOPHY

**Recruiter-First UX (Low Cognitive Overload):**
Recruiters look at hundreds of candidates a day. The dashboard must immediately surface the *verdict* (e.g., Score: 8.5/10 - Strong Hire), while allowing deep dives only when requested. 

**Explainable AI Interfaces:**
The AI's decision is never a black box. If a candidate is rejected for "Poor System Design," the UX must provide a 1-click link to the exact moment in the interview where the Technical Agent made that assessment.

**Confidence-Driven Layouts:**
We use spatial isolation to build trust. Critical metrics (like a 98% Integrity Score) are isolated in large, centered typography with high contrast, separating them from the dense, tabular data of the audit logs.

---

## 4. RECRUITER JOURNEY

**1. Onboarding & Org Creation:**
- **UX Layout:** A wizard-style stepper on a distraction-free background.
- **Emotional Intent:** Make the recruiter feel they are configuring a highly secure, private instance of a powerful system.

**2. Job Description (JD) Upload:**
- **Flow:** Recruiter pastes a JD. The AI dynamically extracts the exact technical stack, required seniority, and behavioral traits, instantly rendering a visual rubric.
- **AI Assistance:** "I see you need React. Should I heavily weight performance optimization algorithms in the sandbox?"

**3. Candidate Invite & Dashboard Tracking:**
- **Flow:** The recruiter sees a Kanban-style pipeline. Candidates move autonomously from "Invited" → "Interviewing" → "Evaluated".

**4. Replay Analysis & Hiring Decisions (The Core Loop):**
- **Flow:** Recruiter opens a candidate's profile. They are presented with the Executive Summary, the Replay Timeline (with flagged anomalies), and the Multi-Agent Consensus.
- **Action:** The recruiter reviews the AI's reasoning, optionally watches the 30-second flagged video clip, and clicks **Approve Hire** or **Reject**. This manual override is permanently logged in the audit trail.

---

## 5. CANDIDATE JOURNEY

**1. Interview Entry & Setup:**
- **UX Behavior:** The candidate is greeted by a calm, hardware-diagnostic screen. Webcams, microphones, and network latency are checked gracefully.
- **Stress Reduction:** Copywriting focuses on empowerment: *"Take your time. Think out loud. This environment is designed for you to show your best work."*

**2. The Adaptive Interview:**
- **Flow:** The AI greets the candidate audibly. The UI splits: webcam feed and standard conversational UI, which fluidly transforms into a Monaco Code Editor when a technical challenge begins.
- **Trust Indicators:** The UI explicitly states what is being recorded and why. Telemetry indicators are transparent (e.g., a small green lock icon indicating "Integrity Monitored").

**3. Final Submission:**
- **UX:** A warm, celebratory closing screen. The AI thanks the candidate and informs them that the recruiter will be in touch shortly.

---

## 6. AI INTERVIEWER PERSONALITY SYSTEM

**Tone & Conversational Pacing:**
- **Baseline:** Professional, highly empathetic, and inquisitive (similar to a Senior Staff Engineer mentoring a junior). 
- **Pacing:** The AI pauses naturally after the candidate finishes speaking (Wait 1.5s to ensure they are done). It does not interrupt unless the candidate is explicitly stuck in an infinite loop for 3+ minutes.

**Escalation Logic & Adaptive Questioning:**
- **Supportive Escalation:** If the candidate struggles with a Medium array manipulation, the AI will softly downshift: *"Let's take a step back. How would you approach this if we only had to find a single element?"*
- **Aggressive (Challenge) Escalation:** If a candidate instantly solves a Hard dynamic programming question in 10 seconds, the Authenticity Agent flags it. The Technical Agent immediately upshifts: *"Impressive speed. Can you orally walk me through exactly why you chose a 2D array instead of a hash map for state memoization?"*

---

## 7. MULTI-AGENT INTELLIGENCE FLOW

Instead of a monolithic LLM prompt, InterviewAI runs a distributed mesh:

1. **Technical Agent:** Evaluates Big-O complexity, syntax, and system architecture logic.
2. **Behavioral Agent:** Evaluates communication clarity, conflict resolution, and the STAR framework.
3. **Authenticity Agent:** The interrogator. Cross-references real-time answers against the provided PDF resume to detect fabrications.
4. **Telemetry Agent:** The edge-watcher. Analyzes eye-tracking, tab-switching, and keystroke anomalies (e.g., pasting 50 lines of code at once).
5. **Recruiter Agent (The Synthesizer):** Reads the JSON outputs of the 4 sub-agents, weights their findings based on the original JD rubric, and outputs the final Executive Report.

---

## 8. INTERVIEW ORCHESTRATION LIFECYCLE

**Phase 1: WARMUP (Mins 0-5)**
- *Objective:* Baseline the candidate's audio and reduce nerves.
- *AI Behavior:* Casual resume walkthrough.
- *Telemetry:* Establishing baseline eye-contact metrics.

**Phase 2: TECHNICAL DEEP DIVE (Mins 5-25)**
- *Objective:* Evaluate architectural reasoning and code execution.
- *AI Behavior:* Transitioning to Monaco Editor. High scrutiny on algorithmic logic.
- *Scoring Priority:* 80% Technical, 20% Behavioral.

**Phase 3: STRESS TEST / AUTHENTICITY (Mins 25-35)**
- *Objective:* Verify the candidate actually built what they claimed.
- *AI Behavior:* Probing deep into specific bottlenecks of past projects ("You mentioned scaling to 10M users on Redis. What eviction policy did you use and why did it fail?").

**Phase 4: CLOSING (Mins 35-40)**
- *Objective:* Wind down, allow candidate to ask questions about the company (which the AI answers based on the JD context).

---

## 9. BEHAVIORAL TELEMETRY SYSTEM

**How it Works:** 
Client-side `MediaPipe` tracks gaze vectors at 60fps. Next.js DOM event listeners track `blur`, `focus`, and `paste` events.

**Recruiter Interpretation (The Replay Engine):**
Telemetry is translated into a simple timeline scrub-bar for the recruiter.
- **Green Segments:** Nominal behavior (Candidate looking at the screen/code).
- **Red Spikes (Cheating Suspicion):** The system detects continuous off-screen gazing combined with rapid, unnatural typing (classic "reading off ChatGPT" behavior). The recruiter can click the red spike to watch the exact 15-second video clip.

---

## 10. CODING INTERVIEW EXPERIENCE

**Monaco Editor UX:**
A VSCode-equivalent interface directly in the browser. Supports Python, JS/TS, Go, and Java. 

**Judge0 Execution Flow:**
When the candidate clicks "Run", the payload hits our Next.js backend, routes to a Judge0 isolated Docker container, and streams the execution time, space memory footprint, and stdout back to the UI. 

**AI Interaction during Coding:**
The AI sees the *execution output*, not just the raw code. If the code times out (`TLE`), the AI gently prompts: *"It looks like the O(N^2) approach is timing out on the edge cases. Can we optimize the inner loop?"*

---

## 11. REPLAY + RECRUITER ANALYTICS

**The Replay UX Philosophy:**
Recruiters do not have 45 minutes to watch an interview. The Replay Engine condenses the interview into a 2-minute highlight reel of "Crucial Moments."

**Explainable AI Overlays:**
Throughout the replay video, dynamic overlays appear. If the candidate is speaking, an overlay from the Behavioral Agent might appear: *[Analyzed: Candidate successfully utilized STAR framework to explain conflict resolution.]*

---

## 12. ENTERPRISE DASHBOARD SYSTEM

**Information Hierarchy:**
1. **Macro (Organization Level):** Top funnel metrics. "45 Candidates Evaluated this week. 3 Strong Hires found. 12 Integrity Violations."
2. **Meso (Role Level):** "Senior Frontend Engineer - 5 Candidates in 'Awaiting Review' status."
3. **Micro (Candidate Level):** The deep-dive Replay Engine and Executive PDF Report.

---

## 13. SECURITY + TRUST MODEL

**Enterprise Safety First:**
- **Sandbox Isolation:** All candidate code runs in ephemeral, network-isolated Docker containers (Judge0). 
- **Telemetry Privacy:** Video and audio feeds are processed locally on the edge where possible. Video is only saved to secure, Row-Level-Security (RLS) encrypted Supabase buckets if the enterprise opts-in for auditability.
- **Audit Trails:** The AI cannot hire or reject a candidate autonomously. It acts as an advisor. The human recruiter *must* trigger the final state change, and their IP and timestamp are permanently logged.

---

## 14. PERFORMANCE + ENGINEERING PHILOSOPHY

**Edge-Safe Architecture:**
The platform is aggressively optimized for low latency. Audio chunks and LLM streaming utilize the Next.js Edge Runtime. 

**Memory Optimization:**
To prevent hitting Gemini 2.5's token limits and racking up massive API bills, the Orchestration engine utilizes a **Sliding Window Context Compressor**. The middle 80% of a 40-minute transcript is dynamically compressed into dense semantic summaries, preserving only the absolute most recent, raw context for immediate reactivity.

---

## 15. FUTURE ROADMAP

**Phase 11 & Beyond:**
- **Photorealistic Voice Avatars:** Transitioning from audio-only AI responses to low-latency, WebRTC-streamed 3D avatars.
- **Live Collaborative Whiteboarding:** Allowing candidates to draw system design architecture diagrams that the Vision API can evaluate in real-time.
- **Autonomous Recruiter Copilots:** Integrating directly with ATS systems (Workday, Greenhouse) to autonomously move candidates through the pipeline based on the AI's consensus threshold, requiring human intervention only for edge cases.

---
*(End of Enterprise Experience Blueprint)*
