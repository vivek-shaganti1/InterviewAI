# InterviewAI - Enterprise Deployment Guide

## 1. System Requirements

*   **Node.js**: v20.x or higher
*   **Package Manager**: `npm` or `pnpm`
*   **Database**: Supabase (PostgreSQL)
*   **Compute**: Vercel Edge Network (Recommended) or Docker Swarm

## 2. Environment Configuration

1. Copy `.env.example` to `.env.local`
2. Populate the keys:
   - **Groq LPU API Key** (Crucial for ultra-low latency LLM inference)
   - **Supabase Credentials** (Database and Auth)
   - **Judge0 API Key** (For the secure coding sandbox)
   - **LiveKit Credentials** (For WebRTC / Webcam stream)

## 3. Production Build & Validation

The codebase utilizes deep hydration and strict TypeScript checks.
Run the stabilization suite before deploying:

```bash
# 1. Type Check
npx tsc --noEmit

# 2. Lint
npm run lint

# 3. Production Build
npm run build
```

## 4. Vercel Deployment

1. Connect the GitHub repository to Vercel.
2. Set the framework preset to **Next.js**.
3. Add all variables from `.env.local` to the Vercel Environment Variables dashboard.
4. Click **Deploy**.

> **Note on Edge Functions**: The `app/api/orchestration` routes rely on Vercel Edge compatibility. Ensure no Node-specific modules (like `fs` or `child_process`) are imported directly in edge-bound route handlers.

## 5. Telemetry & Analytics

The `RuntimeShield` (located in `app/layout.tsx`) catches and swallows expected Monaco editor initialization warnings in production to prevent hydration mismatches from polluting the telemetry stream. DO NOT remove it.

## 6. PDF / LaTeX Export

The application generates Executive Dashboards using TeX. By default, it hits an external compiler URL. If hosting on a VPC, ensure you have a microservice running `pdflatex` to process the JSON payloads from `app/api/pdf/route.ts`.
