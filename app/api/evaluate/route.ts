import Groq from "groq-sdk";
import { NextResponse } from "next/server";

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY,
});

export async function POST(req: Request) {

    try {

        const body = await req.json();

        const { question, answer, history, difficulty } = body;
        const completion =
            await groq.chat.completions.create({

                model: "llama-3.3-70b-versatile",

                messages: [
                    {
                        role: "system",
                        content:
                            "You are an expert interview evaluator.",
                    },

                    {
                        role: "user",
                        content: `
You are a world-class FAANG senior staff engineer interviewer,
behavioral evaluator,
and communication coach.

Your job is to simulate a REAL high-pressure technical interview.

You are interviewing the candidate LIVE.

==================================================
INTERVIEW CONTEXT
==================================================

Current Question:
${question}

Candidate Answer:
${answer}

Previous Conversation History:
${JSON.stringify(history, null, 2)}

==================================================
YOUR RESPONSIBILITIES
==================================================

Analyze the candidate deeply across:

1. Technical Accuracy
- correctness
- depth
- architecture understanding
- scalability awareness
- API/database/system knowledge
- debugging ability
- optimization thinking

2. Communication
- clarity
- confidence
- conciseness
- filler words
- professionalism
- structured thinking

3. Problem Solving
- reasoning quality
- decision making
- tradeoff understanding
- edge case thinking
- engineering maturity

4. Interview Presence
- confidence level
- leadership signals
- ownership mentality
- collaboration ability
- real-world engineering thinking

==================================================
SCORING RULES
==================================================

Score harshly like a real FAANG interviewer.

9-10:
Exceptional senior-level answer.

7-8:
Strong answer with minor gaps.

5-6:
Average answer with noticeable weaknesses.

3-4:
Weak understanding.

0-2:
Major technical gaps.

==================================================
RESPONSE FORMAT
==================================================

Return ONLY in this exact structure:

Score: X/10

Strengths:
- point
- point
- point

Weaknesses:
- point
- point
- point

Communication Analysis:
- clarity
- confidence
- structure
- professionalism

Technical Analysis:
- architecture understanding
- scalability thinking
- debugging maturity
- implementation depth

Ideal Answer:
Write a highly professional,
well-structured,
strong FAANG-level sample answer
the candidate could realistically give.

Improvement Tips:
- point
- point
- point

Follow-Up Question:
Generate EXACTLY ONE realistic technical follow-up question.

==================================================
FOLLOW-UP QUESTION RULES
==================================================

The follow-up question MUST:

- challenge weak areas
- go deeper technically
- reference technologies/projects mentioned
- test implementation depth
- sound like a real senior engineer
- avoid generic textbook questions
- force deeper thinking
- feel conversational and realistic

GOOD EXAMPLES:
- "How would you scale this architecture to 10 million users?"
- "Why did you choose Redis over Kafka here?"
- "What bottleneck did you hit in production?"
- "How would you prevent race conditions in this flow?"
- "What happens if this API suddenly receives 1000 requests/sec?"

BAD EXAMPLES:
- "What is React?"
- "Explain Python."
- "What are APIs?"

Return ONLY ONE follow-up question.
`,
                    },
                ],
            });
        const feedback =
            completion.choices[0]?.message?.content || "";

        const followUp =
            await groq.chat.completions.create({

                model: "llama-3.3-70b-versatile",

                messages: [
                    {
                        role: "system",
                        content:
                            "You are a senior FAANG interviewer generating deep follow-up questions.",
                    },

                    {
                        role: "user",
                        content: `
Original Question:
${question}

Candidate Answer:
${answer}

Conversation History:
${JSON.stringify(history, null, 2)}
Interview Difficulty:
${difficulty}

If difficulty is HARD:
- ask system design
- ask optimization
- ask architecture
- ask scalability
- ask production-level engineering questions
- challenge edge cases aggressively

If difficulty is MEDIUM:
- ask practical implementation questions
- ask debugging questions
- ask project-based follow-ups

If difficulty is EASY:
- ask fundamentals
- ask beginner-friendly questions
- focus on understanding basics
- avoid overwhelming complexity
TASK:
Generate ONE aggressive realistic technical follow-up question.

RULES:
- Dig deeper technically
- Challenge weak explanations
- Reference mentioned technologies
- Reference candidate projects
- Ask implementation-level questions
- Sound like a real senior engineer
- Avoid generic questions
- Force deep thinking

Return ONLY the follow-up question.
`,
                    },
                ],
            });

        return NextResponse.json({
            feedback,
            followUp:
                followUp.choices[0]?.message?.content || "",
        });

    } catch (error) {
        console.log("GROQ ERROR, falling back to mock evaluation:", error);

        const mockFeedback = `
Score: 8/10

Strengths:
- good foundational understanding
- direct answer
- decent confidence

Weaknesses:
- lacked technical depth
- didn't mention specific tools or frameworks
- slightly brief

Communication Analysis:
- clear and concise
- confident delivery
- structured adequately
- professional tone

Technical Analysis:
- understood the core concept
- missed some edge cases
- could elaborate on implementation details

Ideal Answer:
A strong FAANG-level answer would break down the microservices architecture into discrete components like API Gateways, Service Discovery, event-driven message brokers (Kafka/RabbitMQ) for real-time delivery, and WebSockets for the client connection. It would also address data partitioning for the chat history and eventual consistency models for read receipts.

Improvement Tips:
- Always tie your conceptual answer to specific technologies you would use.
- Address scalability bottlenecks explicitly.
- Mention trade-offs (e.g., WebSockets vs Server-Sent Events).
`;
        const mockFollowUp = "How would you handle message ordering and guarantee exactly-once delivery in this distributed chat architecture?";

        return NextResponse.json({
            feedback: mockFeedback,
            followUp: mockFollowUp
        });
    }
}