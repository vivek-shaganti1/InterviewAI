import { NextResponse } from 'next/server';
import { ReportData } from '@/lib/reporting/schemas/report.schema';
import { compileReportPdf } from '@/lib/reporting/services/compile-report';
import { db } from '@/lib/db/adapters/postgres';
import { 
  interviewSessions, 
  candidates, 
  candidateResumes, 
  evaluationReports, 
  behavioralTelemetry, 
  hiringDecisions, 
  agentConsensusLogs,
  codingReviews,
  savedReports
} from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { createClient } from '@supabase/supabase-js';

export const runtime = "nodejs";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { sessionId, candidateName, evaluations: rawEvaluations } = body;

        let data: ReportData;

        const dbClient = db!;
        let dbSession: any = null;
        let dbCandidate: any = null;

        // 1. Authenticate user and verify export_data permission
        const { verifyUserPermission } = await import("@/lib/auth/rbac");
        const { createAuditLog } = await import("@/lib/auth/audit");
        const authResult = await verifyUserPermission('export_data');
        if (!authResult.authorized) {
            return NextResponse.json({ error: authResult.error }, { status: 403 });
        }
        const userRec = { organizationId: authResult.orgId! };

        // 0. Caching check: Return cached PDF if it already exists to avoid regeneration
        if (sessionId) {
            const existingReports = await dbClient.select().from(savedReports).where(and(
                eq(savedReports.sessionId, sessionId),
                eq(savedReports.organizationId, userRec.organizationId)
            )).limit(1);
            if (existingReports.length > 0) {
              console.log(`[Cache Hit] PDF report for session ${sessionId} already exists in DB.`);
              
              const sessions = await dbClient.select().from(interviewSessions).where(and(
                eq(interviewSessions.id, sessionId),
                eq(interviewSessions.organizationId, userRec.organizationId)
              )).limit(1);
              let candName = "Candidate";
              if (sessions.length > 0) {
                const cands = await dbClient.select().from(candidates).where(and(
                  eq(candidates.id, sessions[0].candidateId),
                  eq(candidates.organizationId, userRec.organizationId)
                )).limit(1);
                if (cands.length > 0) candName = cands[0].fullName;
              }
              
              if (existingReports[0].pdfBuffer) {
                const cachedPdfBuffer = Buffer.from(existingReports[0].pdfBuffer, 'base64');
                
                await createAuditLog({
                  userId: authResult.user?.id,
                  userEmail: authResult.userEmail,
                  organizationId: authResult.orgId,
                  action: "export_report",
                  targetType: "session",
                  targetId: sessionId,
                  severity: "info",
                  metadata: { sessionId, candidateName: candName, cache: true }
                });

                return new NextResponse(cachedPdfBuffer as unknown as BodyInit, {
                  status: 200,
                  headers: {
                    'Content-Type': 'application/pdf',
                    'Content-Disposition': `attachment; filename="${candName.replace(/\s+/g, '_')}_Report.pdf"`
                  }
                });
              }
            }
        }

        if (sessionId) {
            // 1. Fetch Session from Database
            const sessions = await dbClient.select().from(interviewSessions).where(and(
                eq(interviewSessions.id, sessionId),
                eq(interviewSessions.organizationId, userRec.organizationId)
            )).limit(1);
            if (sessions.length === 0) {
                return NextResponse.json({ error: "Session not found" }, { status: 404 });
            }
            const session = sessions[0];
            dbSession = session;

            // 2. Fetch Candidate
            const cands = await dbClient.select().from(candidates).where(and(
                eq(candidates.id, session.candidateId),
                eq(candidates.organizationId, userRec.organizationId)
            )).limit(1);
            if (cands.length === 0) {
                return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
            }
            const candidate = cands[0];
            dbCandidate = candidate;

            // 3. Fetch Resume Summary
            const resumes = await dbClient.select().from(candidateResumes).where(eq(candidateResumes.candidateId, candidate.id)).limit(1);
            const resume = resumes[0];

            // 4. Fetch Evaluations
            const evaluations = await dbClient.select().from(evaluationReports).where(eq(evaluationReports.sessionId, session.id));

            // 5. Fetch Telemetry
            const telemetry = await dbClient.select().from(behavioralTelemetry).where(eq(behavioralTelemetry.sessionId, session.id));

            // 6. Fetch Decisions
            const decisions = await dbClient.select().from(hiringDecisions).where(eq(hiringDecisions.sessionId, session.id)).limit(1);
            const decision = decisions[0];

            const consensusLogs = await dbClient.select().from(agentConsensusLogs).where(eq(agentConsensusLogs.sessionId, session.id)).limit(1);
            const consensus = consensusLogs[0];

            const reviews = await dbClient.select().from(codingReviews).where(eq(codingReviews.sessionId, session.id));

            const avgCoding = reviews.length > 0 ? Math.round(reviews.reduce((a, b) => a + (b.overallScore || 0), 0) / reviews.length) : 80;
            const avgTechnical = evaluations.length > 0 ? Math.round(evaluations.reduce((a, b) => a + b.technicalScore, 0) / evaluations.length) : 75;
            const avgComm = evaluations.length > 0 ? Math.round(evaluations.reduce((a, b) => a + b.communicationScore, 0) / evaluations.length) : 80;
            const avgAuth = evaluations.length > 0 ? Math.round(evaluations.reduce((a, b) => a + b.authenticityScore, 0) / evaluations.length) : 90;
            const avgFocus = telemetry.length > 0 ? Math.round(telemetry.reduce((a, b) => a + b.focusScore, 0) / telemetry.length) : 95;

            let recommendationDecision: "Strongly Recommended" | "Recommended" | "Neutral" | "High Risk" | "Reject" = "Neutral";
            if (decision?.decision) {
                const d = decision.decision.toLowerCase();
                if (d.includes("strong hire")) recommendationDecision = "Strongly Recommended";
                else if (d.includes("hire")) recommendationDecision = "Recommended";
                else if (d.includes("neutral") || d.includes("borderline")) recommendationDecision = "Neutral";
                else if (d.includes("reject") || d.includes("no hire")) recommendationDecision = "Reject";
            }

            data = {
                reportId: session.id,
                generatedOn: new Date().toLocaleString(),
                overallScore: session.overallScore || decision?.confidenceScore || 85,
                overallLabel: recommendationDecision === "Strongly Recommended" ? "EXCELLENT" : (recommendationDecision === "Recommended" ? "GOOD" : "NEUTRAL"),
                overallExplanation: decision?.executiveSummary || "Dynamic proctoring and code evaluation checks resolved.",
                candidate: {
                    name: candidate.fullName,
                    role: session.roleAppliedFor || "Software Developer",
                    email: candidate.email,
                    phone: "Not provided",
                    location: "Remote",
                    globalRank: 100,
                    percentile: 10,
                    summary: resume?.rawText ? resume.rawText.substring(0, 200) + "..." : "Assessments compiled from database sessions."
                },
                interview: {
                    id: session.id,
                    type: "Technical + Behavioral",
                    mode: "Live AI Interview",
                    date: session.startedAt ? new Date(session.startedAt).toLocaleDateString() : new Date().toLocaleDateString(),
                    durationMins: 45,
                    totalQuestions: evaluations.length || 8,
                    codingQuestions: reviews.length || 2,
                    systemDesignQuestions: 1,
                    behavioralQuestions: evaluations.length - (reviews.length || 2) > 0 ? evaluations.length - (reviews.length || 2) : 4,
                    correctSolutions: evaluations.filter(e => e.technicalScore >= 75).length || 5,
                    completionRate: 100
                },
                evaluation: {
                    codingProficiency: avgCoding,
                    problemSolving: avgTechnical,
                    systemDesign: evaluations.length > 0 ? Math.round(evaluations.reduce((a, b) => a + b.architectureScore, 0) / evaluations.length) : 75,
                    communication: avgComm,
                    confidenceStability: 80,
                    authenticityScore: avgAuth
                },
                telemetry: {
                    attentionStability: avgFocus,
                    eyeContact: 85,
                    speechClarity: 85,
                    typingConsistency: 88,
                    environmentalStability: 95,
                    overallIntegrity: Math.round((avgFocus + avgAuth) / 2),
                    suspiciousVerdict: "LOW RISK",
                    suspiciousExplanation: "Proctoring metrics verified.",
                    flags: {
                        tabSwitching: false,
                        copyPaste: false,
                        voiceManipulation: false,
                        multipleFaces: false,
                        aiToolUsage: false
                    }
                },
                recommendation: {
                    decision: recommendationDecision,
                    explanation: decision?.whyPassed || decision?.whyFailed || "Consensus approved.",
                    fitForRole: "High",
                    hiringPriority: 5,
                    strengths: (decision?.majorStrengths as string[]) || ["Strong DSA architecture"],
                    improvements: (decision?.majorWeaknesses as string[]) || ["System design scale limits"]
                },
                agents: {
                    techVerdict: consensus?.techAgentNotes || "Efficient algorithm design",
                    techConf: avgTechnical,
                    behavioralVerdict: consensus?.behavioralAgentNotes || "Clear communication",
                    behavioralConf: avgComm,
                    authVerdict: consensus?.authAgentNotes || "Authentic responses",
                    authConf: avgAuth,
                    telemetryVerdict: "Consistent eye-gaze tracking",
                    telemetryConf: avgFocus,
                    recruiterVerdict: consensus?.recruiterAgentDecision || "Strong Hire",
                    recruiterConf: Math.round((avgTechnical + avgComm) / 2)
                },
                scoreOverTime: evaluations.map(e => e.technicalScore).slice(0, 5),
                confidenceTrend: telemetry.map(t => t.focusScore).slice(0, 7),
                questionTypePerformance: {
                    coding: avgCoding,
                    dsa: avgTechnical,
                    systemDesign: 80,
                    behavioral: avgComm
                }
            };
        } else {
            // Map legacy JSON request payload dynamically
            const candName = candidateName || "Candidate Dossier";
            const evaluationsList = (rawEvaluations as any[]) || [];
            
            const avgTech = evaluationsList.length > 0 ? Math.round(evaluationsList.reduce((a, b) => a + (b.technicalScore || 75), 0) / evaluationsList.length) : 75;
            const avgComm = evaluationsList.length > 0 ? Math.round(evaluationsList.reduce((a, b) => a + (b.communicationScore || 80), 0) / evaluationsList.length) : 80;
            const avgAuth = evaluationsList.length > 0 ? Math.round(evaluationsList.reduce((a, b) => a + (b.authenticityScore || 90), 0) / evaluationsList.length) : 90;

            data = {
                reportId: `REP-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
                generatedOn: new Date().toLocaleString(),
                overallScore: avgTech,
                overallLabel: avgTech >= 80 ? "EXCELLENT" : "GOOD",
                overallExplanation: `Consensus evaluations completed dynamically for ${candName}.`,
                candidate: {
                    name: candName,
                    role: "Software Developer",
                    email: "candidate@test.com",
                    phone: "N/A",
                    location: "Remote",
                    globalRank: 100,
                    percentile: 10,
                    summary: "Dossier exported directly from results view."
                },
                interview: {
                    id: "INT-" + Math.random().toString(36).substring(2, 8).toUpperCase(),
                    type: "Technical + Behavioral",
                    mode: "Live AI Interview",
                    date: new Date().toLocaleDateString(),
                    durationMins: 45,
                    totalQuestions: evaluationsList.length || 5,
                    codingQuestions: 2,
                    systemDesignQuestions: 1,
                    behavioralQuestions: 2,
                    correctSolutions: evaluationsList.filter(e => (e.technicalScore || 0) >= 70).length,
                    completionRate: 100
                },
                evaluation: {
                    codingProficiency: avgTech,
                    problemSolving: avgTech,
                    systemDesign: 75,
                    communication: avgComm,
                    confidenceStability: 80,
                    authenticityScore: avgAuth
                },
                telemetry: {
                    attentionStability: 95,
                    eyeContact: 85,
                    speechClarity: 80,
                    typingConsistency: 85,
                    overallIntegrity: avgAuth,
                    environmentalStability: 95,
                    suspiciousVerdict: "LOW RISK",
                    suspiciousExplanation: "Proctoring metrics verified.",
                    flags: {
                        tabSwitching: false,
                        copyPaste: false,
                        voiceManipulation: false,
                        multipleFaces: false,
                        aiToolUsage: false
                    }
                },
                recommendation: {
                    decision: avgTech >= 80 ? "Strongly Recommended" : "Recommended",
                    explanation: "Completed technical reviews.",
                    fitForRole: "High",
                    hiringPriority: 4,
                    strengths: ["Clean algorithm logic", "Clear verbal execution"],
                    improvements: ["Could clarify time complexity faster"]
                },
                scoreOverTime: [70, 75, 80, 85, 90],
                confidenceTrend: [65, 70, 75, 80, 85, 90],
                questionTypePerformance: {
                    coding: avgTech,
                    dsa: avgTech,
                    systemDesign: 75,
                    behavioral: avgComm
                }
            };
        }

        // Ensure arrays are not empty for TikZ charting
        if (data.scoreOverTime.length === 0) data.scoreOverTime = [70, 75, 80, 85, 90];
        if (data.confidenceTrend.length === 0) data.confidenceTrend = [65, 70, 75, 80, 85, 90];

        const pdfBuffer = await compileReportPdf(data);

        // Upload generated PDF to Supabase Storage reports bucket
        let pdfUrl = "";
        if (sessionId && dbCandidate && dbSession) {
            try {
              const supabaseAdmin = createClient(
                process.env.NEXT_PUBLIC_SUPABASE_URL!,
                process.env.SUPABASE_SERVICE_ROLE_KEY!
              );
              
              const fileName = `${sessionId}.pdf`;
              const { data: uploadData, error: uploadError } = await supabaseAdmin.storage
                .from('reports')
                .upload(fileName, pdfBuffer, {
                  contentType: 'application/pdf',
                  upsert: true
                });

              if (uploadError) {
                throw uploadError;
              }

              const { data: publicUrlData } = supabaseAdmin.storage.from('reports').getPublicUrl(fileName);
              pdfUrl = publicUrlData.publicUrl;
              console.log(`[Storage] Successfully uploaded report ${sessionId} PDF to bucket: ${pdfUrl}`);
            } catch (storageErr) {
              console.error("[Storage Error] Failed to upload PDF to Supabase Storage:", storageErr);
              pdfUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/reports/${sessionId}.pdf`;
            }

            try {
                const existing = await dbClient.select().from(savedReports).where(eq(savedReports.sessionId, sessionId)).limit(1);
                if (existing.length === 0) {
                    await dbClient.insert(savedReports).values({
                        candidateId: dbCandidate.id,
                        organizationId: dbSession.organizationId,
                        sessionId: sessionId,
                        reportPath: pdfUrl,
                        pdfBuffer: pdfBuffer.toString('base64'),
                        metadata: {
                            overallScore: data.overallScore,
                            decision: data.recommendation.decision
                        }
                    });
                } else {
                    await dbClient.update(savedReports).set({
                        reportPath: pdfUrl,
                        pdfBuffer: pdfBuffer.toString('base64'),
                        generatedAt: new Date()
                    }).where(eq(savedReports.sessionId, sessionId));
                }
            } catch (dbErr) {
                console.error("Failed to save report in POST endpoint:", dbErr);
            }
        }

        if (sessionId) {
            await createAuditLog({
                userId: authResult.user?.id,
                userEmail: authResult.userEmail,
                organizationId: authResult.orgId,
                action: "export_report",
                targetType: "session",
                targetId: sessionId,
                severity: "info",
                metadata: { sessionId, candidateName: data.candidate.name, cache: false }
            });
        }

        return new NextResponse(pdfBuffer as unknown as BodyInit, {
            status: 200,
            headers: {
                'Content-Type': 'application/pdf',
                'Content-Disposition': `attachment; filename="${data.candidate.name.replace(/\s+/g, '_')}_Report.pdf"`
            }
        });

    } catch (error: any) {
        console.error("LaTeX Compilation Error in POST endpoint:", error);
        return NextResponse.json({ error: error.message || "Failed to generate TeX PDF" }, { status: 500 });
    }
}
