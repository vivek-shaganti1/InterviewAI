require('dotenv').config({ path: '.env.local' });
import fetch from 'node-fetch';

async function runProductionTests() {
    console.log("==========================================");
    console.log("🚀 INTERVIEW AI PRODUCTION E2E SUITE");
    console.log("==========================================\n");
    console.log("Target Environment: https://interviewai.qzz.io");
    console.log("Target Session ID: e2f3c5fd-98d7-45ce-9843-ef356532e778");
    
    try {
        const sessionId = "e2f3c5fd-98d7-45ce-9843-ef356532e778";

        // 1. Test Session Persistence (Load Session)
        console.log("\n1️⃣  Verifying Session Persistence (Simulating Page Refresh)...");
        const persStart = Date.now();
        const persRes = await fetch("https://interviewai.qzz.io/api/orchestration/load-session", {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId })
        });
        if (persRes.ok) {
            console.log(`✅ Session recovered successfully in ${Date.now() - persStart}ms.`);
        } else {
            console.log(`❌ Failed to recover session: ${persRes.status}`);
        }

        // 2. Generate Question (hitting PROD API)
        console.log("\n2️⃣  Requesting Dynamic AI Question (hitting production API)...");
        const qStart = Date.now();
        const qRes = await fetch("https://interviewai.qzz.io/api/orchestration/next-question", {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                session: {
                    id: sessionId,
                    state: "TECHNICAL",
                    question_count: 5,
                    history: []
                },
                blueprint: {
                    role_classification: "Frontend Developer",
                    coding_questions: []
                }
            })
        });
        const qLatency = Date.now() - qStart;
        
        if (!qRes.ok) {
            console.log(`❌ API Failed: ${qRes.status}`);
            console.log(await qRes.text());
        } else {
            const qData = await qRes.json();
            console.log(`✅ Question Generated in ${qLatency}ms`);
            
            const questionText = qData.nextQuestion ? qData.nextQuestion.question_text : qData.question_text;
            console.log(`🤖 AI: "${questionText}"`);
            
            // 3. Answer Question & Evaluate
            console.log("\n3️⃣  Submitting Candidate Answer & Running Evaluators...");
            const evalStart = Date.now();
            const evalRes = await fetch("https://interviewai.qzz.io/api/evaluation", {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sessionId: sessionId,
                    question: questionText,
                    answer: "I used React Context and Zustand to manage global state smoothly.",
                    metrics: {
                        wordsPerMinute: 120,
                        hesitationCount: 2,
                        interruptions: 0
                    }
                })
            });
            const evalLatency = Date.now() - evalStart;
            
            if (!evalRes.ok) {
                console.log(`❌ Evaluation API Failed: ${evalRes.status}`);
                console.log(await evalRes.text());
            } else {
                const evalData = await evalRes.json();
                console.log(`✅ Evaluation Completed in ${evalLatency}ms`);
                console.log(`📊 AI Full Evaluation Response:`, JSON.stringify(evalData, null, 2));
            }
        }
    } catch (e) {
        console.log(`❌ Pipeline Error:`, e);
    }
    
    console.log("\n==========================================");
    console.log("📝 PRODUCTION PIPELINE VERIFICATION COMPLETE");
    console.log("==========================================");
}

runProductionTests().catch(console.error);
