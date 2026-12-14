/**
 * Coding-round harness check.
 *
 *   npx tsx scripts/coding-harness-check.ts validate          # every bank problem: reference solutions vs all tests (local python3/node)
 *   npx tsx scripts/coding-harness-check.ts drivers           # Java/C++/Python/JS driver smoke test (local toolchains)
 *   npx tsx scripts/coding-harness-check.ts demo              # correct / wrong / O(n^2) solutions, local executor
 *   npx tsx scripts/coding-harness-check.ts demo --judge0     # same, against Judge0 CE (12 submissions)
 *
 * Makes no database writes and no LLM calls.
 */
import { execFileSync, spawnSync } from "child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { PROBLEM_BANK, getBankProblem } from "../lib/coding/problemBank";
import { runHarness, judge0Executor, type Executor } from "../lib/coding/harness";
import type { HarnessLanguage, HarnessRunResult } from "../lib/coding/types";

const localExecutor: Executor = async ({ language, source, stdin, wallTimeLimitSec }) => {
  const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), "ih-"));
  const run = (cmd: string, args: string[]) => {
    const t0 = Date.now();
    const r = spawnSync(cmd, args, { input: stdin, cwd: dir, timeout: wallTimeLimitSec * 1000, maxBuffer: 64 * 1024 * 1024, encoding: "utf8" });
    const timedOut = (r.error as NodeJS.ErrnoException | undefined)?.code === "ETIMEDOUT" || r.signal === "SIGTERM";
    return {
      stdout: r.stdout || "", stderr: r.stderr || "", compileOutput: "", message: "",
      statusId: timedOut ? 5 : r.status === 0 ? 3 : 11, status: timedOut ? "Time Limit Exceeded" : r.status === 0 ? "Accepted" : "Runtime Error (NZEC)",
      timeSec: (Date.now() - t0) / 1000, memoryKb: null,
    };
  };
  if (language === "python") { writeFileSync(join(dir, "main.py"), source); return run("python3", ["main.py"]); }
  if (language === "javascript") { writeFileSync(join(dir, "main.js"), source); return run("node", ["main.js"]); }
  const compile = (cmd: string, args: string[]) => {
    try { execFileSync(cmd, args, { cwd: dir, stdio: "pipe" }); return null; }
    catch (e) { const err = e as { stderr?: unknown; message?: string }; return String(err.stderr || err.message); }
  };
  if (language === "java") {
    writeFileSync(join(dir, "Main.java"), source);
    const err = compile("javac", ["Main.java"]);
    if (err) return { stdout: "", stderr: "", compileOutput: err, message: "", statusId: 6, status: "Compilation Error", timeSec: null, memoryKb: null };
    return run("java", ["-cp", ".", "Main"]);
  }
  writeFileSync(join(dir, "main.cpp"), source);
  // macOS clang has no <bits/stdc++.h>; Judge0's GCC does. Provide a local shim.
  mkdirSync(join(dir, "bits"), { recursive: true });
  writeFileSync(join(dir, "bits", "stdc++.h"), ["iostream", "sstream", "iomanip", "vector", "string", "map", "unordered_map", "unordered_set", "set", "algorithm", "chrono", "cmath", "cstdio", "exception", "stdexcept", "numeric", "queue", "stack"].map((h) => `#include <${h}>`).join("\n"));
  const err = compile(process.env.CXX || "g++", [...(process.env.CXX_FLAGS ? process.env.CXX_FLAGS.split(" ") : []), "-std=c++14", "-I.", "-O2", "-o", "main", "main.cpp"]);
  if (err) return { stdout: "", stderr: "", compileOutput: err, message: "", statusId: 6, status: "Compilation Error", timeSec: null, memoryKb: null };
  return run("./main", []);
};

function line(r: HarnessRunResult) {
  const c = r.complexity;
  const fails = r.tests.filter((t) => !t.passed).map((t) => `${t.hidden ? "H" : "V"}${t.index}:${t.status}${t.error ? `(${t.error.slice(0, 60)})` : ""}`);
  return [
    `  ok=${r.ok}${r.error ? ` error=${r.error}` : ""} status=${r.judge0Status} visible ${r.visiblePassed}/${r.visibleTotal} hidden ${r.hiddenPassed}/${r.hiddenTotal}` +
      (r.compileError ? `\n  compileError: ${r.compileError.split("\n")[0]}` : "") +
      (fails.length ? `\n  failing: ${fails.join(" ")}` : ""),
    c
      ? `  complexity: time=${c.timeVerdict} (score ${c.timeScore}) est=${c.candidate.estimatedTime ?? "-"} slope=${c.candidate.timeSlope ?? "-"} | space=${c.spaceVerdict} (score ${c.spaceScore}) est=${c.candidate.estimatedSpace ?? "-"} | judge0 mem=${c.judge0MemoryKb ?? "-"}KB time=${c.judge0TimeSec ?? "-"}s\n` +
        `  cand time: ${c.candidate.time.map((p) => `${p.n}:${p.ms}ms`).join(" ")}${c.candidate.error ? ` [${c.candidate.error}]` : ""}\n` +
        `  ref  time: ${c.reference.time.map((p) => `${p.n}:${p.ms}ms`).join(" ")}\n` +
        (c.candidate.memory.length ? `  cand mem: ${c.candidate.memory.map((p) => `${p.n}:${p.kb}KB`).join(" ")}\n  ref  mem: ${c.reference.memory.map((p) => `${p.n}:${p.kb}KB`).join(" ")}\n` : "") +
        `  summary: ${c.summary}`
      : "",
  ].filter(Boolean).join("\n");
}

async function validate() {
  let bad = 0;
  for (const p of PROBLEM_BANK) {
    for (const lang of ["python", "javascript"] as HarnessLanguage[]) {
      const r = await runHarness({ problem: p, language: lang, code: lang === "python" ? p.reference.python : p.reference.javascript, mode: "submit", executor: localExecutor });
      const good = r.ok && r.passed === r.total;
      if (!good) bad++;
      console.log(`${good ? "PASS" : "FAIL"} ${p.id} [${lang}] ${r.passed}/${r.total} time=${r.complexity?.timeVerdict} est=${r.complexity?.candidate.estimatedTime} space=${r.complexity?.spaceVerdict}`);
      if (!good) console.log(line(r));
    }
  }
  console.log(bad ? `\n${bad} failures` : "\nall reference solutions pass every test");
  if (bad) process.exitCode = 1;
}

const SAMPLES: Record<string, Partial<Record<HarnessLanguage, Record<string, string>>>> = {
  "two-sum": {
    python: {
      correct: `class Solution:\n    def twoSum(self, nums, target):\n        seen = {}\n        for i, x in enumerate(nums):\n            if target - x in seen:\n                return [seen[target - x], i]\n            seen[x] = i\n        return []\n`,
      wrong: `class Solution:\n    def twoSum(self, nums, target):\n        return [0, 1]\n`,
      slow: `class Solution:\n    def twoSum(self, nums, target):\n        for i in range(len(nums)):\n            for j in range(i + 1, len(nums)):\n                if nums[i] + nums[j] == target:\n                    return [i, j]\n        return []\n`,
    },
    javascript: {
      correct: `function twoSum(nums, target) {\n  const m = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    if (m.has(target - nums[i])) return [m.get(target - nums[i]), i];\n    m.set(nums[i], i);\n  }\n  return [];\n}\n`,
      wrong: `function twoSum(nums, target) {\n  return [0, 1];\n}\n`,
      slow: `function twoSum(nums, target) {\n  for (let i = 0; i < nums.length; i++)\n    for (let j = i + 1; j < nums.length; j++)\n      if (nums[i] + nums[j] === target) return [i, j];\n  return [];\n}\n`,
    },
    java: {
      correct: `import java.util.*;\nclass Solution {\n  public int[] twoSum(int[] nums, int target) {\n    Map<Integer,Integer> m = new HashMap<>();\n    for (int i = 0; i < nums.length; i++) {\n      Integer j = m.get(target - nums[i]);\n      if (j != null) return new int[]{j, i};\n      m.put(nums[i], i);\n    }\n    return new int[0];\n  }\n}\n`,
      wrong: `class Solution {\n  public int[] twoSum(int[] nums, int target) {\n    System.out.println("debug " + nums.length);\n    return new int[]{0, 1};\n  }\n}\n`,
      crash: `class Solution {\n  public int[] twoSum(int[] nums, int target) {\n    int[] a = new int[1];\n    return new int[]{a[5], 0};\n  }\n}\n`,
      compile: `class Solution {\n  public int[] twoSum(int[] nums, int target) {\n    return 5\n  }\n}\n`,
    },
    cpp: {
      correct: `#include <bits/stdc++.h>\nusing namespace std;\nclass Solution {\npublic:\n  vector<int> twoSum(vector<int>& nums, int target) {\n    unordered_map<int,int> m;\n    for (int i = 0; i < (int)nums.size(); i++) {\n      auto it = m.find(target - nums[i]);\n      if (it != m.end()) return {it->second, i};\n      m[nums[i]] = i;\n    }\n    return {};\n  }\n};\n`,
      wrong: `#include <bits/stdc++.h>\nusing namespace std;\nclass Solution {\npublic:\n  vector<int> twoSum(vector<int>& nums, int target) { cout << "dbg"; return {0, 1}; }\n};\n`,
      throws: `#include <bits/stdc++.h>\nusing namespace std;\nclass Solution {\npublic:\n  vector<int> twoSum(vector<int>& nums, int target) { return {nums.at(100), 0}; }\n};\n`,
    },
  },
  "maximum-subarray": {
    python: {
      correct: `class Solution:\n    def maxSubArray(self, nums):\n        best = cur = nums[0]\n        for x in nums[1:]:\n            cur = max(x, cur + x)\n            best = max(best, cur)\n        return best\n`,
      wrong: `class Solution:\n    def maxSubArray(self, nums):\n        return sum(x for x in nums if x > 0)\n`,
      slow: `class Solution:\n    def maxSubArray(self, nums):\n        best = nums[0]\n        for i in range(len(nums)):\n            s = 0\n            for j in range(i, len(nums)):\n                s += nums[j]\n                if s > best:\n                    best = s\n        return best\n`,
    },
    javascript: {
      correct: `function maxSubArray(nums) {\n  let best = nums[0], cur = nums[0];\n  for (let i = 1; i < nums.length; i++) { cur = Math.max(nums[i], cur + nums[i]); best = Math.max(best, cur); }\n  return best;\n}\n`,
      wrong: `function maxSubArray(nums) {\n  return nums.filter(x => x > 0).reduce((a, b) => a + b, 0);\n}\n`,
      slow: `function maxSubArray(nums) {\n  let best = nums[0];\n  for (let i = 0; i < nums.length; i++) { let s = 0; for (let j = i; j < nums.length; j++) { s += nums[j]; if (s > best) best = s; } }\n  return best;\n}\n`,
    },
  },
  "search-rotated-sorted-array": {
    python: {
      correct: getBankProblem("search-rotated-sorted-array")!.reference.python,
      wrong: `class Solution:\n    def search(self, nums, target):\n        return -1\n`,
      slow: `class Solution:\n    def search(self, nums, target):\n        for i, x in enumerate(nums):\n            if x == target:\n                return i\n        return -1\n`,
    },
    javascript: {
      correct: getBankProblem("search-rotated-sorted-array")!.reference.javascript,
      wrong: `function search(nums, target) { return -1; }\n`,
      slow: `function search(nums, target) { return nums.indexOf(target); }\n`,
    },
  },
};

async function drivers() {
  const p = getBankProblem("two-sum")!;
  for (const lang of ["java", "cpp"] as HarnessLanguage[]) {
    for (const [kind, code] of Object.entries(SAMPLES["two-sum"][lang]!)) {
      const r = await runHarness({ problem: p, language: lang, code, mode: "submit", executor: localExecutor });
      console.log(`two-sum [${lang}] ${kind}\n${line(r)}`);
      const v = r.tests.find((t) => !t.hidden);
      if (v) console.log(`  first visible: ${JSON.stringify(v)}`);
    }
  }
  // Python / JS edge cases: syntax error, top-level crash, missing function, infinite loop.
  const edge: Array<[HarnessLanguage, string, string]> = [
    ["python", "syntax", "class Solution:\n    def twoSum(self, nums, target)\n        return []\n"],
    ["python", "missing fn", "def something_else():\n    pass\n"],
    ["python", "infinite loop", "class Solution:\n    def twoSum(self, nums, target):\n        while True:\n            pass\n"],
    ["javascript", "syntax", "function twoSum(nums, target) { return [0, 1] \n"],
    ["javascript", "const arrow", "const twoSum = (nums, target) => { const m = new Map(); for (let i = 0; i < nums.length; i++) { if (m.has(target - nums[i])) return [m.get(target - nums[i]), i]; m.set(nums[i], i); } return []; };\n"],
    ["javascript", "class Solution", "class Solution { twoSum(nums, target) { console.log('hi', nums.length); for (let i = 0; i < nums.length; i++) for (let j = i + 1; j < nums.length; j++) if (nums[i] + nums[j] === target) return [i, j]; return []; } }\n"],
    ["javascript", "infinite loop", "function twoSum(nums, target) { while (true) {} }\n"],
  ];
  for (const [lang, kind, code] of edge) {
    const r = await runHarness({ problem: p, language: lang, code, mode: kind === "infinite loop" ? "run" : "submit", executor: localExecutor });
    console.log(`two-sum [${lang}] ${kind}\n${line(r)}`);
  }
}

async function demo(useJudge0: boolean) {
  const exec = useJudge0 ? judge0Executor : localExecutor;
  const ids = process.env.DEMO_IDS ? process.env.DEMO_IDS.split(",") : ["two-sum", "maximum-subarray", "search-rotated-sorted-array"];
  for (const id of ids) {
    const p = getBankProblem(id)!;
    for (const lang of ["python", "javascript"] as HarnessLanguage[]) {
      for (const kind of ["correct", "wrong", "slow"]) {
        const code = SAMPLES[id][lang]![kind];
        if (useJudge0 && id === "search-rotated-sorted-array" && kind === "wrong") continue; // save quota
        const t0 = Date.now();
        const r = await runHarness({ problem: p, language: lang, code, mode: "submit", executor: exec });
        console.log(`\n=== ${id} [${lang}] ${kind} (${((Date.now() - t0) / 1000).toFixed(1)}s round trip)\n${line(r)}`);
      }
    }
  }
}

const [cmd, flag] = process.argv.slice(2);
(async () => {
  if (cmd === "validate") await validate();
  else if (cmd === "drivers") await drivers();
  else if (cmd === "demo") await demo(flag === "--judge0");
  else console.log("usage: validate | drivers | demo [--judge0]");
})();
