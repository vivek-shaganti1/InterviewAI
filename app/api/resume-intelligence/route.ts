import { NextResponse } from "next/server";
import { generateResumeIntelligence, ResumeIntelligenceError } from "@/lib/resume/engine";
import { db } from "@/lib/db/adapters/postgres";
import { candidateResumes, candidates } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";
import { requireOrgPermission, requireSessionAccess, requireUser, authError } from "@/lib/auth/api-guard";

export const runtime = "nodejs";

export async function POST(req: Request) {
    try {
        // NOTE: any `organizationId` in the body is deliberately ignored — it was
        // previously trusted, letting anyone write resume rows into any tenant.
        const { text, candidateId, sessionId } = await req.json();

        if (!text) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        // AuthN: parsing runs an LLM, so at minimum require a signed-in user.
        const userAuth = await requireUser();
        if (userAuth.response) return userAuth.response;

        // Resolve the persistence target server-side.
        let resolvedCandidateId: string | null = null;
        let resolvedOrganizationId: string | null = null;
        let resolvedSessionId: string | null = null;

        if (sessionId) {
            const access = await requireSessionAccess(sessionId);
            if (access.response) return access.response;
            resolvedCandidateId = access.access.candidateId;
            resolvedOrganizationId = access.access.organizationId;
            resolvedSessionId = access.access.sessionId;
        } else if (candidateId) {
            const orgAuth = await requireOrgPermission("invite_candidate");
            if (orgAuth.response) return orgAuth.response;

            // The candidate must belong to the caller's organization.
            const owned = await db
                .select({ id: candidates.id })
                .from(candidates)
                .where(and(eq(candidates.id, candidateId), eq(candidates.organizationId, orgAuth.ctx.orgId)))
                .limit(1);
            if (owned.length === 0) return authError("Candidate not found", 404);

            resolvedCandidateId = candidateId;
            resolvedOrganizationId = orgAuth.ctx.orgId;
        }

        // Call the standardized resume intelligence parser
        const profileData = await generateResumeIntelligence(text);

        // Persist to DB only when a target was authorized above
        if (resolvedCandidateId && resolvedOrganizationId) {
            await db.insert(candidateResumes).values({
                candidateId: resolvedCandidateId,
                organizationId: resolvedOrganizationId,
                sessionId: resolvedSessionId,
                rawText: text,
                skills: profileData.candidate_profile.skills,
                frameworks: profileData.candidate_profile.technologies,
                languages: [],
                tools: [],
                projects: profileData.candidate_profile.projects,
                experience: profileData.candidate_profile.experience,
                education: profileData.candidate_profile.education,
                certifications: [],
                achievements: profileData.strengths,
                knowledgeGraph: []
            });
        }

        return NextResponse.json({ 
            success: true, 
            intelligence: profileData, 
            rawText: text 
        });

    } catch (error) {
        console.error("Resume Intelligence Error:", error);
        // Parsing failures are upstream faults, not caller faults, and must be
        // distinguishable: the client has to know the resume was NOT analysed
        // rather than silently continuing with an unparsed candidate.
        if (error instanceof ResumeIntelligenceError) {
            return NextResponse.json(
                { error: error.message, retryable: true },
                { status: 502 }
            );
        }
        return NextResponse.json({ error: "Failed to generate profile" }, { status: 500 });
    }
}
