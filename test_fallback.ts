import { runBehavioralAgent } from "./lib/agents/evaluators";
import { ModelAbstractionLayer } from "./lib/orchestration/modelAbstraction";

async function test() {
    console.log("Forcing model to throw an error...");
    
    // Mock the model abstraction layer to throw
    ModelAbstractionLayer.executeCompletion = async () => {
        throw new Error("Simulated LLM Timeout Error");
    };

    console.log("Running Behavioral Agent...");
    const result = await runBehavioralAgent(
        "Tell me about a time you had a conflict.",
        "I punched my coworker.",
        null
    );

    console.log("Result received despite error:", result);
    if (result.communication_score === 5 && result.behavioral_weaknesses.includes("AI analysis unavailable")) {
        console.log("✅ Fallback successful and deterministic!");
    } else {
        console.log("❌ Fallback failed.");
    }
}

test().catch(console.error);
