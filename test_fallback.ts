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
    // The fallback must be an explicitly flagged degraded result, not an
    // invented mid-range assessment of the candidate.
    if (result.degraded === true && result.communication_score === 0 && result.behavioral_strengths.length === 0) {
        console.log("✅ Fallback degraded honestly (flagged, no fabricated scores or evidence).");
    } else {
        console.log("❌ Fallback failed: it produced an unflagged or fabricated assessment.");
    }
}

test().catch(console.error);
