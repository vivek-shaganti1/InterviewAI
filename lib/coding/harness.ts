/**
 * Server-side test harness: builds the driver for the candidate's language,
 * runs every test case (and, on Submit, the complexity benchmark) in one
 * Judge0 execution, and turns the output into per-test results.
 *
 * Expected outputs stay on the server; only inputs go into the sandbox.
 */
import { randomBytes } from "crypto";
import type { BankProblem, BankTest } from "./problemBank";
import type { HarnessLanguage, HarnessRunResult, TestCaseResult, TestStatus, BenchPoint, MemPoint } from "./types";
import { buildSubmission, BENCH_LANGUAGES } from "./drivers";
import { outputsMatch } from "./compare";
import { analyseComplexity, type RawBench } from "./complexity";
import { displayArgs, displayValue } from "./publicProblem";
import { runOnJudge0, type Judge0Result, Judge0Error } from "./judge0";

export const HARNESS_LANGUAGES: HarnessLanguage[] = ["python", "javascript", "java", "cpp"];

export function isHarnessLanguage(l: unknown): l is HarnessLanguage {
  return typeof l === "string" && (HARNESS_LANGUAGES as string[]).includes(l);
}

/** Injectable executor so the harness can be exercised locally without Judge0. */
export type Executor = (args: {
  language: HarnessLanguage;
  source: string;
  stdin: string;
  cpuTimeLimitSec: number;
  wallTimeLimitSec: number;
  requestTimeoutMs: number;
}) => Promise<Judge0Result>;

export const judge0Executor: Executor = (a) =>
  runOnJudge0({ ...a, memoryLimitKb: 512000 });

const MAX_CODE_BYTES = 64 * 1024;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- parsed driver JSON
type Line = Record<string, any>;

function parseLines(stdout: string, nonce: string): Line[] {
  const out: Line[] = [];
  for (const raw of stdout.split("\n")) {
    const at = raw.indexOf(nonce);
    if (at < 0) continue;
    try {
      out.push(JSON.parse(raw.slice(at + nonce.length)));
    } catch {
      /* a truncated final line; ignore */
    }
  }
  return out;
}

function trim(s: string, n = 2000) {
  return s.length > n ? s.slice(0, n) + "\n...[truncated]" : s;
}

const COMPILE_HINT = /SyntaxError|IndentationError|TabError/;

export async function runHarness(opts: {
  problem: BankProblem;
  language: HarnessLanguage;
  code: string;
  mode: "run" | "submit";
  executor?: Executor;
}): Promise<HarnessRunResult> {
  const { problem, language, code, mode } = opts;
  const executor = opts.executor ?? judge0Executor;

  const visible = problem.visibleTests;
  const hidden = mode === "submit" ? problem.hiddenTests : [];
  const all: Array<BankTest & { hidden: boolean }> = [
    ...visible.map((t) => ({ ...t, hidden: false })),
    ...hidden.map((t) => ({ ...t, hidden: true })),
  ];

  const empty = (error: string): HarnessRunResult => ({
    ok: false, error, mode, language, problemId: problem.id, compileError: "", judge0Status: "", tests: [],
    visiblePassed: 0, visibleTotal: visible.length, hiddenPassed: 0, hiddenTotal: hidden.length,
    passed: 0, total: all.length, complexity: null, stderr: "",
  });

  if (typeof code !== "string" || !code.trim()) return empty("No code submitted");
  if (Buffer.byteLength(code, "utf8") > MAX_CODE_BYTES) return empty("Code payload too large (64KB limit)");

  const nonce = "@@IH" + randomBytes(9).toString("hex") + "@@";
  const wantBench = mode === "submit" && BENCH_LANGUAGES.includes(language);
  const built = buildSubmission(language, code, problem, all, { nonce, bench: wantBench, testTimeoutSec: 2 });

  let exec: Judge0Result;
  try {
    exec = await executor({
      language,
      source: built.source,
      stdin: built.stdin,
      cpuTimeLimitSec: mode === "submit" ? 15 : 8,
      wallTimeLimitSec: mode === "submit" ? 25 : 15,
      requestTimeoutMs: mode === "submit" ? 45000 : 25000,
    });
  } catch (e) {
    return empty(e instanceof Judge0Error ? e.message : "Execution service failed");
  }

  const lines = parseLines(exec.stdout, nonce);
  const fatal = lines.find((l) => l.t === "fatal");
  const done = lines.some((l) => l.t === "done");
  const testLines = new Map<number, Line>();
  for (const l of lines) if (l.t === "test" && typeof l.i === "number") testLines.set(l.i, l);

  // Whole-program failures: compile error, or the program died before any test ran.
  let compileError = "";
  if (exec.statusId === 6 || exec.compileOutput) compileError = trim(exec.compileOutput || exec.stderr || "Compilation failed");
  else if (fatal?.kind === "compile") compileError = trim(String(fatal.error));
  else if (lines.length === 0 && COMPILE_HINT.test(exec.stderr)) compileError = trim(exec.stderr);

  const tests: TestCaseResult[] = [];
  let firstMissingMarked = false;
  all.forEach((t, i) => {
    const base: TestCaseResult = { index: i, hidden: t.hidden, status: "not_run", passed: false };
    if (!t.hidden) {
      base.input = displayArgs(problem.signature, t.args);
      base.expected = displayValue(t.expected);
    }
    const l = testLines.get(i);
    let status: TestStatus;
    if (compileError) {
      status = "compile_error";
    } else if (fatal) {
      status = "runtime_error";
      base.error = String(fatal.error || "The program failed before running tests");
    } else if (l) {
      if (l.kind === "timeout" || l.kind === "skipped") {
        status = "time_limit";
        base.error = l.err;
      } else if (l.kind === "runtime") {
        status = "runtime_error";
        base.error = l.err;
      } else if (l.big) {
        status = "wrong_answer";
        base.error = "Output too large";
        if (!t.hidden) base.actual = String(l.out).slice(0, 300) + "...";
      } else {
        const ok = outputsMatch(l.out, t.expected, problem.compare);
        status = ok ? "passed" : "wrong_answer";
        if (!t.hidden) base.actual = displayValue(l.out);
      }
      if (typeof l.ms === "number") base.timeMs = l.ms;
      if (!t.hidden && l.so) base.stdout = String(l.so);
    } else if (!firstMissingMarked && !done) {
      // The process ended while this test was running (Java/C++ hang or crash,
      // or a whole-program limit for Python/JS).
      firstMissingMarked = true;
      if (exec.statusId === 5) {
        status = "time_limit";
        base.error = "Time limit exceeded";
      } else {
        status = "runtime_error";
        base.error = trim(exec.stderr || exec.message || exec.status, 500);
      }
    } else {
      status = "not_run";
      base.error = "Not run (the program stopped earlier)";
    }
    base.status = status;
    base.passed = status === "passed";
    // Hidden tests: status only. No input, expected, actual, stdout or error text.
    if (t.hidden) {
      delete base.error;
      delete base.stdout;
    }
    tests.push(base);
  });

  const visibleResults = tests.filter((t) => !t.hidden);
  const hiddenResults = tests.filter((t) => t.hidden);
  const passed = tests.filter((t) => t.passed).length;

  // ---- complexity (submit only)
  let complexity = null as HarnessRunResult["complexity"];
  if (mode === "submit") {
    const passRate = all.length ? passed / all.length : 0;
    let raw: RawBench | null = null;
    let reason: string | undefined;
    if (!BENCH_LANGUAGES.includes(language)) {
      reason = `Empirical complexity measurement is available for Python and JavaScript only (submitted in ${language}).`;
    } else if (compileError || fatal) {
      reason = "Not measured: the code did not compile or failed to load.";
    } else if (passed === 0) {
      reason = "Not measured: no test case passed, so timing the function would not be meaningful.";
    } else {
      const pick = (who: string) => lines.filter((l) => l.t === "bench" && l.who === who);
      const pts = (who: string): BenchPoint[] => pick(who).filter((l) => typeof l.ms === "number").map((l) => ({ n: l.n, ms: l.ms }));
      const err = (who: string): string | null => {
        const e = pick(who).find((l) => l.err);
        return e ? (e.err === "timeout" ? `timed out at n=${e.n}` : `error at n=${e.n}: ${e.err}`) : null;
      };
      const mem = (who: string): MemPoint[] => lines.filter((l) => l.t === "mem" && l.who === who).map((l) => ({ n: l.n, kb: l.kb }));
      const candTime = pts("cand");
      let candError = err("cand");
      if (!done && !candError && candTime.length > 0) candError = "the sandbox time limit ended the benchmark";
      if (candTime.length === 0 && !candError) {
        reason = done ? "Not measured: the benchmark produced no timings." : `Not measured: the run ended before benchmarking (${exec.status}).`;
      } else {
        raw = { candTime, refTime: pts("ref"), candMem: mem("cand"), refMem: mem("ref"), candError, refError: err("ref") };
      }
    }
    complexity = analyseComplexity(problem, raw, {
      passRate,
      judge0MemoryKb: exec.memoryKb,
      judge0TimeSec: exec.timeSec,
      notMeasuredReason: reason,
    });
  }

  return {
    ok: true,
    mode,
    language,
    problemId: problem.id,
    compileError,
    judge0Status: exec.status,
    tests,
    visiblePassed: visibleResults.filter((t) => t.passed).length,
    visibleTotal: visibleResults.length,
    hiddenPassed: hiddenResults.filter((t) => t.passed).length,
    hiddenTotal: hiddenResults.length,
    passed,
    total: tests.length,
    complexity,
    // Only meaningful for whole-program failures; never includes driver output.
    stderr: trim(exec.stderr, 1500),
  };
}
