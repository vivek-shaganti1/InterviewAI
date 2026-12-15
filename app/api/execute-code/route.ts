import { NextResponse } from "next/server";
import { requireSessionAccess } from "@/lib/auth/api-guard";
import { loadSessionContext } from "@/lib/orchestration/sessionStore";
import { isTimeUp } from "@/lib/orchestration/sessionState";
import { getBankProblem } from "@/lib/coding/problemBank";
import { runHarness, isHarnessLanguage } from "@/lib/coding/harness";
import { runOnJudge0, Judge0Error } from "@/lib/coding/judge0";

export const runtime = "nodejs";
export const maxDuration = 60;

// Hard cap on submitted source size (64KB) — keeps a hostile payload from being
// relayed to the execution service.
const MAX_CODE_BYTES = 64 * 1024;
const MAX_OUTPUT = 10000;
const truncate = (str: string | null) => (str && str.length > MAX_OUTPUT ? str.substring(0, MAX_OUTPUT) + "\n...[Output Truncated]" : str) || "";

/**
 * "Run" in the coding editor.
 *
 * With a `problemId` (every bank problem), the candidate's function is run
 * against the problem's VISIBLE tests only, in one Judge0 submission, and the
 * response carries per-test pass/fail with expected and actual output. Hidden
 * tests never run here; they run only on Submit (/api/evaluation/code), whose
 * response reports only how many passed.
 *
 * Without a problemId (legacy free-form questions) the program is executed once
 * and its stdout/stderr returned, as before.
 */
export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { sessionId, language, code, problemId } = body ?? {};

        // Only the candidate of an interview that is running now may run code.
        const auth = await requireSessionAccess(sessionId);
        if (auth.response) return auth.response;
        const context = await loadSessionContext(auth.access.sessionId);
        if (auth.access.via !== "candidate" || !context || context.status !== "in_progress" || context.roomStatus === "paused"
            || isTimeUp(context.startedAt, context.roomConfig?.interviewDuration)) {
            return NextResponse.json({ success: false, error: "Code can only be run during an active interview." }, { status: 403 });
        }

        if (!language || !code) {
            return NextResponse.json({ success: false, error: "Missing language or code" }, { status: 400 });
        }
        if (typeof code !== "string" || new TextEncoder().encode(code).length > MAX_CODE_BYTES) {
            return NextResponse.json({ success: false, error: "Code payload too large (64KB limit)" }, { status: 400 });
        }
        const normalizedLanguage = String(language).toLowerCase();
        if (!isHarnessLanguage(normalizedLanguage)) {
            return NextResponse.json({ success: false, error: `Unsupported language: ${language}` }, { status: 400 });
        }

        const problem = getBankProblem(typeof problemId === "string" ? problemId : null);
        if (problem) {
            const result = await runHarness({ problem, language: normalizedLanguage, code, mode: "run" });
            if (!result.ok) {
                return NextResponse.json({ success: false, error: result.error || "Execution failed" }, { status: 502 });
            }
            const firstError = result.tests.find((t) => t.error)?.error || "";
            return NextResponse.json({
                success: true,
                mode: "tests",
                tests: result.tests, // visible tests only in run mode
                passed: result.visiblePassed,
                total: result.visibleTotal,
                compileError: result.compileError,
                // Back-compat shape for callers that read `execution`.
                execution: {
                    stdout: result.tests.map((t) => t.stdout || "").filter(Boolean).join("\n"),
                    stderr: result.compileError ? "" : (result.passed === result.total ? "" : truncate(firstError)),
                    compileError: result.compileError,
                    exitCode: result.compileError || result.passed !== result.total ? 1 : 0,
                },
            });
        }

        // Legacy: plain program execution with no tests.
        try {
            const data = await runOnJudge0({
                language: normalizedLanguage,
                source: code,
                cpuTimeLimitSec: 5,
                wallTimeLimitSec: 10,
                memoryLimitKb: 128000,
                requestTimeoutMs: 20000,
            });
            return NextResponse.json({
                success: true,
                mode: "program",
                execution: {
                    stdout: truncate(data.stdout),
                    stderr: truncate(data.stderr || (data.statusId === 5 ? "Time limit exceeded" : "")),
                    compileError: truncate(data.compileOutput),
                    exitCode: data.statusId === 3 ? 0 : 1,
                },
            });
        } catch (e) {
            const status = e instanceof Judge0Error && e.httpStatus ? e.httpStatus : 502;
            return NextResponse.json({ success: false, error: e instanceof Error ? e.message : "Execution service unavailable" }, { status });
        }
    } catch (error: unknown) {
        console.error("Code execution error:", error);
        return NextResponse.json({ success: false, error: "Code execution failed" }, { status: 500 });
    }
}
