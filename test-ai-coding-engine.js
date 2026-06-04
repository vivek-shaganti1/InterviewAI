const http = require('http');

async function testCodingPipeline() {
    const question = "Write a function to return the indices of the two numbers in an array that add up to a target sum. You may assume each input has exactly one solution.";
    const language = "javascript";
    const source_code = `
function twoSum(nums, target) {
    const map = new Map();
    for (let i = 0; i < nums.length; i++) {
        const diff = target - nums[i];
        if (map.has(diff)) {
            return [map.get(diff), i];
        }
        map.set(nums[i], i);
    }
    return [];
}
console.log(twoSum([2, 7, 11, 15], 9));
`;
    const expected_output = "[ 0, 1 ]";

    console.log("=== STEP 1: EXECUTING CODE VIA JUDGE0 ===");
    const execRes = await fetch("http://localhost:3000/api/execute-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, code: source_code })
    });
    const execData = await execRes.json();
    console.log(execData);

    if (!execData.success) {
        console.error("Execution failed:", execData);
        return;
    }

    console.log("\n=== STEP 2: RUNNING AI CODE REVIEW ===");
    const evalRes = await fetch("http://localhost:3000/api/evaluation/code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            question,
            source_code,
            language,
            execution: execData.execution,
            expected_output
        })
    });
    const evalData = await evalRes.json();
    console.log(JSON.stringify(evalData, null, 2));
}

testCodingPipeline().catch(console.error);
