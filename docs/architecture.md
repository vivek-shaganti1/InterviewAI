# Technical Architecture Deep Dive

InterviewAI is built on a modern, edge-compatible Next.js 15 stack designed to handle latency-sensitive, real-time AI orchestration. This document details the inner workings of our Multi-Agent Evaluation System, Telemetry Pipeline, and Execution Environment.

---

## 1. Request Lifecycle & Orchestration

The core of InterviewAI is an asynchronous event loop that processes Candidate input (audio/text) and orchestrates the AI Panel.

```mermaid
graph LR
    User([Candidate]) -->|Audio/Code| NextJS[Next.js App Router]
    NextJS -->|Upstash Redis| RateLimit{Rate Limiter}
    RateLimit -->|Allowed| Orchestrator[API Orchestrator]
    Orchestrator --> MemCheck[Memory Compressor]
    MemCheck --> Gemini[Gemini 2.5 Flash]
    Gemini --> DB[(Supabase PostgreSQL)]
    DB --> Recruiter([Recruiter Dashboard])
```

1. **Edge Ingestion:** Audio streams and code submissions hit Next.js Edge functions.
2. **Rate Limiting:** `Upstash Redis` enforces a sliding window limit (10 req / 10s) to prevent API abuse.
3. **Context Hydration:** The orchestrator fetches the candidate's persistent memory state and the Job Description from PostgreSQL (via Drizzle ORM).
4. **Evaluation:** The payload is sent to Google's Gemini SDK configured for structured JSON output.

---

## 2. Multi-Agent Consensus System

We utilize a "Mixture of Experts" approach at the prompt level. A single API request triggers a structured evaluation from 4 sub-agents, synthesized by a 5th.

```mermaid
classDiagram
    class Orchestrator {
      +evaluateAnswer()
    }
    class TechnicalAgent {
      +scoreLogic()
      +verifyComplexity()
    }
    class BehavioralAgent {
      +scoreClarity()
      +detectSTARMethod()
    }
    class AuthenticityAgent {
      +crossRefResume()
      +flagHallucinations()
    }
    class RecruiterAgent {
      +aggregateScores()
      +generateVerdict()
    }
    
    Orchestrator --> TechnicalAgent
    Orchestrator --> BehavioralAgent
    Orchestrator --> AuthenticityAgent
    TechnicalAgent --> RecruiterAgent
    BehavioralAgent --> RecruiterAgent
    AuthenticityAgent --> RecruiterAgent
```

When a candidate answers a question, the `evaluationReports` table is populated not just with a boolean pass/fail, but with individual, explainable JSON matrices from each agent. This ensures **Explainable AI Reasoning** for the human recruiter.

---

## 3. Persistent Memory & Token Compression

To maintain context over a 45-minute interview without hitting the LLM token ceiling, we implemented a rolling compression algorithm in `app/api/evaluation/route.ts`.

- **Threshold Trigger:** If conversation history exceeds 50 exchanges.
- **Compression Step:** The system preserves the first 5 exchanges (absolute context) and the last 45 (recent context), while summarizing the middle block into a dense embedding or text summary.
- **State Storage:** The `candidateMemoryStates` table stores these snapshots per iteration, allowing the interview to be paused and resumed days later.

---

## 4. Live Telemetry Pipeline

Candidate integrity is monitored strictly on the client side using `WebcamAnalyzer.tsx` (using MediaPipe/TensorFlow.js) and DOM event listeners.

1. **Data Collection:** Eye tracking (gaze deviation), tab visibility (`visibilitychange`), and keyboard cadence are sampled at 60Hz.
2. **Batching:** Throttled via `React.useCallback`, data is aggregated locally.
3. **Async Sync:** Every 5 seconds, an asynchronous POST request flushes the data to the `behavioralTelemetry` and `replayEvents` tables without blocking the main React render thread.
4. **Replay Rendering:** The Recruiter Dashboard queries these events and maps them to a scrubber timeline, showing exactly when a "Cheating Risk" spiked.

---

## 5. Sandboxed Code Execution

When a candidate submits code via the `CodeEditorPanel`:

1. Code is transmitted to the Next.js backend (`/api/execute-code`).
2. The payload is forwarded to a **Judge0 CE** instance.
3. Judge0 executes the code inside an isolated, ephemeral Docker container.
4. Execution time, memory footprint, and stdout/stderr are returned.
5. The **Technical Agent** receives the raw code *and* the Judge0 output to mathematically verify if the candidate achieved the requested Big-O complexity.
