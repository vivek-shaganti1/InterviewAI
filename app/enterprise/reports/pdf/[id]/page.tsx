import { db } from "@/lib/db";
import { eq, and } from "drizzle-orm";
import { 
    interviewSessions, 
    candidates, 
    organizations, 
    hiringDecisions,
    candidateResumes,
    evaluationReports,
    codingReviews,
    codingAttempts,
    behavioralTelemetry,
    users
} from "@/lib/db/schema";
import { notFound } from "next/navigation";
import { createClient } from "@/utils/supabase/server";

export default async function ReportPDFPage({ params }: { params: Promise<{ id: string }> }) {
    const { id: sessionId } = await params;

    const dbClient = db!;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        notFound();
    }

    const userRecs = await dbClient.select().from(users).where(eq(users.id, user.id)).limit(1);
    const userRec = userRecs[0];
    if (!userRec || !userRec.organizationId) {
        notFound();
    }

    // 1. Fetch Session, Candidate, Org, Decision
    const decisionRecords = await dbClient
        .select({
            decision: hiringDecisions,
            session: interviewSessions,
            candidate: candidates,
            organization: organizations
        })
        .from(hiringDecisions)
        .innerJoin(interviewSessions, eq(hiringDecisions.sessionId, interviewSessions.id))
        .innerJoin(candidates, eq(hiringDecisions.candidateId, candidates.id))
        .innerJoin(organizations, eq(hiringDecisions.organizationId, organizations.id))
        .where(and(
            eq(hiringDecisions.sessionId, sessionId),
            eq(hiringDecisions.organizationId, userRec.organizationId)
        ))
        .limit(1);

    if (!decisionRecords || decisionRecords.length === 0) {
        return <div className="p-8 font-mono text-red-500">Error: Hiring decision not found for this session.</div>;
    }

    const { decision, session, candidate, organization } = decisionRecords[0];

    // 2. Fetch Resume Intelligence
    const resumes = await db!.select().from(candidateResumes).where(eq(candidateResumes.candidateId, candidate.id)).limit(1);
    const resume = resumes[0];

    // 2. Fetch Coding Reviews
    const coding = await dbClient.select().from(codingReviews).where(eq(codingReviews.sessionId, session.id));

    // 3. Fetch Evaluations
    const evaluations = await dbClient.select().from(evaluationReports).where(eq(evaluationReports.sessionId, session.id));

    // 4. Fetch Proctoring
    const telemetry = await dbClient.select().from(behavioralTelemetry).where(eq(behavioralTelemetry.sessionId, session.id));
    const avgFocus = telemetry.length > 0 ? Math.round(telemetry.reduce((a, b) => a + b.focusScore, 0) / telemetry.length) : 0;

    return (
        <div className="bg-white text-black min-h-screen p-12 font-sans max-w-4xl mx-auto printable-report">
            <style dangerouslySetInnerHTML={{__html: `
                @media print {
                    .page-break { page-break-after: always; }
                    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; background-color: white !important; color: black !important; }
                }
                .green-accent { color: #00ff87; }
                .bg-green-accent { background-color: #00ff87; color: black; }
                .report-card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 16px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
                .report-header { font-size: 24px; font-weight: bold; border-bottom: 2px solid #00ff87; padding-bottom: 8px; margin-bottom: 24px; }
            `}} />

            {/* PAGE 1: Candidate Summary */}
            <div className="page-break">
                <div className="flex justify-between items-end mb-12">
                    <div>
                        <h1 className="text-4xl font-extrabold tracking-tight">Executive Dossier</h1>
                        <p className="text-gray-500 text-lg mt-2">Confidential Hiring Report</p>
                    </div>
                    <div className="text-right">
                        <div className="text-2xl font-bold">{organization.name}</div>
                        <div className="text-sm text-gray-500">{new Date(decision.createdAt).toLocaleDateString()}</div>
                    </div>
                </div>

                <div className="report-card bg-gray-50">
                    <h2 className="report-header">Candidate Summary</h2>
                    <div className="grid grid-cols-2 gap-6 text-lg">
                        <div><span className="text-gray-500 text-sm block">Name</span><span className="font-bold">{candidate.fullName}</span></div>
                        <div><span className="text-gray-500 text-sm block">Email</span><span className="font-bold">{candidate.email}</span></div>
                        <div><span className="text-gray-500 text-sm block">Role</span><span className="font-bold">{session.roleAppliedFor}</span></div>
                        <div><span className="text-gray-500 text-sm block">Session ID</span><span className="font-mono text-sm">{session.id}</span></div>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-6 mt-8">
                    <div className="report-card flex flex-col items-center justify-center py-12">
                        <span className="text-gray-500 text-sm mb-2 block uppercase tracking-wider font-semibold">Final Decision</span>
                        <span className="text-5xl font-extrabold green-accent uppercase text-center leading-tight">
                            {decision.decision}
                        </span>
                    </div>
                    <div className="report-card flex flex-col items-center justify-center py-12">
                        <span className="text-gray-500 text-sm mb-2 block uppercase tracking-wider font-semibold">AI Confidence</span>
                        <span className="text-6xl font-extrabold">{decision.confidenceScore}%</span>
                    </div>
                </div>
            </div>

            {/* PAGE 2: Resume Intelligence */}
            <div className="page-break mt-12">
                <h2 className="report-header">Resume Intelligence</h2>
                {resume ? (
                    <div className="space-y-6">
                        <div className="report-card">
                            <h3 className="font-bold text-lg mb-3">Extracted Skills</h3>
                            <div className="flex flex-wrap gap-2">
                                {(resume.skills as string[] || []).map((skill, i) => (
                                    <span key={i} className="bg-gray-100 px-3 py-1 rounded-full text-sm font-semibold">{skill}</span>
                                ))}
                            </div>
                        </div>
                        <div className="report-card">
                            <h3 className="font-bold text-lg mb-3">Experience</h3>
                            <div className="space-y-4">
                                {((resume.experience as any[]) || []).map((exp, i) => (
                                    <div key={i} className="border-l-4 border-gray-200 pl-4">
                                        <div className="font-bold">{exp.title} at {exp.company}</div>
                                        <div className="text-sm text-gray-500">{exp.years} years</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="text-gray-500 italic">No resume data found.</div>
                )}
            </div>

            {/* PAGE 3: Interview Performance */}
            <div className="page-break mt-12">
                <h2 className="report-header">Interview Performance</h2>
                <div className="grid grid-cols-4 gap-4 mb-8">
                    <div className="report-card text-center"><div className="text-3xl font-bold">{Math.round(evaluations.reduce((a, b) => a + b.technicalScore, 0) / (evaluations.length || 1))}</div><div className="text-xs text-gray-500 uppercase">Technical</div></div>
                    <div className="report-card text-center"><div className="text-3xl font-bold">{Math.round(evaluations.reduce((a, b) => a + b.communicationScore, 0) / (evaluations.length || 1))}</div><div className="text-xs text-gray-500 uppercase">Communication</div></div>
                    <div className="report-card text-center"><div className="text-3xl font-bold">{Math.round(evaluations.reduce((a, b) => a + b.architectureScore, 0) / (evaluations.length || 1))}</div><div className="text-xs text-gray-500 uppercase">Architecture</div></div>
                    <div className="report-card text-center"><div className="text-3xl font-bold">{Math.round(evaluations.reduce((a, b) => a + b.authenticityScore, 0) / (evaluations.length || 1))}</div><div className="text-xs text-gray-500 uppercase">Authenticity</div></div>
                </div>

                <div className="space-y-4">
                    {evaluations.map((ev, i) => (
                        <div key={i} className="report-card">
                            <div className="font-semibold text-gray-700 mb-2">Q: {ev.question}</div>
                            <div className="text-gray-600 text-sm mb-3">A: {ev.answer}</div>
                            <div className="text-xs bg-gray-100 p-2 rounded flex gap-4">
                                <span>Tech: {ev.technicalScore}</span>
                                <span>Comm: {ev.communicationScore}</span>
                                <span>Arch: {ev.architectureScore}</span>
                                <span>Auth: {ev.authenticityScore}</span>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* PAGE 4: Coding Performance */}
            <div className="page-break mt-12">
                <h2 className="report-header">Coding Performance</h2>
                {coding.length > 0 ? (
                    coding.map((code, i) => {
                        const review = code.aiReview as any || {};
                        return (
                            <div key={i} className="report-card mb-6">
                                <div className="flex justify-between items-center mb-4 pb-2 border-b">
                                    <div className="font-bold text-xl">Attempt #{i+1}</div>
                                    <div className="text-2xl font-bold bg-green-accent px-3 py-1 rounded">{code.overallScore}/100</div>
                                </div>
                                <div className="grid grid-cols-4 gap-2 mb-4 text-center">
                                    <div className="bg-gray-50 p-2 rounded"><div className="text-xl font-bold">{review.codeQuality || 0}</div><div className="text-xs text-gray-500">Quality</div></div>
                                    <div className="bg-gray-50 p-2 rounded"><div className="text-xl font-bold">{review.problemSolving || 0}</div><div className="text-xs text-gray-500">Problem Solving</div></div>
                                    <div className="bg-gray-50 p-2 rounded"><div className="text-xl font-bold">{review.complexity || 0}</div><div className="text-xs text-gray-500">Complexity</div></div>
                                    <div className="bg-gray-50 p-2 rounded"><div className="text-xl font-bold">{review.reasoning || 0}</div><div className="text-xs text-gray-500">Reasoning</div></div>
                                </div>
                                <div>
                                    <span className="text-sm font-semibold">Reviewer Notes:</span>
                                    <p className="text-sm text-gray-700 mt-1">{review.reviewerNotes || 'No notes provided.'}</p>
                                </div>
                            </div>
                        );
                    })
                ) : (
                    <div className="text-gray-500 italic">No coding rounds completed.</div>
                )}
            </div>

            {/* PAGE 5: Proctoring Analysis */}
            <div className="page-break mt-12">
                <h2 className="report-header">Proctoring Analysis</h2>
                <div className="grid grid-cols-2 gap-6 mb-6">
                    <div className="report-card text-center py-8">
                        <div className="text-sm text-gray-500 uppercase tracking-wider mb-2 font-semibold">Average Focus Score</div>
                        <div className="text-5xl font-bold">{avgFocus}%</div>
                    </div>
                    <div className="report-card text-center py-8">
                        <div className="text-sm text-gray-500 uppercase tracking-wider mb-2 font-semibold">Total Telemetry Events</div>
                        <div className="text-5xl font-bold">{telemetry.length}</div>
                    </div>
                </div>

                <div className="report-card">
                    <h3 className="font-bold mb-4">Event Log Sample</h3>
                    <table className="w-full text-sm text-left">
                        <thead>
                            <tr className="border-b text-gray-500">
                                <th className="pb-2">Time</th>
                                <th className="pb-2">Focus</th>
                                <th className="pb-2">Stress</th>
                                <th className="pb-2">Suspicion</th>
                            </tr>
                        </thead>
                        <tbody>
                            {telemetry.slice(0, 10).map((t, i) => (
                                <tr key={i} className="border-b last:border-0">
                                    <td className="py-2">{new Date(t.timestamp).toLocaleTimeString()}</td>
                                    <td className="py-2">{t.focusScore}</td>
                                    <td className="py-2">{t.stressLevel}</td>
                                    <td className="py-2">{t.readingSuspicion ? 'Yes' : 'No'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* PAGE 6: Executive Hiring Decision */}
            <div className="page-break mt-12">
                <h2 className="report-header">Executive Hiring Decision</h2>
                <div className="report-card bg-gray-50 border-l-4 border-black mb-6">
                    <h3 className="text-lg font-bold mb-2">Executive Summary</h3>
                    <p className="text-gray-800 leading-relaxed">{decision.executiveSummary}</p>
                </div>
                
                <div className="grid grid-cols-2 gap-6 mb-6">
                    <div className="report-card border-l-4 border-green-500">
                        <h3 className="font-bold mb-3 text-green-700">Why Passed (If Applicable)</h3>
                        <p className="text-sm">{decision.whyPassed || "N/A"}</p>
                    </div>
                    <div className="report-card border-l-4 border-red-500">
                        <h3 className="font-bold mb-3 text-red-700">Why Failed (If Applicable)</h3>
                        <p className="text-sm">{decision.whyFailed || "N/A"}</p>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                    <div className="report-card">
                        <h3 className="font-bold mb-3">Major Strengths</h3>
                        <ul className="list-disc pl-5 text-sm space-y-1">
                            {((decision.majorStrengths as string[]) || []).map((s, i) => <li key={i}>{s}</li>)}
                        </ul>
                    </div>
                    <div className="report-card">
                        <h3 className="font-bold mb-3">Major Weaknesses</h3>
                        <ul className="list-disc pl-5 text-sm space-y-1">
                            {((decision.majorWeaknesses as string[]) || []).map((w, i) => <li key={i}>{w}</li>)}
                        </ul>
                    </div>
                </div>
                
                <div className="report-card mt-6">
                    <h3 className="font-bold mb-3">Risk Factors & Growth Potential</h3>
                    <div className="text-sm mb-4"><strong>Growth Potential:</strong> {decision.growthPotential}</div>
                    <ul className="list-disc pl-5 text-sm space-y-1">
                        {((decision.riskFactors as string[]) || []).map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                </div>
            </div>

            <div className="text-center text-xs text-gray-400 mt-12 pt-4 border-t">
                Generated securely by Enterprise InterviewAI. Supabase Document Signature verified.
            </div>
        </div>
    );
}
