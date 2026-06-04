const http = require('http');

async function testEnterpriseProctoring() {
    console.log("=== ENTERPRISE PROCTORING SYSTEM TEST ===");

    // 1. Simulating Telemetry Events (Focus Detection)
    console.log("\n--- Simulating Candidate Telemetry ---");
    const telemetryEvents = [
        { type: "camera_active", timestamp: 1000 },
        { type: "mic_active", timestamp: 1100 },
        { type: "screen_share_active", timestamp: 1200 },
        { type: "question_presented", timestamp: 5000, context: "Two Sum" },
        { type: "tab_blur", timestamp: 5500, detail: "Candidate switched to another tab" },
        { type: "tab_focus", timestamp: 15000, detail: "Candidate returned to interview tab" },
        { type: "paste", timestamp: 16000, detail: "Pasted 12 lines of code" },
        { type: "screen_share_interruption", timestamp: 20000, detail: "Screen share dropped for 2 seconds" },
        { type: "screen_share_active", timestamp: 22000 },
        { type: "code_submit", timestamp: 30000 }
    ];

    console.log(telemetryEvents);

    // 2. Running AI Suspicion Engine
    console.log("\n--- Running AI Suspicion Engine ---");
    const suspRes = await fetch("http://localhost:3000/api/evaluation/suspicion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            telemetryEvents,
            interviewDuration: 45,
            questionsAsked: 1
        })
    });
    const suspData = await suspRes.json();
    console.log(JSON.stringify(suspData, null, 2));

    // 3. Extended Coding Intelligence
    console.log("\n--- Running Extended Coding Intelligence ---");
    const source_code = `
function twoSum(nums, target) {
    const map = new Map();
    for (let i = 0; i < nums.length; i++) {
        const diff = target - nums[i];
        if (map.has(diff)) return [map.get(diff), i];
        map.set(nums[i], i);
    }
    return [];
}
    `;

    const codeRes = await fetch("http://localhost:3000/api/evaluation/code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            question: "Two Sum",
            source_code,
            language: "javascript",
            execution: {
                stdout: "[0,1]",
                stderr: "",
                compileError: "",
                exitCode: 0,
                time: "0.01s",
                memory: "10MB"
            }
        })
    });
    const codeData = await codeRes.json();
    console.log(JSON.stringify(codeData, null, 2));

    console.log("\n=== VALIDATION COMPLETE ===");
}

testEnterpriseProctoring().catch(console.error);
