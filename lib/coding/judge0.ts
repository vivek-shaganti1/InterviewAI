/**
 * Minimal Judge0 CE client (public instance, https://ce.judge0.com). One call
 * runs one source file; the harness puts every test case in that one file, so
 * a "Run" or "Submit" costs a single request instead of one per test.
 */
import type { HarnessLanguage } from "./types";

export const JUDGE0_URL = process.env.JUDGE0_URL || "https://ce.judge0.com";

/** Newer runtimes than the original 71/63/62/54 (Node 12 lacked `??` and `?.`). */
export const JUDGE0_LANGUAGE_IDS: Record<HarnessLanguage, number> = {
  python: 92,     // Python 3.11.2
  javascript: 93, // Node.js 18.15.0
  java: 91,       // JDK 17.0.6
  cpp: 54,        // C++ (GCC 9.2.0, C++14 default)
};

export interface Judge0Result {
  stdout: string;
  stderr: string;
  compileOutput: string;
  message: string;
  statusId: number;
  status: string;
  timeSec: number | null;
  memoryKb: number | null;
}

export class Judge0Error extends Error {
  constructor(message: string, public httpStatus?: number) {
    super(message);
    this.name = "Judge0Error";
  }
}

interface RunOptions {
  language: HarnessLanguage;
  source: string;
  stdin?: string;
  cpuTimeLimitSec: number;
  wallTimeLimitSec: number;
  memoryLimitKb?: number;
  requestTimeoutMs: number;
}

export const EXECUTION_BUSY = "The code runner is busy right now. Your code is safe; please try again in a minute.";
const RETRY_DELAY_MS = 1500;

/** Temporary service trouble (not a problem with the submitted code). */
function isTemporary(e: unknown): boolean {
  return e instanceof Judge0Error && (e.httpStatus === 429 || e.httpStatus === 502 || e.httpStatus === 503);
}

/** One run, retried once when the service itself is busy or unreachable. */
export async function runOnJudge0(opts: RunOptions): Promise<Judge0Result> {
  try {
    return await runOnce(opts);
  } catch (e) {
    if (!isTemporary(e)) throw e;
    await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    try {
      return await runOnce(opts);
    } catch (again) {
      if (isTemporary(again)) throw new Judge0Error(EXECUTION_BUSY, 503);
      throw again;
    }
  }
}

async function runOnce(opts: RunOptions): Promise<Judge0Result> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.requestTimeoutMs);
  let res: Response;
  try {
    res = await fetch(`${JUDGE0_URL}/submissions?base64_encoded=false&wait=true`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source_code: opts.source,
        language_id: JUDGE0_LANGUAGE_IDS[opts.language],
        stdin: opts.stdin ?? "",
        cpu_time_limit: opts.cpuTimeLimitSec,
        wall_time_limit: opts.wallTimeLimitSec,
        memory_limit: opts.memoryLimitKb ?? 256000,
      }),
      signal: controller.signal,
    });
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError") throw new Judge0Error("Execution service timed out", 504);
    throw new Judge0Error("Execution service unreachable", 502);
  } finally {
    clearTimeout(timer);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Judge0 response JSON
  let data: any;
  try {
    data = await res.json();
  } catch {
    throw new Judge0Error(`Execution service returned an invalid response (${res.status})`, 502);
  }
  if (!res.ok) {
    const msg = data?.message || data?.error || "Execution service unavailable";
    throw new Judge0Error(typeof msg === "object" ? JSON.stringify(msg) : String(msg), res.status);
  }
  return {
    stdout: data.stdout || "",
    stderr: data.stderr || "",
    compileOutput: data.compile_output || "",
    message: data.message || "",
    statusId: Number(data.status?.id ?? 0),
    status: String(data.status?.description || "Unknown"),
    timeSec: data.time != null ? Number(data.time) : null,
    memoryKb: data.memory != null ? Number(data.memory) : null,
  };
}
