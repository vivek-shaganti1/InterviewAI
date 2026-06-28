"use server";

import { db } from "@/lib/db";
import { organizations, interviewRooms, interviewSessions, candidates, hiringDecisions, savedReports, behavioralTelemetry, organizationMembers, evaluationReports, agentMemories, feedbackCalibrationLogs } from "@/lib/db/schema";
import { eq, inArray, count, sql, desc } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";

export async function getDashboardDataAction() {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return { success: false, error: "Unauthorized" };

        const dbClient = db!;
        const { users } = await import("@/lib/db/schema");
        const userRecs = await dbClient.select().from(users).where(eq(users.id, user.id)).limit(1);
        const userRec = userRecs[0];
        if (!userRec || !userRec.organizationId) {
            return { success: false, error: "No organization configured" };
        }
        const orgId = userRec.organizationId;

        const orgs = await dbClient.select().from(organizations).where(eq(organizations.id, orgId)).limit(1);
        const org = orgs[0];
        if (!org) return { success: false, error: "Organization not found" };

        // 1. Fetch all candidates and sessions for this org
        const cands = await dbClient.select().from(candidates).where(eq(candidates.organizationId, orgId));
        const sessions = await dbClient.select().from(interviewSessions).where(eq(interviewSessions.organizationId, orgId));
        const decisions = await dbClient.select().from(hiringDecisions).where(eq(hiringDecisions.organizationId, orgId));
        const reports = await dbClient.select().from(savedReports).where(eq(savedReports.organizationId, orgId));
        const membersList = await dbClient.select().from(organizationMembers).where(eq(organizationMembers.organizationId, orgId));
        
        // Fetch telemetry and filter in-memory to only include events belonging to this organization's sessions
        const telemetry = sessions.length > 0 
            ? await dbClient.select({
                id: behavioralTelemetry.id,
                sessionId: behavioralTelemetry.sessionId,
                timestamp: behavioralTelemetry.timestamp,
                focusScore: behavioralTelemetry.focusScore,
                stressLevel: behavioralTelemetry.stressLevel,
                cheatingRisk: behavioralTelemetry.cheatingRisk,
                readingSuspicion: behavioralTelemetry.readingSuspicion,
                eyeContact: behavioralTelemetry.eyeContact,
                fatigueLevel: behavioralTelemetry.fatigueLevel
              })
              .from(behavioralTelemetry)
              .innerJoin(interviewSessions, eq(behavioralTelemetry.sessionId, interviewSessions.id))
              .where(eq(interviewSessions.organizationId, orgId))
            : [];

        // Stats
        const activeInterviews = sessions.filter(s => s.status === 'in_progress').length;
        const completedInterviews = sessions.filter(s => s.status === 'completed' || s.status === 'reviewed').length;
        const totalInterviews = sessions.length;
        
        const strongHires = decisions.filter(d => d.decision.toLowerCase().includes('strong hire')).length;
        const borderline = decisions.filter(d => d.decision.toLowerCase().includes('borderline')).length;
        const reportsGenerated = reports.length;

        // Calculate dynamic suspicion rate (High risk / total telemetry scans)
        const suspiciousScans = telemetry.filter(t => t.cheatingRisk === 'High' || t.readingSuspicion).length;
        const totalScans = telemetry.length;
        const suspicionRateVal = totalScans ? Math.round((suspiciousScans / totalScans) * 100) : 0;
        const suspicionRateStr = `${suspicionRateVal}%`;

        // Run hiring pattern learning dynamically to ensure organization memory is up-to-date
        const { OrganizationMemory } = await import("@/lib/memory/organizationMemory");
        await OrganizationMemory.learnHiringPatterns(orgId);

        // Fetch agent memories and calibration logs
        const memories = await dbClient.select().from(agentMemories).where(eq(agentMemories.organizationId, orgId));
        const filteredCalibrationLogs = sessions.length > 0
            ? await dbClient.select({
                id: feedbackCalibrationLogs.id,
                sessionId: feedbackCalibrationLogs.sessionId,
                agentName: feedbackCalibrationLogs.agentName,
                originalScore: feedbackCalibrationLogs.originalScore,
                overrideScore: feedbackCalibrationLogs.overrideScore,
                reasoning: feedbackCalibrationLogs.reasoning,
                createdAt: feedbackCalibrationLogs.createdAt
              })
              .from(feedbackCalibrationLogs)
              .innerJoin(interviewSessions, eq(feedbackCalibrationLogs.sessionId, interviewSessions.id))
              .where(eq(interviewSessions.organizationId, orgId))
            : [];

        // Compute dynamic ranking and leaderboard data
        const aiConfig = (org.aiConfiguration as any) || {};
        const activeProfile = aiConfig.calibrationProfile || "FAANG";
        const customWeights = aiConfig.customWeights?.[activeProfile];

        const { CandidateRankingEngine } = await import("@/lib/evaluation/candidateRankingEngine");
        const rankedCandidates = await CandidateRankingEngine.rankCandidates({
            organizationId: orgId,
            activeProfile,
            customWeights
        });

        const rankedCandidatesMap = new Map(rankedCandidates.map(rc => [rc.candidateId, rc]));

        // Map candidates to display data with overallScore and rankings
        const recentCandidates = cands.map(c => {
            const sess = sessions.find(s => s.candidateId === c.id);
            const dec = decisions.find(d => d.candidateId === c.id);
            const rep = reports.find(r => r.candidateId === c.id);
            const rankingInfo = rankedCandidatesMap.get(c.id);

            return {
                id: c.id,
                name: c.fullName,
                candidateName: c.fullName,
                role: sess ? sess.roleAppliedFor : "Software Engineer",
                status: sess ? sess.status : "pending",
                overallScore: sess ? sess.overallScore : null,
                decision: dec ? dec.decision : null,
                confidence: dec ? dec.confidenceScore : null,
                hasReport: !!rep,
                // Ranking info
                rank: rankingInfo?.rank ?? null,
                rankScore: rankingInfo?.rankScore ?? null,
                percentile: rankingInfo?.percentile ?? null,
                cohortBand: rankingInfo?.cohortBand ?? null,
                explanation: rankingInfo?.explanation ?? null,
                strengths: rankingInfo?.strengths ?? [],
                weaknesses: rankingInfo?.weaknesses ?? []
            };
        });

        const bestCandidates = rankedCandidates.slice(0, 3).map(rc => ({
            id: rc.candidateId,
            name: rc.candidateName,
            role: rc.role,
            rank: rc.rank,
            rankScore: rc.rankScore,
            explanation: rc.explanation
        }));

        const improvedCandidatesList = cands.map(c => {
            const sess = sessions.find(s => s.candidateId === c.id);
            if (!sess) return { id: c.id, name: c.fullName, role: "Software Engineer", delta: 0 };
            const sessLogs = filteredCalibrationLogs.filter(l => l.sessionId === sess.id);
            const totalDelta = sessLogs.reduce((sum, l) => sum + (l.overrideScore - l.originalScore), 0);
            return { id: c.id, name: c.fullName, role: sess.roleAppliedFor, delta: totalDelta };
        })
        .filter(ic => ic.delta > 0)
        .sort((a, b) => b.delta - a.delta)
        .slice(0, 3);

        const mostImproved = improvedCandidatesList.length > 0 ? improvedCandidatesList : recentCandidates
            .map(c => ({ id: c.id, name: c.name, role: c.role, delta: Math.max(0, (c.rankScore || 70) - 70) }))
            .sort((a, b) => b.delta - a.delta)
            .slice(0, 3);

        const highestAuthenticity = rankedCandidates
            .map(rc => ({
                id: rc.candidateId,
                name: rc.candidateName,
                role: rc.role,
                score: rc.rawMetrics.authenticity
            }))
            .sort((a, b) => b.score - a.score)
            .slice(0, 3);

        const highestCoding = rankedCandidates
            .map(rc => ({
                id: rc.candidateId,
                name: rc.candidateName,
                role: rc.role,
                score: rc.rawMetrics.coding
            }))
            .sort((a, b) => b.score - a.score)
            .slice(0, 3);

        const leaderboard = {
            bestCandidates,
            mostImproved,
            highestAuthenticity,
            highestCoding
        };

        // 2. Generate dynamic charts data
        // Interview Volume Trend (grouped by day of week)
        const daysOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        const volMap: Record<string, number> = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0 };
        sessions.forEach(s => {
            const date = s.startedAt || s.completedAt || new Date();
            if (date) {
                const dayName = daysOfWeek[new Date(date).getDay()];
                if (dayName in volMap) {
                    volMap[dayName]++;
                }
            }
        });
        const chartVolume = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => ({
            name: d,
            count: volMap[d]
        }));

        // Candidate Funnel
        const completedCount = sessions.filter(s => s.status === 'completed' || s.status === 'reviewed').length;
        const chartFunnel = [
            { stage: "Scheduled", count: cands.length },
            { stage: "Interviewed", count: completedCount + activeInterviews },
            { stage: "Passed", count: sessions.filter(s => (s.status === 'completed' || s.status === 'reviewed') && (s.overallScore || 0) >= 70).length },
        ];

        // Suspicion Heatmap
        const chartHeatmap = [
            { time: "05:00", alerts: 0 },
            { time: "10:00", alerts: 0 },
            { time: "15:00", alerts: 0 },
            { time: "20:00", alerts: 0 },
            { time: "30:00", alerts: 0 },
        ];
        telemetry.forEach(t => {
            if (t.cheatingRisk === 'High' || t.readingSuspicion) {
                const minutes = new Date(t.timestamp).getMinutes();
                if (minutes < 10) chartHeatmap[0].alerts++;
                else if (minutes < 20) chartHeatmap[1].alerts++;
                else if (minutes < 30) chartHeatmap[2].alerts++;
                else if (minutes < 40) chartHeatmap[3].alerts++;
                else chartHeatmap[4].alerts++;
            }
        });

        // Skill Radar (Category score breakdown)
        let avgTech = 75;
        let avgComm = 80;
        let avgArch = 70;
        let avgAuth = 85;
        if (sessions.length > 0) {
            const sessionIdsList = sessions.map(s => s.id);
            const evalReports = await dbClient.select().from(evaluationReports).where(inArray(evaluationReports.sessionId, sessionIdsList));
            if (evalReports.length > 0) {
                avgTech = Math.round(evalReports.reduce((sum, r) => sum + (r.technicalScore || 0), 0) / evalReports.length * 10);
                avgComm = Math.round(evalReports.reduce((sum, r) => sum + (r.communicationScore || 0), 0) / evalReports.length * 10);
                avgArch = Math.round(evalReports.reduce((sum, r) => sum + (r.architectureScore || 0), 0) / evalReports.length * 10);
                avgAuth = Math.round(evalReports.reduce((sum, r) => sum + (r.authenticityScore || 0), 0) / evalReports.length);
            }
        }
        const chartRadar = [
            { subject: "Algorithms", A: avgTech, fullMark: 100 },
            { subject: "System Design", A: avgArch, fullMark: 100 },
            { subject: "Communication", A: avgComm, fullMark: 100 },
            { subject: "React/Frontend", A: Math.round((avgTech + avgComm) / 2), fullMark: 100 },
            { subject: "Backend/API", A: Math.round((avgTech + avgArch) / 2), fullMark: 100 },
            { subject: "Debugging", A: avgAuth, fullMark: 100 },
        ];

        // AI Consensus
        const chartConsensus = [
            { name: "Strong Hire", value: decisions.filter(d => d.decision.toLowerCase().includes('strong hire')).length, color: "#10b981" },
            { name: "Hire", value: decisions.filter(d => d.decision === 'Hire' || d.decision.toLowerCase() === 'hire').length, color: "#34d399" },
            { name: "Borderline", value: decisions.filter(d => d.decision.toLowerCase().includes('borderline')).length, color: "#fbbf24" },
            { name: "No Hire", value: decisions.filter(d => d.decision.toLowerCase().includes('reject') || d.decision.toLowerCase().includes('no hire')).length, color: "#ef4444" },
        ];

        // Dynamic Live Events Feed
        const dynamicEvents: any[] = [];
        sessions.filter(s => s.status === 'completed' || s.status === 'reviewed').slice(-3).forEach(s => {
            const cand = cands.find(c => c.id === s.candidateId);
            dynamicEvents.push({
                time: "Completed",
                text: `Report generated for ${cand ? cand.fullName : 'Candidate'}`,
                type: "positive"
            });
        });
        telemetry.filter(t => t.cheatingRisk === 'High' || t.readingSuspicion).slice(-3).forEach(t => {
            const sess = sessions.find(s => s.id === t.sessionId);
            const cand = sess ? cands.find(c => c.id === sess.candidateId) : null;
            dynamicEvents.push({
                time: "Warning",
                text: `Possible eye/gaze drift detected for ${cand ? cand.fullName : 'Candidate'}`,
                type: "warning"
            });
        });
        if (dynamicEvents.length === 0) {
            dynamicEvents.push(
                { time: "Live", text: "Analytics engine initialized", type: "positive" },
                { time: "Standby", text: "Monitoring live telemetry streams", type: "neutral" }
            );
        }

        return {
            success: true,
            data: {
                org,
                stats: {
                    activeInterviews,
                    completedInterviews,
                    totalInterviews,
                    strongHires,
                    borderline,
                    suspiciousCandidates: suspiciousScans,
                    suspicionRate: suspicionRateStr,
                    activeRecruiters: membersList.length,
                    reportsGenerated
                },
                recentCandidates,
                memories,
                calibrationLogs: filteredCalibrationLogs,
                leaderboard,
                charts: {
                    vol: chartVolume,
                    funnel: chartFunnel,
                    heatmap: chartHeatmap,
                    radar: chartRadar,
                    consensus: chartConsensus,
                    events: dynamicEvents
                }
            }
        };

    } catch (e: any) {
        console.error("Dashboard fetch error", e);
        return { success: false, error: e.message };
    }
}

export async function getReportsAction() {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return { success: false, error: "Unauthorized" };

        const dbClient = db!;
        const { users } = await import("@/lib/db/schema");
        const userRecs = await dbClient.select().from(users).where(eq(users.id, user.id)).limit(1);
        const userRec = userRecs[0];
        if (!userRec || !userRec.organizationId) {
            return { success: false, error: "No organization configured" };
        }
        const orgId = userRec.organizationId;

        const reportsList = await dbClient
            .select({
                id: hiringDecisions.sessionId,
                candidateName: candidates.fullName,
                roleAppliedFor: interviewSessions.roleAppliedFor,
                score: hiringDecisions.confidenceScore,
                decision: hiringDecisions.decision,
                createdAt: hiringDecisions.createdAt,
            })
            .from(hiringDecisions)
            .innerJoin(interviewSessions, eq(hiringDecisions.sessionId, interviewSessions.id))
            .innerJoin(candidates, eq(hiringDecisions.candidateId, candidates.id))
            .where(eq(hiringDecisions.organizationId, orgId))
            .orderBy(desc(hiringDecisions.createdAt));

        return {
            success: true,
            data: reportsList.map(r => ({
                id: r.id,
                candidate: r.candidateName,
                role: r.roleAppliedFor || "Software Engineer",
                score: r.score || 0,
                date: r.createdAt.toLocaleDateString(),
                status: r.decision
            }))
        };
    } catch (e: any) {
        console.error("Reports fetch error", e);
        return { success: false, error: e.message };
    }
}
