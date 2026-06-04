require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const Groq = require('groq-sdk');
const { v4: uuidv4 } = require('uuid');

async function testHiringDecision() {
    console.log("=== UNIFIED HIRING DECISION ENGINE TEST ===\n");
    
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    // 1. Setup Table Schema
    await pool.query(`
        CREATE TABLE IF NOT EXISTS hiring_decisions (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            session_id uuid NOT NULL,
            candidate_id uuid NOT NULL,
            organization_id uuid NOT NULL,
            decision text NOT NULL,
            confidence_score integer NOT NULL,
            why_passed text,
            why_failed text,
            major_strengths jsonb,
            major_weaknesses jsonb,
            risk_factors jsonb,
            growth_potential text,
            skills_breakdown jsonb,
            evidence_quality integer,
            interview_coverage integer,
            data_completeness integer,
            suspicion_score integer,
            cheating_impact_applied text,
            executive_summary text NOT NULL,
            created_at timestamp DEFAULT now() NOT NULL
        );

        CREATE TABLE IF NOT EXISTS candidate_resumes (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            candidate_id uuid NOT NULL,
            organization_id uuid NOT NULL,
            session_id uuid,
            raw_text text NOT NULL,
            skills jsonb,
            frameworks jsonb,
            languages jsonb,
            experience jsonb,
            education jsonb,
            projects jsonb,
            created_at timestamp DEFAULT now() NOT NULL
        );

        CREATE TABLE IF NOT EXISTS evaluation_reports (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            session_id uuid NOT NULL,
            question text NOT NULL,
            answer text NOT NULL,
            technical_score integer NOT NULL,
            communication_score integer NOT NULL,
            architecture_score integer NOT NULL,
            authenticity_score integer NOT NULL,
            suspicious_claims jsonb,
            strengths jsonb,
            weaknesses jsonb,
            feedback text
        );

        CREATE TABLE IF NOT EXISTS coding_questions (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            title text NOT NULL,
            difficulty text NOT NULL,
            description text NOT NULL
        );

        CREATE TABLE IF NOT EXISTS coding_attempts (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            question_id uuid NOT NULL,
            session_id uuid NOT NULL,
            candidate_id uuid NOT NULL,
            source_code text NOT NULL,
            language text NOT NULL,
            execution_time_ms integer,
            passed_tests integer,
            total_tests integer
        );

        CREATE TABLE IF NOT EXISTS coding_reviews (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            attempt_id uuid NOT NULL,
            session_id uuid NOT NULL,
            candidate_id uuid NOT NULL,
            ai_review jsonb,
            overall_score integer
        );

        CREATE TABLE IF NOT EXISTS behavioral_telemetry (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            session_id uuid NOT NULL,
            timestamp timestamp DEFAULT now() NOT NULL,
            focus_score integer NOT NULL,
            stress_level text NOT NULL,
            cheating_risk text NOT NULL,
            reading_suspicion boolean DEFAULT false,
            eye_contact text,
            fatigue_level text
        );
    `);

    const rand = Math.floor(Math.random() * 100000);
    const orgId = (await pool.query("INSERT INTO organizations (name) VALUES ('Acme Corp ' || $1) RETURNING id", [rand])).rows[0].id;
    const userId = (await pool.query("INSERT INTO users (id, email, role) VALUES (gen_random_uuid(), 'recruiter' || $1 || '@acme.com', 'recruiter') RETURNING id", [rand])).rows[0].id;
    await pool.query("INSERT INTO recruiters (id) VALUES ($1) ON CONFLICT DO NOTHING", [userId]);
    const roomId = (await pool.query("INSERT INTO interview_rooms (organization_id, created_by, name, room_code) VALUES ($1, $2, 'Backend Eng', 'BE' || $3) RETURNING id", [orgId, userId, rand])).rows[0].id;
    const candidateId = (await pool.query("INSERT INTO candidates (id, email, full_name, organization_id) VALUES (gen_random_uuid(), 'dev' || $1 || '@example.com', 'Alice Smith', $2) RETURNING id", [rand, orgId])).rows[0].id;
    const sessionId = (await pool.query("INSERT INTO interview_sessions (id, candidate_id, recruiter_id, organization_id, role_applied_for, status) VALUES (gen_random_uuid(), $1, $2, $3, 'Software Engineer', 'completed') RETURNING id", [candidateId, userId, orgId])).rows[0].id;

    // 3. Insert Resume Intelligence
    await pool.query(
        "INSERT INTO candidate_resumes (id, candidate_id, organization_id, session_id, raw_text, skills, experience) VALUES (gen_random_uuid(), $1, $2, $3, 'Senior Engineer...', $4, $5)", 
        [
            candidateId, 
            orgId,
            sessionId,
            JSON.stringify(["Node.js", "Postgres", "React", "System Design", "AWS"]),
            JSON.stringify([{ title: "Senior Engineer", company: "TechFlow", years: 4 }])
        ]
    );

    // 4. Insert Evaluation Reports (Interview Brain)
    await pool.query(
        "INSERT INTO evaluation_reports (session_id, question, answer, technical_score, communication_score, architecture_score, authenticity_score) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        [sessionId, "Explain how Node.js event loop works.", "The event loop has phases like timers, poll, and check. Promises go to microtask queue which runs before the next phase.", 92, 90, 85, 95]
    );
    await pool.query(
        "INSERT INTO evaluation_reports (session_id, question, answer, technical_score, communication_score, architecture_score, authenticity_score) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        [sessionId, "How do you scale a Postgres database?", "You can use read replicas for read heavy workloads, and partition large tables.", 80, 85, 75, 95]
    );

    // 5. Insert Coding Reviews (Coding Engine)
    const questionId = (await pool.query("INSERT INTO coding_questions (title, difficulty, description) VALUES ('Two Sum', 'Easy', 'Find two numbers') RETURNING id")).rows[0].id;
    const attemptId = (await pool.query("INSERT INTO coding_attempts (question_id, session_id, candidate_id, source_code, language, execution_time_ms, passed_tests, total_tests) VALUES ($1, $2, $3, 'code', 'javascript', 50, 10, 10) RETURNING id", [questionId, sessionId, candidateId])).rows[0].id;

    await pool.query(
        "INSERT INTO coding_reviews (session_id, candidate_id, attempt_id, ai_review, overall_score) VALUES ($1, $2, $3, $4, $5)",
        [sessionId, candidateId, attemptId, JSON.stringify({ codeQuality: 95, problemSolving: 100, complexity: 90, reasoning: 85, reviewerNotes: "Optimal O(N) solution using a HashMap." }), 92]
    );

    // 6. Insert Telemetry (Proctoring Engine)
    await pool.query("INSERT INTO behavioral_telemetry (session_id, focus_score, stress_level, cheating_risk, reading_suspicion) VALUES ($1, $2, $3, $4, $5)", [sessionId, 85, 'Low', 'Low', false]);
    await pool.query("INSERT INTO behavioral_telemetry (session_id, focus_score, stress_level, cheating_risk, reading_suspicion) VALUES ($1, $2, $3, $4, $5)", [sessionId, 80, 'Low', 'Low', false]);
    // Only 2 events -> low suspicion

    // --- DECISION ENGINE LOGIC ---
    console.log("Fetching Candidate Resume, Evaluations, Code Reviews, and Telemetry from DB...");

    const resume = (await pool.query("SELECT * FROM candidate_resumes WHERE candidate_id = $1", [candidateId])).rows[0] || {};
    const evaluations = (await pool.query("SELECT * FROM evaluation_reports WHERE session_id = $1", [sessionId])).rows;
    const codingReviews = (await pool.query("SELECT * FROM coding_reviews WHERE session_id = $1", [sessionId])).rows;
    const telemetry = (await pool.query("SELECT * FROM behavioral_telemetry WHERE session_id = $1", [sessionId])).rows;

    let rawSuspicionScore = 5;
    let cheatingImpact = "Candidate demonstrated authentic focus. Nominal background events.";
    if (telemetry.length > 5) {
        rawSuspicionScore = 40;
        cheatingImpact = "Moderate number of background events. Confidence slightly reduced.";
    }
    if (telemetry.length > 15) {
        rawSuspicionScore = 95;
        cheatingImpact = "High volume of proctoring events detected. Definite Cheating suspected. Decision changed to Strong No Hire.";
    }

    const contextData = {
        candidate: {
            name: "Alice Smith",
            resumeSkills: resume.skills,
            resumeExperience: resume.experience
        },
        interviewBehavioral: evaluations.map(e => ({ question: e.question, technicalScore: e.technical_score, communicationScore: e.communication_score, authenticityScore: e.authenticity_score })),
        interviewCoding: codingReviews.map(c => ({ review: c.ai_review, overallScore: c.overall_score })),
        proctoring: { totalEvents: telemetry.length, calculatedSuspicion: rawSuspicionScore }
    };

    console.log("Synthesizing Executive Hiring Decision via LLM...\n");

    const prompt = `
You are the Unified Hiring Decision Engine for a top-tier enterprise (like Google, Meta, or Amazon).
Your job is to act as the final Executive Hiring Committee.

Analyze the following aggregated candidate data from their interview rounds:
\${JSON.stringify(contextData, null, 2)}

Based on this data, you must provide a final executive hiring recommendation.

Rules:
1. Decision must be exactly one of: "Strong Hire", "Hire", "Borderline", "No Hire", "Strong No Hire".
2. If Suspicion is > 80, the decision MUST be "Strong No Hire" regardless of technical performance, and Confidence should be lowered.
3. Skills breakdown must output scores from 0-100 based on the evidence. If no evidence exists for a skill, estimate based on available data or assign 0.
4. Executive Summary must be max 10 sentences and feel like a professional MAANG hiring committee note.

Return strictly valid JSON matching this structure:
{
  "decision": string,
  "confidenceScore": number,
  "whyPassed": string,
  "whyFailed": string,
  "majorStrengths": [string],
  "majorWeaknesses": [string],
  "riskFactors": [string],
  "growthPotential": string,
  "skillsBreakdown": {
    "frontend": number,
    "backend": number,
    "systemDesign": number,
    "problemSolving": number,
    "communication": number,
    "leadership": number,
    "architecture": number,
    "coding": number,
    "overall": number
  },
  "evidenceQuality": number,
  "interviewCoverage": number,
  "dataCompleteness": number,
  "executiveSummary": string
}
`;

    const aiResponse = await groq.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        messages: [{ role: "system", content: prompt }],
        response_format: { type: "json_object" },
        temperature: 0.1,
    });

    const decisionData = JSON.parse(aiResponse.choices[0]?.message?.content || "{}");

    // Save to DB
    const saved = await pool.query(
        `INSERT INTO hiring_decisions (
            session_id, candidate_id, organization_id, decision, confidence_score, why_passed, why_failed,
            major_strengths, major_weaknesses, risk_factors, growth_potential, skills_breakdown,
            evidence_quality, interview_coverage, data_completeness, suspicion_score, cheating_impact_applied, executive_summary
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18) RETURNING *`,
        [
            sessionId, candidateId, orgId, decisionData.decision, decisionData.confidenceScore,
            decisionData.whyPassed, decisionData.whyFailed, JSON.stringify(decisionData.majorStrengths),
            JSON.stringify(decisionData.majorWeaknesses), JSON.stringify(decisionData.riskFactors),
            decisionData.growthPotential, JSON.stringify(decisionData.skillsBreakdown), decisionData.evidenceQuality,
            decisionData.interviewCoverage, decisionData.dataCompleteness, rawSuspicionScore, cheatingImpact,
            decisionData.executiveSummary
        ]
    );

    console.log("=== FINAL HIRING DECISION SAVED ===");
    console.log(JSON.stringify(saved.rows[0], null, 2));

    await pool.end();
}

testHiringDecision().catch(console.error);
