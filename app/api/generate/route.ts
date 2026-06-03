import Groq from "groq-sdk";
import { NextResponse } from "next/server";

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY,
});

export async function POST(req: Request) {

    try {

        const {
            role,
            resumeText,
            jobDescription,
        } = await req.json();

        console.log("ROLE:", role);

        console.log(
            "RESUME:",
            resumeText?.slice(0, 500)
        );

        console.log(
            "JD:",
            jobDescription?.slice(0, 500)
        );

        const completion =
            await groq.chat.completions.create({

                model: "llama-3.3-70b-versatile",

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

        console.log("GROQ ERROR, falling back to mock questions:", error);

        return NextResponse.json({
            questions: [
                "I see you've used React and Next.js extensively. Can you explain how Server Components in Next.js 14 change the way we manage state?",
                "You listed PostgreSQL on your resume. How do you handle complex schema migrations in a zero-downtime deployment?",
                "Can you walk me through the hardest debugging challenge you faced while building your E-Commerce Platform?",
                "Since you use TypeScript, how do you handle strict type safety when parsing external API responses?",
                "Let's do a coding question: Write a function to reverse a binary tree.",
                "How would you design a scalable notification system for a million users?",
                "What is your approach to handling memory leaks in a large Node.js application?",
                "Tell me about a time you disagreed with a senior engineer on an architecture decision. How did you resolve it?",
                "You mentioned reducing load times by 40%. What specific optimizations did you implement?",
                "How do you ensure your frontend components remain accessible (a11y) while building custom UI?",
                "Given your experience with Docker, how do you optimize image build times for a CI/CD pipeline?",
                "Can you explain the difference between optimistic and pessimistic locking in a database?"
            ].join('\n')
        });
    }
}