const http = require('http');

async function testAdaptiveCodingRound() {
    console.log("=== STARTING ADAPTIVE CODING ROUND ===");
    let previousScore = undefined;
    let baseDifficulty = "Medium";
    const reviews = [];
    const resumeProfile = {
        skills: ["React", "Node.js", "Python"],
        experience: [{ company: "Tech Inc", role: "Backend Engineer", duration: "2yrs" }]
    };

    // Simulated responses from candidate
    const simulatedScores = [95, 60, 90, 95, 80];

    for (let i = 0; i < 5; i++) {
        console.log(`\n--- Question ${i + 1} ---`);
        console.log(`Requesting question with previousScore: ${previousScore || "None"}`);
        
        // 1. Generate Question
        const qRes = await fetch("http://localhost:3000/api/generate/code-question", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                sessionId: "test-session-123",
                previousScore,
                baseDifficulty,
                categories: ["Algorithms", "Data Structures"],
                roleTitle: "Backend Engineer",
                resumeProfile
            })
        });
        const qData = await qRes.json();
        
        if (!qData.success) {
            console.error("Failed to generate question:", qData);
            return;
        }

        const question = qData.question;
        console.log(`Generated: [${question.difficulty}] ${question.title}`);
        
        // 2. Simulate candidate coding and AI Review
        // Instead of running full Judge0, we simulate the AI review output to speed up the test.
        const simulatedScore = simulatedScores[i];
        console.log(`Candidate scored: ${simulatedScore}`);
        
        const review = {
            question_number: i + 1,
            difficulty: question.difficulty,
            score: simulatedScore,
            correctness: simulatedScore > 80 ? "Flawless execution" : "Missed some edge cases",
            complexity: "O(N) time, O(1) space",
            feedback: "Simulated feedback based on score."
        };
        
        reviews.push(review);
        
        // 3. Update previousScore for the next adaptive iteration
        previousScore = simulatedScore;
    }

    console.log("\n=== FINAL CODING EVALUATION ===");
    const evalRes = await fetch("http://localhost:3000/api/evaluation/coding-round", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            reviews,
            candidateProfile: resumeProfile
        })
    });
    
    const evalData = await evalRes.json();
    console.log(JSON.stringify(evalData, null, 2));
}

testAdaptiveCodingRound().catch(console.error);
