import test from "node:test";
import assert from "node:assert/strict";
import { EXECUTION_BUSY, Judge0Error, runOnJudge0 } from "./judge0";

const opts = { language: "python" as const, source: "print(1)", cpuTimeLimitSec: 1, wallTimeLimitSec: 1, requestTimeoutMs: 1000 };
const ok = () => new Response(JSON.stringify({ stdout: "1\n", status: { id: 3, description: "Accepted" } }), { status: 201 });
const busy = () => new Response(JSON.stringify({ error: "rate limited" }), { status: 429 });

async function withFetch(replies: Array<() => Response>, fn: () => Promise<void>): Promise<number> {
  const real = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => replies[Math.min(calls++, replies.length - 1)]()) as typeof fetch;
  try { await fn(); } finally { globalThis.fetch = real; }
  return calls;
}

test("a busy service is retried once", async () => {
  const calls = await withFetch([busy, ok], async () => assert.equal((await runOnJudge0(opts)).stdout, "1\n"));
  assert.equal(calls, 2);
});

test("a service that stays busy gives a clear error, not a result", async () => {
  const calls = await withFetch([busy], async () => {
    await assert.rejects(runOnJudge0(opts), (e: unknown) => e instanceof Judge0Error && e.message === EXECUTION_BUSY);
  });
  assert.equal(calls, 2);
});
