# Final Platform Architecture: InterviewAI OS

## Overview
InterviewAI has successfully transitioned from an advanced hackathon prototype to a fully-realized **Venture-Ready AI Hiring Operating System**. The architecture is decoupled into secure orchestration layers, edge-compatible AI streaming, and rigorous enterprise security boundaries.

## Core Infrastructure
1. **Next.js 16 (Turbopack)**: Application shell & SSR dashboard generation.
2. **Vercel Edge Network**: Real-time AI agent logic & streaming evaluation API.
3. **Groq LPU**: Millisecond-latency LLM inference (Llama-3-70b-versatile).
4. **Supabase (PostgreSQL)**: Fully-typed repository-pattern persistent data layer.

## The Multi-Agent Hive
- **`MemoryAgent`**: Compresses conversation history via `/api/memory/compress` to prevent context window overflow.
- **`OrchestrationAgent`**: Dynamically dictates the state machine (`TECHNICAL`, `BEHAVIORAL`, `CODING`).
- **`EvaluationAgent`**: Processes JSON rubrics and emits discrete scores per node.
- **`JobIntelligenceAgent`**: Analyzes the candidate's uploaded resume against target job constraints.

## The Replay Matrix
Telemetry spikes (suspicion/confidence) are stored via Edge API during the session. The recruiter replay dashboard reconstructs the timeline, aligning video frames with code sandbox edits and AI sentiment logs.
