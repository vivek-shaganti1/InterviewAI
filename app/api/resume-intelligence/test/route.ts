import { NextResponse } from "next/server";
import { generateResumeIntelligence } from "@/lib/resume/engine";
import { requireUser } from "@/lib/auth/api-guard";

export const runtime = "nodejs";

const TEST_RESUMES = {
    perfect: `John Doe
johndoe@email.com | 555-123-4567 | github.com/johndoe
Summary
Senior Software Engineer with 8 years of experience building scalable web applications.
Experience
TechCorp - Senior Engineer (2020 - Present)
- Architected a microservices backend using Node.js and gRPC, increasing throughput by 300%.
- Led a team of 5 engineers to deliver the new React frontend.
Skills
React, Node.js, TypeScript, PostgreSQL, AWS, Docker.
Education
B.S. Computer Science - State University (2014-2018)`,
    buzzwords: `Buzzword Steve
steve@synergy.com
I am a visionary blockchain AI quantum computing paradigm-shifter. I leveraged web3 synergy to disrupt the cloud ecosystem using big data machine learning algorithms. I am an expert in everything. 
Experience: CEO of Stealth Startup (2023-Present) - revolutionized the industry.
Skills: AI, Blockchain, Machine Learning, Quantum Computing, Synergy, Leadership, Disrupting.`,
    malformed: `This is not a resume. It's just some random text about cooking a pizza. First you take the dough, then you add tomato sauce, cheese, and pepperoni. Bake at 400 degrees for 15 minutes.`
};

export async function GET(req: Request) {
    // Debug/self-test route: runs real LLM/provider chains. Never exposed in
    // production, and authenticated everywhere else.
    if (process.env.NODE_ENV === "production") {
        return new NextResponse(null, { status: 404 });
    }
    const debugAuth = await requireUser();
    if (debugAuth.response) return debugAuth.response;

    const url = new URL(req.url);
    const type = url.searchParams.get("type") || "perfect";
    
    const textToTest = TEST_RESUMES[type as keyof typeof TEST_RESUMES];
    
    if (!textToTest) {
        return NextResponse.json({ error: "Invalid test type" }, { status: 400 });
    }

    try {
        console.log(`Running Self-Test on type: ${type}`);
        const result = await generateResumeIntelligence(textToTest);
        
        return NextResponse.json({
            success: true,
            test_type: type,
            result
        });
    } catch (error: any) {
        return NextResponse.json({
            success: false,
            test_type: type,
            error: error.message
        }, { status: 500 });
    }
}
