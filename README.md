# InterviewAI — Enterprise Hiring Intelligence Platform

![InterviewAI Hero Banner](/public/docs/hero-banner.png)

> **Hire with Unfair Intelligence.** <br/>
> InterviewAI replaces brittle, bias-prone single interviewers with a distributed, high-availability AI intelligence mesh. It conducts adaptive technical and behavioral interviews, monitors browser-level candidate telemetry, and generates executive-grade consensus reports.

[![Next.js](https://img.shields.io/badge/Next.js-15.0-black?logo=next.js)](https://nextjs.org/)
[![Turbopack](https://img.shields.io/badge/Turbopack-Enabled-blue?logo=vercel)](https://vercel.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Database-3ECF8E?logo=supabase)](https://supabase.com/)
[![Drizzle](https://img.shields.io/badge/Drizzle-ORM-C5F74F)](https://orm.drizzle.team/)
[![Upstash](https://img.shields.io/badge/Upstash-Redis-00E9A3?logo=redis)](https://upstash.com/)
[![Sentry](https://img.shields.io/badge/Sentry-Observability-362D59?logo=sentry)](https://sentry.io/)

---

## 🧠 The Problem
Traditional technical interviews are unscalable, heavily biased, and easily gamified by LLMs (e.g., ChatGPT). Engineers spend hundreds of hours interviewing instead of building, and recruiters lack transparent, empirical data on candidate integrity and reasoning.

## 🚀 The Solution: Distributed Multi-Agent Panels
InterviewAI conducts fully asynchronous, interactive video/voice technical screens. But instead of a single chatbot, the candidate is evaluated simultaneously by **Five Specialized AI Agents**:

1. **👨‍💻 Technical Agent:** Evaluates code optimality (Big O), system design choices, and architectural reasoning.
2. **🤝 Behavioral Agent:** Tracks communication clarity, confidence, and structure (STAR method).
3. **🛡️ Authenticity Agent:** Cross-references answers against the candidate's resume for hallucinations or contradictions.
4. **👁️ Telemetry Agent:** An edge-based watchdog monitoring eye-tracking, tab-switching, and keystroke cadence to prevent cheating.
5. **🎯 Recruiter Agent (Consensus):** Synthesizes the findings of the other 4 agents into a final "Strong Hire" / "Reject" verdict.

---

## 📐 System Architecture

### AI Orchestration Flow

```mermaid
sequenceDiagram
    participant C as Candidate (Browser)
    participant E as Edge Server (Next.js)
    participant A as Agent Orchestrator
    participant M as Persistent Memory
    participant S as Sandboxed Judge0

    C->>E: Speaks Answer / Submits Code
    E->>A: Triggers Evaluation Route
    A->>M: Fetch Candidate Context & JD
    A->>S: (If Code) Execute Python/JS
    S-->>A: Execution Time/Space Output
    
    par Multi-Agent Evaluation
        A->>A: Technical Agent Eval
        A->>A: Behavioral Agent Eval
        A->>A: Authenticity Agent Eval
    end
    
    A->>M: Write Consensus to Postgres
    A-->>E: Return Next Question
    E-->>C: TTS Audio Response
```

### Edge Telemetry & Replay Pipeline

```mermaid
graph TD
    A[Browser Camera / Events] --> B{WebcamAnalyzer.tsx}
    B -->|Face Mesh| C[Eye Contact Tracking]
    B -->|DOM Events| D[Tab Switch & Paste Watcher]
    
    C --> E(Telemetry Aggregator)
    D --> E
    
    E -->|Batched Sync every 5s| F[Next.js App Route]
    F -->|Upstash Redis| G{Rate Limiter}
    G -->|Valid| H[(Supabase PostgreSQL)]
    
    H --> I[Recruiter Replay Dashboard]
    I --> J[Time-Synced Audit Log]
```

---

## 🛠️ Core Features

* **Real-Time Voice/Video Simulation:** High-fidelity TTS/STT pipelines for natural, interruptible conversation.
* **Live Cheat Detection:** Client-side tracking of browser focus, copy-pasting, and unnatural eye movements, flagged directly on the recruiter's timeline.
* **Code Execution Sandbox:** Integrated with Judge0. Candidates write real code; the AI analyzes not just if it works, but if the asymptotic complexity matches the requirement.
* **Persistent Memory:** Context is optimized via sliding window compression, ensuring the AI "remembers" what the candidate said 20 minutes ago.
* **Recruiter Replay Engine:** A cinematic timeline visualizer allowing hiring managers to jump exactly to the moment a candidate struggled or cheated, complete with "Explainable AI" tooltips.
* **Stateless PDF Exports:** One-click generation of Executive Consensus Reports for ATS integration.

---

## 💻 Tech Stack & Enterprise Infrastructure

* **Framework:** Next.js 15 (App Router, Turbopack, React Server Components)
* **Styling:** Tailwind CSS + Framer Motion (Glassmorphism, Micro-animations)
* **Database & Auth:** Supabase (PostgreSQL) + Drizzle ORM
* **Caching & Rate Limiting:** Upstash Redis (Sliding Window on Edge)
* **Observability:** Sentry (Global Error Tracking, Core Web Vitals)
* **AI Orchestration:** Google Gemini SDK (Structured JSON Outputs, Multimodal)
* **Code Execution:** Judge0 CE (Sandboxed Docker containers)

---

## ⚙️ Local Deployment

### 1. Clone the Repository
```bash
git clone https://github.com/your-org/interview-ai.git
cd interview-ai
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Environment Variables
Create a `.env.local` file in the root:
```env
NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
UPSTASH_REDIS_REST_URL=your-upstash-url
UPSTASH_REDIS_REST_TOKEN=your-upstash-token
SENTRY_AUTH_TOKEN=your-sentry-token
GOOGLE_GENERATIVE_AI_API_KEY=your-gemini-key
JUDGE0_API_URL=https://judge0-ce.p.rapidapi.com
JUDGE0_API_KEY=your-rapidapi-key
```

### 4. Push Database Schema
```bash
npx drizzle-kit push
# Optionally seed demo enterprise datasets:
npx tsx lib/db/seed.ts
```

### 5. Run the Edge Server
```bash
npm run dev
```

---

## 🛡️ Trust & Security
InterviewAI is built with enterprise compliance in mind. All candidate evaluations require a "Recruiter Override" explicitly confirming the AI's hiring decision. Telemetry data is temporarily cached in Redis and securely flushed to row-level secured (RLS) PostgreSQL instances.

---
*Built for the future of engineering teams.*

## Production Deployment (Vercel)

This project is optimized for deployment on Vercel with PostgreSQL persistence.

### 1. Vercel Configuration
1. Push your repository to GitHub.
2. Import the repository in Vercel.
3. Ensure the Build Command is `npm run build`.

### 2. Environment Variables
Add the following Environment Variables in Vercel under Project Settings:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `DATABASE_URL`

### 3. Optimization Notes
- Edge boundaries are correctly defined.
- Animations and transitions have been aggressively tuned for snappy UI latency.
- "Dummy" delays have been removed to ensure instant interactions.
- PostgreSQL ORM uses connection pooling optimizations.

