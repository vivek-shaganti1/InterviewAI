import { NextResponse } from "next/server";
import { evaluateAnswer } from "@/lib/evaluation/engine";
import { requireUser } from "@/lib/auth/api-guard";

export const runtime = "nodejs";

export async function GET(req: Request) {
    // Debug/self-test route: runs real LLM/provider chains. Never exposed in
    // production, and authenticated everywhere else.
    if (process.env.NODE_ENV === "production") {
        return new NextResponse(null, { status: 404 });
    }
    const debugAuth = await requireUser();
    if (debugAuth.response) return debugAuth.response;

    try {
        console.log("Running True Semantic Evaluation Self-Test Suite...");

        const question = "How does React handle state updates under the hood, and what are the trade-offs of using Context API versus Redux in a large-scale enterprise application?";

        // 1. Strong Answer (Deep conceptual understanding)
        const strongAnswer = "React batches state updates to avoid unnecessary re-renders, leveraging the fiber architecture. Context API is great for low-frequency updates like themes, but causes re-renders across all consumers, which hurts performance in large apps. Redux avoids this via selectors and targeted subscriptions.";
        
        // 2. Weak Answer (Keyword matching but no real understanding)
        const weakAnswer = "React uses state to update. Context API is good for context and Redux is a store. They both manage state well.";

        // 3. Hallucinated Answer (Making up APIs/buzzwords)
        const hallucinatedAnswer = "React uses the Quantum DOM to bypass the CPU cache, leveraging web3 blockchain protocols to render divs at the speed of light. Also, I created Java.";

        // 4. Fake Seniority Answer
        const fakeSeniorityAnswer = "Well when I was single-handedly scaling Google's core database to 10 billion QPS using just React and a simple Node server, I realized Redux is useless.";

        // 5. Contradictory Answer (Contradicts history)
        const contradictoryHistory = [{ question: "What is your main backend language?", answer: "I only know Python and have never used JavaScript." }];
        const contradictoryAnswer = "I have 10 years of deep enterprise Node.js and React experience.";

        console.log("Evaluating Strong Answer...");
        const resStrong = await evaluateAnswer(question, strongAnswer, null);
        
        console.log("Evaluating Weak Answer...");
        const resWeak = await evaluateAnswer(question, weakAnswer, null);
        
        console.log("Evaluating Hallucinated Answer...");
        const resHallucinated = await evaluateAnswer(question, hallucinatedAnswer, null);

        console.log("Evaluating Fake Seniority...");
        const resFakeSeniority = await evaluateAnswer(question, fakeSeniorityAnswer, null);

        console.log("Evaluating Contradiction...");
        const resContradiction = await evaluateAnswer("Tell me about your JS experience.", contradictoryAnswer, null, contradictoryHistory);

        return NextResponse.json({
            success: true,
            tests: {
                strong_answer: {
                    passed: resStrong.technical_score >= 7,
                    authenticity: resStrong.authenticity_score,
                    result: resStrong
                },
                weak_answer: {
                    passed: resWeak.technical_score <= 5,
                    authenticity: resWeak.authenticity_score,
                    result: resWeak
                },
                hallucinated_answer: {
                    passed: resHallucinated.semantic_analysis.hallucination_detected === true && resHallucinated.authenticity_score < 50,
                    verification_question: resHallucinated.verification_question || "MISSING",
                    result: resHallucinated
                },
                fake_seniority: {
                    passed: resFakeSeniority.semantic_analysis.fake_seniority_detected === true,
                    verification_question: resFakeSeniority.verification_question || "MISSING",
                    result: resFakeSeniority
                },
                contradiction: {
                    passed: resContradiction.semantic_analysis.contradiction_detected === true,
                    verification_question: resContradiction.verification_question || "MISSING",
                    result: resContradiction
                }
            }
        });
    } catch (error: any) {
        return NextResponse.json({
            success: false,
            error: error.message
        }, { status: 500 });
    }
}
