import { NextResponse } from "next/server";
import Groq from "groq-sdk";
import { z } from "zod";
import { db } from "@/lib/db/adapters/postgres";
import { candidateResumes } from "@/lib/db/schema";

export const runtime = "nodejs";

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY,
});

const ProfileSchema = z.object({
    skills: z.array(z.string()).default([]),
    frameworks: z.array(z.string()).default([]),
    languages: z.array(z.string()).default([]),
    tools: z.array(z.string()).default([]),
    projects: z.array(z.object({
        name: z.string().default(""),
        description: z.string().default(""),
        technologies: z.array(z.string()).default([])
    })).default([]),
    experience: z.array(z.object({
        company: z.string().default(""),
        role: z.string().default(""),
        duration: z.string().default(""),
        achievements: z.array(z.string()).default([])
    })).default([]),
    education: z.array(z.object({
        institution: z.string().default(""),
        degree: z.string().default(""),
        year: z.union([z.string(), z.number()]).transform(val => String(val)).default("")
    })).default([]),
    certifications: z.array(z.string()).default([]),
    achievements: z.array(z.string()).default([]),
    knowledgeGraph: z.array(z.object({
        source: z.string(),
        target: z.string(),
        relationship: z.string()
    })).default([])
});

export async function POST(req: Request) {
    try {
        const { text, candidateId, organizationId, sessionId } = await req.json();

        if (!text) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        const prompt = `
You are an expert HR AI and Data Engineer.
Extract a highly detailed structured profile from the provided candidate resume text.
Your output MUST be a strict JSON object matching the provided schema.

You must extract:
- skills, frameworks, languages, tools
- projects (name, description, technologies)
- experience (company, role, duration, achievements)
- education (institution, degree, year)
- certifications, achievements

Crucially, generate a "knowledgeGraph" which maps relationships between the candidate's skills and experiences.
Example: { source: "React", target: "Next.js", relationship: "used with" }, { source: "Amazon", target: "Micro Frontends", relationship: "architected" }

Resume Text:
${text.substring(0, 8000)}
`;

        const response = await groq.chat.completions.create({
            messages: [{ role: "system", content: prompt }],
            model: "llama-3.3-70b-versatile",
            response_format: { type: "json_object" },
            temperature: 0,
        });

        const profileData = ProfileSchema.parse(JSON.parse(response.choices[0]?.message?.content || "{}"));

        // Persist to DB if valid IDs are provided
        if (candidateId && organizationId) {
            await db.insert(candidateResumes).values({
                candidateId,
                organizationId,
                sessionId: sessionId || null,
                rawText: text,
                skills: profileData.skills,
                frameworks: profileData.frameworks,
                languages: profileData.languages,
                tools: profileData.tools,
                projects: profileData.projects,
                experience: profileData.experience,
                education: profileData.education,
                certifications: profileData.certifications,
                achievements: profileData.achievements,
                knowledgeGraph: profileData.knowledgeGraph
            });
        }

        return NextResponse.json({ success: true, profile: profileData });

    } catch (error: any) {
        console.error("Resume Intelligence Error:", error);
        return NextResponse.json({ error: error.message || "Failed to generate profile" }, { status: 500 });
    }
}
