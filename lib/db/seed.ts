import { db } from "./index";
import { 
  organizations, 
  candidates, 
  interviewSessions, 
  behavioralTelemetry, 
  evaluationReports, 
  agentConsensusLogs 
} from "./schema";

/**
 * Enterprise Demo Data Seeder
 * Use this to generate sample candidates for the Recruiter Demo.
 */
export async function seedDemoData() {
  if (!db) {
    console.warn("⚠️ seedDemoData requires a live database connection. Skipping in memory/offline mode.");
    return;
  }
  console.log("🌱 Seeding Demo Enterprise Data...");

  // 1. Create Organization
  const [org] = await db.insert(organizations).values({
    name: "Acme AI Corp",
    plan: "enterprise",
  }).returning();

  // 2. Create Candidate 1 (Strong Candidate)
  const [candidate1] = await db.insert(candidates).values({
    email: "sarah.connor@example.com",
    fullName: "Sarah Connor",
    organizationId: org.id,
    resumeUrl: "https://example.com/resume/sarah.pdf",
    github: "github.com/sarah-ai",
  }).returning();

  // 3. Create Session 1 (Passed)
  const [session1] = await db.insert(interviewSessions).values({
    candidateId: candidate1.id,
    organizationId: org.id,
    roleAppliedFor: "Senior AI Engineer",
    status: "completed",
    overallScore: 92,
    hiringDecision: "STRONG_HIRE",
  }).returning();

  // 4. Create Telemetry for Session 1 (Good)
  await db.insert(behavioralTelemetry).values({
    sessionId: session1.id,
    focusScore: 95,
    stressLevel: "LOW",
    cheatingRisk: "NONE",
    eyeContact: "HIGH",
    readingSuspicion: false,
  });

  // 5. Create Eval Report 1
  const [eval1] = await db.insert(evaluationReports).values({
    sessionId: session1.id,
    question: "Explain the architectural differences between an MoE model and a standard dense transformer.",
    answer: "Mixture of Experts routes tokens to specific expert networks, keeping active parameters low during inference while scaling total parameters. Dense models activate all parameters for every token.",
    technicalScore: 95,
    communicationScore: 90,
    architectureScore: 94,
    authenticityScore: 98,
    strengths: JSON.stringify(["Clear concise explanation", "Deep architectural knowledge", "No hesitation"]),
    weaknesses: JSON.stringify([]),
    suspiciousClaims: JSON.stringify([]),
  }).returning();

  // 6. Consensus Log 1
  await db.insert(agentConsensusLogs).values({
    sessionId: session1.id,
    evaluationReportId: eval1.id,
    techAgentNotes: "Excellent grasp of MoE routing mechanics.",
    behavioralAgentNotes: "Maintained strong eye contact and confident tone.",
    authAgentNotes: "Zero signs of reading. Answer formulated dynamically.",
    recruiterAgentDecision: "Proceed to final round.",
  });

  // -------------------------------------------------------------------
  // Create Candidate 2 (Suspicious Candidate)
  // -------------------------------------------------------------------

  const [candidate2] = await db.insert(candidates).values({
    email: "john.doe@example.com",
    fullName: "John Doe",
    organizationId: org.id,
    resumeUrl: "https://example.com/resume/jdoe.pdf",
  }).returning();

  const [session2] = await db.insert(interviewSessions).values({
    candidateId: candidate2.id,
    organizationId: org.id,
    roleAppliedFor: "React Frontend Developer",
    status: "completed",
    overallScore: 45,
    hiringDecision: "REJECT",
  }).returning();

  // Bad Telemetry
  await db.insert(behavioralTelemetry).values({
    sessionId: session2.id,
    focusScore: 40,
    stressLevel: "HIGH",
    cheatingRisk: "CRITICAL",
    eyeContact: "LOW",
    readingSuspicion: true,
  });

  // Bad Eval
  const [eval2] = await db.insert(evaluationReports).values({
    sessionId: session2.id,
    question: "How do you handle memory leaks in React single-page applications?",
    answer: "You just use useEffect and clear timeouts. I think that's it.",
    technicalScore: 40,
    communicationScore: 60,
    architectureScore: 30,
    authenticityScore: 20,
    strengths: JSON.stringify(["Basic understanding of useEffect"]),
    weaknesses: JSON.stringify(["Lack of depth", "Missed closure leaks", "Missed event listeners"]),
    suspiciousClaims: JSON.stringify(["Typing noise detected during 10s pause before answering."]),
  }).returning();

  // Bad Consensus Log
  await db.insert(agentConsensusLogs).values({
    sessionId: session2.id,
    evaluationReportId: eval2.id,
    techAgentNotes: "Superficial understanding of React lifecycle and garbage collection.",
    behavioralAgentNotes: "High stress detected. Voice pitch elevated during technical probing.",
    authAgentNotes: "CRITICAL: Eyes darting to a secondary monitor. Likely reading from ChatGPT.",
    recruiterAgentDecision: "Reject. Integrity violation suspected.",
  });

  console.log("✅ Demo Enterprise Data Seeded!");
}
