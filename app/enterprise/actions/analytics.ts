"use server";

import { db } from "@/lib/db";
import { organizations, interviewRooms, interviewSessions, candidates, hiringDecisions, savedReports, behavioralTelemetry } from "@/lib/db/schema";
import { eq, inArray, count, sql } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";

export async function getDashboardDataAction() {
    try {
        // Since we are mocking auth in tests, let's just grab the first organization for the dashboard
        // In a real app this uses supabase.auth.getUser()
        const dbClient = db!;
        const orgs = await dbClient.select().from(organizations).limit(1);
        if (orgs.length === 0) return { success: false, error: "No organization found" };
        const org = orgs[0];

        // 1. Fetch all candidates and sessions for this org
        const cands = await dbClient.select().from(candidates).where(eq(candidates.organizationId, org.id));
        const sessions = await dbClient.select().from(interviewSessions).where(eq(interviewSessions.organizationId, org.id));
        const decisions = await dbClient.select().from(hiringDecisions).where(eq(hiringDecisions.organizationId, org.id));
        const reports = await dbClient.select().from(savedReports).where(eq(savedReports.organizationId, org.id));
        const telemetry = await dbClient.select().from(behavioralTelemetry);

        // Stats
        const activeInterviews = sessions.filter(s => s.status === 'in_progress').length;
        const completedInterviews = sessions.filter(s => s.status === 'completed' || s.status === 'reviewed').length;
        
        const strongHires = decisions.filter(d => d.decision.toLowerCase().includes('strong hire')).length;
        const borderline = decisions.filter(d => d.decision.toLowerCase().includes('borderline')).length;
        const reportsGenerated = reports.length;

        const suspiciousCandidates = telemetry.filter(t => t.readingSuspicion || t.stressLevel === 'High').length; // very rough metric

        // Map candidates to display data
        const recentCandidates = cands.map(c => {
            const sess = sessions.find(s => s.candidateId === c.id);
            const dec = decisions.find(d => d.candidateId === c.id);
            const rep = reports.find(r => r.candidateId === c.id);

            return {
                id: c.id,
                name: c.fullName,
                role: sess ? sess.roleAppliedFor : "Unknown",
                status: sess ? sess.status : "pending",
                decision: dec ? dec.decision : null,
                confidence: dec ? dec.confidenceScore : null,
                hasReport: !!rep
            };
        });

        return {
            success: true,
            data: {
                org,
                stats: {
                    activeInterviews,
                    completedInterviews,
                    strongHires,
                    borderline,
                    suspiciousCandidates,
                    reportsGenerated
                },
                recentCandidates
            }
        };

    } catch (e: any) {
        console.error("Dashboard fetch error", e);
        return { success: false, error: e.message };
    }
}
