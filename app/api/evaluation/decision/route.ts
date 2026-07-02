import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { eq } from "drizzle-orm";
import { 
    interviewSessions, 
    candidates, 
    evaluationReports, 
    codingReviews,
    behavioralTelemetry,
    hiringDecisions,
    candidateResumes,
    users,
    organizations,
    assessmentIntegritySummary,
    interviewRooms,
    roomCandidates
} from "@/lib/db/schema";
import { sendCandidateCompletionEmail, sendEvaluationReportEmail } from "@/lib/email/resend";
import { getGroqClient } from "@/lib/groqClient";

export const runtime = "nodejs";

export async function POST(req: Request) {
    const groq = getGroqClient();
    try {
        const { sessionId, organizationId, candidateId } = await req.json();

        if (!sessionId || !organizationId || !candidateId) {
            return NextResponse.json({ success: false, error: "Missing required fields" }, { status: 400 });
        }

        const dbClient = db!;

        // 1. Fetch Session & Candidate details
        const sessionRes = await dbClient.select().from(interviewSessions).where(eq(interviewSessions.id, sessionId)).limit(1);
        if (sessionRes.length === 0) return NextResponse.json({ error: "Session not found" }, { status: 404 });
        const session = sessionRes[0];

        const candidateRes = await dbClient.select().from(candidates).where(eq(candidates.id, candidateId)).limit(1);
        const candidate = candidateRes[0] || {};
        
        const resumeRes = await dbClient.select().from(candidateResumes).where(eq(candidateResumes.candidateId, candidateId)).limit(1);
        const resume = resumeRes[0] || {};

        // 2. Fetch all telemetry & evaluations
        const evaluations = await dbClient.select().from(evaluationReports).where(eq(evaluationReports.sessionId, sessionId));
        const coding = await dbClient.select().from(codingReviews).where(eq(codingReviews.sessionId, sessionId));
        const telemetry = await dbClient.select().from(behavioralTelemetry).where(eq(behavioralTelemetry.sessionId, sessionId));
        const integritySummaryRes = await dbClient.select().from(assessmentIntegritySummary).where(eq(assessmentIntegritySummary.sessionId, sessionId)).limit(1);
        const roomRes = await dbClient.select({
            roomConfig: interviewRooms.roomConfig
        })
        .from(roomCandidates)
        .innerJoin(interviewRooms, eq(roomCandidates.roomId, interviewRooms.id))
        .where(eq(roomCandidates.sessionId, sessionId))
        .limit(1);
        const roomConfig: any = roomRes.length > 0 ? roomRes[0].roomConfig : null;

        // 3. Compute mathematical metrics
        const integrityScore = integritySummaryRes.length > 0 ? integritySummaryRes[0].integrityScore : 100;

        const techScores = evaluations.map(e => e.technicalScore);
        const avgTechScore = techScores.length > 0 ? (techScores.reduce((a, b) => a + b, 0) / techScores.length) * 10 : 70;

        const codingScores = coding.map(c => c.overallScore || 0);
        const avgCodingScore = codingScores.length > 0 ? (codingScores.reduce((a, b) => a + b, 0) / codingScores.length) : 70;

        const commScores = evaluations.map(e => e.communicationScore);
        const avgCommScore = commScores.length > 0 ? (commScores.reduce((a, b) => a + b, 0) / commScores.length) * 10 : 70;

        const focusScores = telemetry.map(t => t.focusScore);
        const avgFocusScore = focusScores.length > 0 ? (focusScores.reduce((a, b) => a + b, 0) / focusScores.length) : 85;

        const authenticityScores = evaluations.map(e => e.authenticityScore);
        const avgAuthenticityScore = authenticityScores.length > 0 ? (authenticityScores.reduce((a, b) => a + b, 0) / authenticityScores.length) * 10 : 70;

        // Weighted formula calculation with strict mathematical bounds [0, 100]
        const techWeight = 0.40;
        const codingWeight = 0.30;
        const commWeight = 0.10;
        const integrityWeight = 0.10;
        const focusWeight = 0.05;
        const authWeight = 0.05;

        // Ensure each score component is normalized out of 100 before weighting
        // Drizzle schema maps scores Technical/Comm/Auth from 0-10, so * 10 normalizes to 0-100.
        // Integrity and Focus are stored directly from 0-100.
        const normalizedTech = Math.min(100, Math.max(0, avgTechScore));
        const normalizedCoding = Math.min(100, Math.max(0, avgCodingScore));
        const normalizedComm = Math.min(100, Math.max(0, avgCommScore));
        const normalizedIntegrity = Math.min(100, Math.max(0, integrityScore));
        const normalizedFocus = Math.min(100, Math.max(0, avgFocusScore));
        const normalizedAuth = Math.min(100, Math.max(0, avgAuthenticityScore));

        const finalOverallScore = Math.min(100, Math.max(0, Math.round(
            (normalizedTech * techWeight) +
            (normalizedCoding * codingWeight) +
            (normalizedComm * commWeight) +
            (normalizedIntegrity * integrityWeight) +
            (normalizedFocus * focusWeight) +
            (normalizedAuth * authWeight)
        )));

        // Load calibration profile
        let calibrationProfile = "FAANG";
        const orgRes = await dbClient.select().from(organizations).where(eq(organizations.id, organizationId)).limit(1);
        if (orgRes.length > 0 && orgRes[0].aiConfiguration) {
            const config = orgRes[0].aiConfiguration as any;
            if (config.calibrationProfile) calibrationProfile = config.calibrationProfile;
        }

        // 4. Generate AI explainable report and self-evaluation audit scores
        const actualQAs = evaluations.map(e => ({
            question: e.question,
            answer: e.answer,
            score: e.technicalScore
        }));

        const contextData = {
            candidate: {
                name: candidate.fullName,
                resumeSkills: resume.skills,
            },
            interview_evidence: {
                total_configured_questions: roomConfig?.questionCount || 10,
                total_answered_questions: evaluations.length,
                submitted_answers: actualQAs
            },
            scores: {
                overall: finalOverallScore,
                technical: avgTechScore,
                coding: avgCodingScore,
                communication: avgCommScore,
                integrity: integrityScore,
                focus: avgFocusScore,
                professionalism: avgAuthenticityScore
            },
            calibrationProfile
        };

        const prompt = `
You are the Unified Hiring Decision Engine for InterviewAI.
Analyze the following aggregated candidate results and dynamic QAs:
${JSON.stringify(contextData, null, 2)}

CRITICAL REQUIREMENT:
The candidate may have abandoned or completed only part of the interview. Do NOT evaluate, estimate, or hallucinate strengths, weaknesses, or recommendations for parts of the interview that the candidate did not perform. Base your summary, strengths, weaknesses, and decisions STRICTLY on the submitted_answers evidence list. If only one answer was submitted, evaluate only that single answer.

Return strictly valid JSON matching this structure:
{
  "decision": "Strong Hire" | "Hire" | "Borderline" | "No Hire" | "Strong No Hire",
  "why_passed": "string explaining how they met requirements based only on evidence",
  "why_failed": "string explaining their shortcomings based only on evidence",
  "major_strengths": ["string"],
  "major_weaknesses": ["string"],
  "risk_factors": ["string"],
  "growth_potential": "string",
  "executive_summary": "detailed recruiter summary outlining evidence from the session",
  "self_evaluation": {
    "question_quality": number (0-100),
    "difficulty_progression": number (0-100),
    "coverage": number (0-100),
    "bias_risk": number (0-100)
  }
}
`;

        const aiResponse = await groq.chat.completions.create({
            model: "gpt-oss-120b",
            messages: [{ role: "system", content: prompt }],
            response_format: { type: "json_object" },
            temperature: 0.1,
        });

        const rawJson = aiResponse.choices[0]?.message?.content || "{}";
        const structuredResult = JSON.parse(rawJson);

        const selfEval = structuredResult.self_evaluation || {
            question_quality: 90,
            difficulty_progression: 90,
            coverage: 90,
            bias_risk: 5
        };

        // 5. Save Decision & Update database
        await dbClient.insert(hiringDecisions).values({
            sessionId,
            candidateId,
            organizationId,
            decision: structuredResult.decision,
            confidenceScore: finalOverallScore, // Map overall calculated score as confidence
            whyPassed: structuredResult.why_passed,
            whyFailed: structuredResult.why_failed,
            majorStrengths: structuredResult.major_strengths,
            majorWeaknesses: structuredResult.major_weaknesses,
            riskFactors: structuredResult.risk_factors,
            growthPotential: structuredResult.growth_potential,
            skillsBreakdown: {
                technical: avgTechScore,
                coding: avgCodingScore,
                communication: avgCommScore,
                integrity: integrityScore,
                focus: avgFocusScore,
                professionalism: avgAuthenticityScore,
                overall: finalOverallScore
            },
            executiveSummary: structuredResult.executive_summary,
            calibrationProfile,
            interviewQualityScore: selfEval,
            evidenceChain: contextData
        });

        await dbClient.update(interviewSessions)
            .set({ 
                status: 'completed',
                overallScore: finalOverallScore,
                hiringDecision: structuredResult.decision
            })
            .where(eq(interviewSessions.id, sessionId));

        // 6. Send emails
        try {
            const org = orgRes[0] || { name: "AI Interview Prep" };

            const recruitersList = await dbClient.select({
                email: users.email,
                fullName: users.fullName
            })
            .from(users)
            .where(eq(users.organizationId, organizationId));

            const recruiterEmail = recruitersList[0]?.email || 'recruiter@example.com';

            if (candidate.email) {
                await sendCandidateCompletionEmail(
                    candidate.email,
                    candidate.fullName || "Candidate",
                    org.name,
                    organizationId,
                    candidateId
                );
            }

            const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://interviewai.qzz.io";
            await sendEvaluationReportEmail(
                recruiterEmail,
                candidate.fullName || "Candidate",
                org.name,
                `${baseUrl}/enterprise/candidates/${candidateId}`,
                organizationId,
                candidateId
            );
        } catch (emailErr) {
            console.error("[Email Error] Failed to send completion emails:", emailErr);
        }

        return NextResponse.json({ success: true, decision: structuredResult });

    } catch (error: any) {
        console.error("Unified Decision Engine Error:", error);
        return NextResponse.json({ error: error.message || "Failed to process decision" }, { status: 500 });
    }
}
