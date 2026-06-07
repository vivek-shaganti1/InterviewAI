import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { eq } from "drizzle-orm";
import { 
    interviewSessions, 
    candidates, 
    profiles, 
    evaluationReports, 
    codingReviews,
    behavioralTelemetry,
    candidateInvitations,
    hiringDecisions,
    candidateResumes,
    users,
    organizations
} from "@/lib/db/schema";
import { sendEmail, emailTemplates } from "@/lib/email/resend";
import Groq from "groq-sdk";

export const runtime = "nodejs";

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY || "gsk_dummy_key_for_build",
});

export async function POST(req: Request) {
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

        // 3. Interview Evaluation Reports
        const evaluations = await dbClient.select().from(evaluationReports).where(eq(evaluationReports.sessionId, sessionId));
        
        // 4. Coding Reviews
        const coding = await dbClient.select().from(codingReviews).where(eq(codingReviews.sessionId, sessionId));

        // 5. Proctoring / Suspicion
        const telemetry = await dbClient.select().from(behavioralTelemetry).where(eq(behavioralTelemetry.sessionId, sessionId));
        
        let rawSuspicionScore = 0;
        let cheatingImpact = "No suspicious behavior detected.";
        if (telemetry.length > 5) {
            rawSuspicionScore = 40;
            cheatingImpact = "Moderate number of background events. Confidence slightly reduced.";
        }
        if (telemetry.length > 15) {
            rawSuspicionScore = 85;
            cheatingImpact = "High volume of proctoring events detected (tab switching/blurring). Decision confidence heavily penalized and marked as High Risk.";
        }

        // Prepare context for the AI
        const contextData = {
            candidate: {
                name: candidate.fullName,
                resumeSkills: resume.skills,
                resumeExperience: resume.experience
            },
            interviewBehavioral: evaluations.map(e => ({ 
                question: e.question, 
                technicalScore: e.technicalScore, 
                communicationScore: e.communicationScore, 
                authenticityScore: e.authenticityScore 
            })),
            interviewCoding: coding.map(c => ({ 
                review: c.aiReview, 
                overallScore: c.overallScore 
            })),
            proctoring: {
                totalEvents: telemetry.length,
                calculatedSuspicion: rawSuspicionScore
            }
        };

        const prompt = `
You are the Unified Hiring Decision Engine for a top-tier enterprise.
Analyze the following aggregated candidate data:
${JSON.stringify(contextData, null, 2)}

Return strictly valid JSON matching this structure:
{
  "decision": string,
  "confidence_score": number,
  "why_passed": string,
  "why_failed": string,
  "major_strengths": [string],
  "major_weaknesses": [string],
  "risk_factors": [string],
  "growth_potential": string,
  "skills_breakdown": {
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
  "executive_summary": string
}
`;

        const aiResponse = await groq.chat.completions.create({
            model: "llama-3.3-70b-versatile",
            messages: [{ role: "system", content: prompt }],
            response_format: { type: "json_object" },
            temperature: 0.1,
        });

        const rawJson = aiResponse.choices[0]?.message?.content || "{}";
        const structuredResult = JSON.parse(rawJson);

        // 6. Save Decision to DB
        const rawConf = structuredResult.confidence_score || 85;
        const confidenceScoreInt = Math.round(rawConf <= 1 ? rawConf * 100 : rawConf);

        await dbClient.insert(hiringDecisions).values({
            sessionId,
            candidateId,
            organizationId,
            decision: structuredResult.decision,
            confidenceScore: confidenceScoreInt,
            whyPassed: structuredResult.why_passed,
            whyFailed: structuredResult.why_failed,
            majorStrengths: structuredResult.major_strengths,
            majorWeaknesses: structuredResult.major_weaknesses,
            riskFactors: structuredResult.risk_factors,
            growthPotential: structuredResult.growth_potential,
            skillsBreakdown: structuredResult.skills_breakdown,
            executiveSummary: structuredResult.executive_summary,
        });

        // 7. Update Session Status to completed
        try {
            await dbClient.update(interviewSessions)
                .set({ status: 'completed' })
                .where(eq(interviewSessions.id, sessionId));
        } catch (dbErr) {
            console.error("Failed to update session status to completed:", dbErr);
        }

        // 8. Fetch Organization & Recruiters to send emails
        try {
            const orgs = await dbClient.select().from(organizations).where(eq(organizations.id, organizationId)).limit(1);
            const org = orgs[0] || { name: "AI Interview Prep" };

            const recruitersList = await dbClient.select({
                email: users.email,
                fullName: users.fullName
            })
            .from(users)
            .where(eq(users.organizationId, organizationId));

            const recruiterEmail = recruitersList[0]?.email || 'recruiter@example.com';
            const recruiterName = recruitersList[0]?.fullName || 'Recruiter';

            // Candidate Completion Email
            if (candidate.email) {
                await sendEmail({
                    to: candidate.email,
                    subject: `Interview Completed - ${org.name}`,
                    html: emailTemplates.completion(candidate.fullName || "Candidate", org.name),
                    type: "completion",
                    organizationId,
                    candidateId
                });
            }

            // Recruiter Notification Email
            await sendEmail({
                to: recruiterEmail,
                subject: `Candidate Assessment Finished: ${candidate.fullName || "Candidate"}`,
                html: emailTemplates.notification(recruiterName, candidate.fullName || "Candidate", "completed their interview"),
                type: "notification",
                organizationId,
                candidateId
            });
        } catch (emailErr) {
            console.error("Failed to send completion emails:", emailErr);
        }

        return NextResponse.json({ success: true, decision: structuredResult });

    } catch (error: any) {
        console.error("Unified Decision Engine Error:", error);
        return NextResponse.json({ error: error.message || "Failed to process decision" }, { status: 500 });
    }
}
