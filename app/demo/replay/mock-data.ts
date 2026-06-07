export const MOCK_SCENARIOS = {
  backend: {
    id: "demo-backend-001",
    label: "Backend Engineer",
    session: {
      id: "demo-backend-001",
      roleAppliedFor: "Senior Backend Engineer",
      status: "completed",
      overallScore: 92,
      startedAt: new Date(Date.now() - 3600000).toISOString(),
      completedAt: new Date().toISOString(),
    },
    candidate: {
      fullName: "Sarah Connor",
      email: "sarah.connor@example.com",
      github: "github.com/sconnor",
    },
    telemetry: [
      { focusScore: 95, stressLevel: "LOW", cheatingRisk: "LOW", eyeContact: "HIGH", readingSuspicion: "LOW", timestamp: 0 },
      { focusScore: 96, stressLevel: "LOW", cheatingRisk: "LOW", eyeContact: "HIGH", readingSuspicion: "LOW", timestamp: 100 },
      { focusScore: 92, stressLevel: "MODERATE", cheatingRisk: "LOW", eyeContact: "MEDIUM", readingSuspicion: "LOW", timestamp: 200 },
      { focusScore: 98, stressLevel: "LOW", cheatingRisk: "LOW", eyeContact: "HIGH", readingSuspicion: "LOW", timestamp: 300 },
      { focusScore: 95, stressLevel: "LOW", cheatingRisk: "LOW", eyeContact: "HIGH", readingSuspicion: "LOW", timestamp: 400 },
      { focusScore: 90, stressLevel: "MODERATE", cheatingRisk: "LOW", eyeContact: "MEDIUM", readingSuspicion: "LOW", timestamp: 500 },
      { focusScore: 97, stressLevel: "LOW", cheatingRisk: "LOW", eyeContact: "HIGH", readingSuspicion: "LOW", timestamp: 600 },
    ],
    evaluations: [
      {
        question: "Explain database indexing and how it affects read/write performance.",
        answer: "Indexes are like a table of contents for a database. They significantly speed up read operations by providing a fast lookup path (often a B-Tree). However, they slow down write operations because the index must be updated every time data is inserted, updated, or deleted.",
        technicalScore: 95,
        communicationScore: 92,
        architectureScore: 90,
        authenticityScore: 98,
        strengths: "Clear analogy, accurate trade-off description.",
        weaknesses: "Could have mentioned specific index types like Hash or GIN.",
        suspiciousClaims: "",
      },
      {
        question: "Design a scalable notification system.",
        answer: "I'd use a distributed message queue like Kafka or RabbitMQ to decouple producers from consumers. The API Gateway receives the event, publishes to a topic. Workers subscribe to topics based on channels (Email, SMS, Push) and process them. We'd need a dead-letter queue for retries and an idempotency key to prevent duplicate notifications.",
        technicalScore: 94,
        communicationScore: 89,
        architectureScore: 96,
        authenticityScore: 97,
        strengths: "Solid understanding of async processing, idempotency, and decoupling.",
        weaknesses: "Didn't discuss rate limiting or user preferences.",
        suspiciousClaims: "",
      },
      {
        question: "What is the difference between SQL and NoSQL?",
        answer: "SQL databases are relational, use structured schemas, and generally scale vertically. They are great for complex queries and ACID transactions. NoSQL databases are non-relational, flexible schemas, and scale horizontally easily. They are better for unstructured data, rapid iteration, and massive scale.",
        technicalScore: 88,
        communicationScore: 95,
        architectureScore: 85,
        authenticityScore: 99,
        strengths: "Good high-level comparison.",
        weaknesses: "Slightly generalized. Some NoSQL databases support ACID now.",
        suspiciousClaims: "",
      },
      {
        question: "Explain the CAP theorem.",
        answer: "CAP stands for Consistency, Availability, and Partition tolerance. It states that in a distributed data store, you can only guarantee two out of the three. Since network partitions (P) are unavoidable in distributed systems, you basically have to choose between Consistency and Availability during a network failure.",
        technicalScore: 96,
        communicationScore: 94,
        architectureScore: 92,
        authenticityScore: 98,
        strengths: "Accurate understanding that P is unavoidable.",
        weaknesses: "None.",
        suspiciousClaims: "",
      },
      {
        question: "How would you optimize a slow API?",
        answer: "First, I'd profile the endpoint to find the bottleneck. If it's the database, I'd look for missing indexes, N+1 queries, or caching opportunities using Redis. If it's computation, I'd look to optimize algorithms or offload to background workers. I'd also check network latency and payload size, maybe implement pagination or GraphQL.",
        technicalScore: 92,
        communicationScore: 90,
        architectureScore: 90,
        authenticityScore: 96,
        strengths: "Systematic approach to debugging, good coverage of common issues.",
        weaknesses: "Could elaborate on specific profiling tools.",
        suspiciousClaims: "",
      }
    ],
    events: [
      { eventType: "system", eventTimestamp: 0, metadata: { message: "Interview session started." } },
      { eventType: "ai", eventTimestamp: 10, metadata: { message: "AI Agent: Asked about database indexing." } },
      { eventType: "telemetry", eventTimestamp: 45, metadata: { message: "Candidate maintained strong eye contact." } },
      { eventType: "ai", eventTimestamp: 120, metadata: { message: "AI Agent: Probed on scalable notification systems." } },
      { eventType: "code", eventTimestamp: 180, metadata: { message: "Candidate started system design sketch." } },
      { eventType: "telemetry", eventTimestamp: 210, metadata: { message: "Stress level slightly elevated during system design." } },
      { eventType: "ai", eventTimestamp: 300, metadata: { message: "AI Agent: Shifted to CAP theorem discussion." } },
      { eventType: "ai", eventTimestamp: 450, metadata: { message: "AI Agent: Asked for API optimization strategies." } },
      { eventType: "code", eventTimestamp: 500, metadata: { message: "Candidate wrote pseudo-code for Redis caching." } },
      { eventType: "system", eventTimestamp: 590, metadata: { message: "Interview session completed." } }
    ],
    coding: [
      { sourceCode: "// Waiting for coding task...", language: "typescript", createdAt: new Date(Date.now() - 3600000).toISOString() },
      { sourceCode: "// System Design: Notification System\n\n// 1. API Gateway\n// 2. Kafka Topic\n// 3. Workers (Email, SMS, Push)", language: "typescript", createdAt: new Date(Date.now() - 3000000).toISOString() },
      { sourceCode: "async function getUserData(userId: string) {\n  // check cache first\n  const cached = await redis.get(`user:${userId}`);\n  if (cached) return JSON.parse(cached);\n\n  // DB fallback\n  const user = await db.users.findUnique({ where: { id: userId } });\n  await redis.set(`user:${userId}`, JSON.stringify(user), 'EX', 3600);\n  return user;\n}", language: "typescript", createdAt: new Date(Date.now() - 1000000).toISOString() }
    ],
    consensus: [
      {
        techAgentNotes: "Sarah demonstrated deep backend knowledge. Her system design for the notification service was solid and she quickly identified caching as a primary API optimization.",
        behavioralAgentNotes: "Communicates clearly and methodically. Handled follow-up questions confidently.",
        authAgentNotes: "No suspicious behavior detected. Consistent typing patterns and eye contact.",
        recruiterAgentDecision: "STRONG HIRE",
      }
    ],
    decision: {
      decision: "STRONG HIRE",
      confidenceScore: 91,
      executiveSummary: "Sarah is a highly capable backend engineer with strong system design skills and a deep understanding of distributed systems. She communicated effectively and showed no signs of academic dishonesty.",
      whyPassed: "Excellent system design knowledge, clear communication, strong grasp of database optimization.",
      whyFailed: "",
    }
  },
  frontend: {
    id: "demo-frontend-001",
    label: "Frontend Engineer",
    session: {
      id: "demo-frontend-001",
      roleAppliedFor: "Senior Frontend Engineer",
      status: "completed",
      overallScore: 89,
      startedAt: new Date(Date.now() - 3600000).toISOString(),
      completedAt: new Date().toISOString(),
    },
    candidate: {
      fullName: "Alex Chen",
      email: "alex.chen@example.com",
      github: "github.com/alexc",
    },
    telemetry: [
      { focusScore: 90, stressLevel: "LOW", cheatingRisk: "LOW", eyeContact: "HIGH", readingSuspicion: "LOW", timestamp: 0 },
      { focusScore: 85, stressLevel: "MODERATE", cheatingRisk: "LOW", eyeContact: "MEDIUM", readingSuspicion: "LOW", timestamp: 300 },
      { focusScore: 95, stressLevel: "LOW", cheatingRisk: "LOW", eyeContact: "HIGH", readingSuspicion: "LOW", timestamp: 600 },
    ],
    evaluations: [
      {
        question: "Explain React's reconciliation process.",
        answer: "React uses a virtual DOM to compare the new UI state with the old one. It employs a diffing algorithm (reconciliation) to find the minimum number of changes needed to update the actual DOM, which is expensive to mutate. It assumes elements of different types produce different trees and uses 'keys' to track list items across renders.",
        technicalScore: 92,
        communicationScore: 90,
        architectureScore: 88,
        authenticityScore: 95,
        strengths: "Clear explanation of virtual DOM and diffing.",
        weaknesses: "Could mention Fiber architecture.",
        suspiciousClaims: "",
      }
    ],
    events: [
      { eventType: "system", eventTimestamp: 0, metadata: { message: "Interview session started." } },
      { eventType: "ai", eventTimestamp: 20, metadata: { message: "AI Agent: Asked about React reconciliation." } },
      { eventType: "code", eventTimestamp: 150, metadata: { message: "Candidate started writing a custom hook." } },
      { eventType: "system", eventTimestamp: 590, metadata: { message: "Interview session completed." } }
    ],
    coding: [
      { sourceCode: "function useDebounce(value, delay) {\n  const [debouncedValue, setDebouncedValue] = useState(value);\n\n  useEffect(() => {\n    const handler = setTimeout(() => {\n      setDebouncedValue(value);\n    }, delay);\n\n    return () => {\n      clearTimeout(handler);\n    };\n  }, [value, delay]);\n\n  return debouncedValue;\n}", language: "javascript", createdAt: new Date().toISOString() }
    ],
    consensus: [
      {
        techAgentNotes: "Alex showed great proficiency in React internals and custom hooks.",
        behavioralAgentNotes: "Very relaxed and articulate.",
        authAgentNotes: "All clear.",
        recruiterAgentDecision: "HIRE",
      }
    ],
    decision: {
      decision: "HIRE",
      confidenceScore: 88,
      executiveSummary: "Alex is a solid frontend engineer with good knowledge of React patterns.",
      whyPassed: "Strong React knowledge, good coding skills.",
      whyFailed: "",
    }
  }
};
