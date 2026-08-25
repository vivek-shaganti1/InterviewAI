import { NextResponse } from "next/server";
import { generateJobIntelligence } from "@/lib/job-intelligence/engine";
import { requireUser } from "@/lib/auth/api-guard";

export const runtime = "nodejs";

const TEST_JD = `
We are looking for a Senior React Developer to join our fast-paced Startup.
Must have 5+ years of experience with React, Next.js, and TypeScript.
Familiarity with Node.js and AWS is a huge plus.
Responsibilities:
- Build fast, scalable frontends.
- Mentor junior engineers.
- Architect complex state management solutions.
`;

export async function GET(req: Request) {
    // Debug/self-test route: runs real LLM/provider chains. Never exposed in
    // production, and authenticated everywhere else.
    if (process.env.NODE_ENV === "production") {
        return new NextResponse(null, { status: 404 });
    }
    const debugAuth = await requireUser();
    if (debugAuth.response) return debugAuth.response;

    try {
        console.log("Running Job Intelligence Self-Test...");
        // Mock a simple candidate profile
        const mockCandidate = {
            candidate_profile: {
                name: "Test User", email: "", phone: "", skills: ["React", "JavaScript"], technologies: [], education: [], experience: [], projects: []
            },
            strengths: [], weaknesses: [], probable_role_fit: "Frontend", skill_weights: { "React": 80 }, project_depth: { architecture_complexity: "Low", originality: "Low", technical_depth: "Low", production_readiness: false }, authenticity_score: { score: 100, flags: [] }
        };

        const result = await generateJobIntelligence(TEST_JD, mockCandidate as any);
        
        return NextResponse.json({
            success: true,
            result
        });
    } catch (error: any) {
        return NextResponse.json({
            success: false,
            error: error.message
        }, { status: 500 });
    }
}
