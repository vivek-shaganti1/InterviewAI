const http = require('http');

async function testGenerate() {
    const res = await fetch("http://localhost:3000/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            role: "Senior Frontend Engineer",
            resumeText: "Built a micro-frontend architecture at Amazon using React, Webpack Module Federation, and GraphQL. Reduced load times by 40%.",
            jobDescription: "Looking for an expert React developer who understands micro-frontends and performance optimization."
        })
    });
    const data = await res.json();
    console.log("=== STEP 3: PRE-INTERVIEW GENERATION ===");
    console.log(data);
}

async function testNextQuestion() {
    const res = await fetch("http://localhost:3000/api/orchestration/next-question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            session: {
                state: "INTRODUCTION",
                question_count: 0,
                candidate_performance_score: 100,
                history: [],
                candidate_memory: null
            },
            blueprint: null,
            roomConfig: { interviewerPersona: 'cto' }
        })
    });
    const data = await res.json();
    console.log("\n=== STEP 4: DYNAMIC QUESTION GENERATION ===");
    console.log(data);
}

async function testEvaluate() {
    const res = await fetch("http://localhost:3000/api/evaluation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            question: "How did you manage state across different micro-frontends at Amazon?",
            answer: "We used a shared Zustand store that was exposed via Webpack Module Federation. This allowed us to keep the state synchronized without relying on heavy context providers.",
            blueprint: null,
            history: [],
            telemetry: { focus_score: 95, stress_level: "Low", suspicion_score: 10 }
        })
    });
    const data = await res.json();
    console.log("\n=== STEP 5: AI EVALUATION ENGINE ===");
    console.log(JSON.stringify(data, null, 2));
}

async function run() {
    try {
        await testGenerate();
        await testNextQuestion();
        await testEvaluate();
    } catch(e) {
        console.error(e);
    }
}
run();
