import { getGroqClient } from "@/lib/groqClient";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/api-guard";


export async function POST(req: Request) {

        const groq = getGroqClient();
try {

        // AuthN: this endpoint runs an LLM completion. Unauthenticated, it is a
        // free inference proxy billed to us.
        const auth = await requireUser();
        if (auth.response) return auth.response;

        const {
            role,
            resumeText,
            jobDescription,
        } = await req.json();

        // NOTE: resume text and job descriptions are candidate PII and must never
        // be written to server logs.

        const completion =
            await groq.chat.completions.create({

                model: "gpt-oss-120b",

                messages: [
                    {
                        role: "system",
                        content:
                            "You are an expert technical interviewer.",
                    },

                    {
                        role: "user",
                        content:
                            `
You are a senior FAANG-level technical interviewer.

Your task is to generate EXTREMELY PERSONALIZED interview questions.

========================
CANDIDATE ROLE

${role}

========================
CANDIDATE RESUME

${resumeText || "No resume provided. Ask generic but highly technical questions for this role."}

========================
JOB DESCRIPTION

${jobDescription || "No specific job description provided. Base it purely on the role and resume."}

========================
CRITICAL INSTRUCTIONS

${resumeText ? "You MUST deeply analyze the candidate’s resume. DO NOT ask generic interview questions. At least 80% of your questions MUST be directly tied to a project, technology, or experience explicitly listed in the resume." : "Ask highly technical, deep-dive questions for the given role."}

If a resume was provided, you MUST specifically identify:
* project names mentioned in the resume
* technologies they actually used
* internships or prior jobs listed
* achievements and metrics
* architecture decisions implied by their projects

========================
QUESTION RULES

1. You MUST formulate AT LEAST 10 out of the 12 questions (i.e. >80%) by directly referencing a specific project, company, or technology listed in the resume.
2. When referencing the resume, start the question by mentioning the specific context. Example: "I see on your resume that you built [Project Name] using [Tech]. Can you explain..." or "In your role at [Company], you mentioned [Achievement]. How did you..."
3. DO NOT ask generic textbook questions (e.g., "What is polymorphism?" or "Explain the React lifecycle"). Instead, ask applied questions based on their experience (e.g., "Given your work on the frontend of [Project], how did you manage state to ensure high performance?").
4. Questions MUST sound like a REAL, conversational interviewer.
5. Ask deep follow-up engineering and architecture questions.
6. Ask "why did you choose this" questions for the technologies they list.
7. Ask about debugging, trade-offs, and scalability for their specific projects.

========================
OUTPUT FORMAT

STRICTLY return ONLY questions.
DO NOT add explanations, headings, numbering, summaries, or conversational filler like "Here are the questions".
Each question must be on a new line.
Generate exactly 12 highly personalized interview questions.
`,
                    },
                ],
            });

        return NextResponse.json({
            questions:
                completion.choices[0]?.message?.content,
        });

    } catch (error) {
        console.error("Failed to generate real AI questions:", error);
        return NextResponse.json(
            { error: "Failed to generate questions" },
            { status: 500 }
        );
    }
}