import { NextResponse } from "next/server";
import { generateResumeIntelligence } from "@/lib/resume/engine";
import { db } from "@/lib/db/adapters/postgres";
import { candidateResumes } from "@/lib/db/schema";

export const runtime = "nodejs";

export async function POST(req: Request) {
    try {
        const { text, candidateId, organizationId, sessionId } = await req.json();

        if (!text) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        // Call the standardized resume intelligence parser
        const profileData = await generateResumeIntelligence(text);

        // Persist to DB if valid IDs are provided
        if (candidateId && organizationId) {
            await db.insert(candidateResumes).values({
                candidateId,
                organizationId,
                sessionId: sessionId || null,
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

    } catch (error: any) {
        console.error("Resume Intelligence Error:", error);
        return NextResponse.json({ error: error.message || "Failed to generate profile" }, { status: 500 });
    }
}
