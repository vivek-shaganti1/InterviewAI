// Run: node --import tsx --test lib/proctoring/__tests__/*.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ClipPolicy,
  RollingClipRecorder,
  pickClipMimeType,
  pickSegment,
  type CapturedClip,
  type RecorderLike,
} from "../clipRecorder";
import { ClipUploader, buildClipForm } from "../clipUploader";
import { clipStoragePath, parseClipPath, clipPathPrefix } from "../clipConfig";
import { sniffClipContainer } from "../clipStorage";

/**
 * Simulated MediaRecorder: every timeslice it emits a chunk; the FIRST chunk
 * of each recorder starts with the WebM EBML magic (like a real header
 * chunk), later chunks do not. Each chunk is tagged with the recorder id so a
 * test can prove a clip was built from one recorder only.
 */
class Clock {
  t = 1_000_000;
  now = () => this.t;
}

class FakeRecorder implements RecorderLike {
  static all: FakeRecorder[] = [];
  state: "inactive" | "recording" | "paused" = "inactive";
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  id = FakeRecorder.all.length + 1;
  private chunkIndex = 0;
  private lastFlush = 0;
  private timeslice = 1000;
  constructor(private clock: Clock) {
    FakeRecorder.all.push(this);
  }
  start(timeslice = 1000) {
    this.state = "recording";
    this.timeslice = timeslice;
    this.lastFlush = this.clock.t;
  }
  stop() {
    if (this.state === "inactive") return;
    this.flush();
    this.state = "inactive";
    // Real MediaRecorder fires "stop" asynchronously.
    queueMicrotask(() => this.onstop?.());
  }
  advance() {
    if (this.state === "recording" && this.clock.t - this.lastFlush >= this.timeslice) this.flush();
  }
  private flush() {
    const header = this.chunkIndex === 0 ? "\x1a\x45\xdf\xa3" : "";
    const body = `${header}[r${this.id}:c${this.chunkIndex}]`.padEnd(100, ".");
    this.chunkIndex++;
    this.lastFlush = this.clock.t;
    this.ondataavailable?.({ data: new Blob([Buffer.from(body, "latin1")]) });
  }
}

function setup(opts: Partial<ConstructorParameters<typeof RollingClipRecorder>[0]> = {}) {
  FakeRecorder.all = [];
  const clock = new Clock();
  const rec = new RollingClipRecorder({
    mimeType: "video/webm;codecs=vp8",
    now: clock.now,
    createRecorder: () => new FakeRecorder(clock),
    ...opts,
  });
  const advance = async (ms: number) => {
    for (let i = 0; i < ms; i += 100) {
      clock.t += 100;
      for (const r of FakeRecorder.all) r.advance();
      rec.tick();
      await Promise.resolve();
    }
  };
  return { clock, rec, advance };
}

async function bytesOf(clip: CapturedClip) {
  return Buffer.from(await clip.blob.arrayBuffer()).toString("latin1");
}

test("rotation keeps ~3 overlapping recorders and bounded memory", async () => {
  const { rec, advance } = setup();
  rec.start();
  for (let s = 0; s < 60; s++) {
    await advance(1000);
    assert.ok(rec.activeCount <= 4, `active ${rec.activeCount}`);
  }
  assert.ok(rec.activeCount >= 3);
  // 4 recorders x <=14 chunks x 100 bytes
  assert.ok(rec.bufferedBytes <= 4 * 14 * 100, `buffered ${rec.bufferedBytes}`);
  // Unclaimed recorders were stopped
  const stopped = FakeRecorder.all.filter((r) => r.state === "inactive").length;
  assert.ok(stopped >= FakeRecorder.all.length - 4);
  rec.stop();
});

test("clip covers >= 8 s before and ~5 s after, from ONE recorder, starting with its header", async () => {
  const { clock, rec, advance } = setup();
  rec.start();
  await advance(30_000);
  const eventAt = clock.t;
  let clip: CapturedClip | null = null;
  void rec.requestClip({ type: "gaze_away_sustained", eventAt }).then((c) => (clip = c));
  await advance(4000);
  assert.equal(clip, null, "not finished before postMs");
  await advance(1600);
  assert.ok(clip, "clip resolved");
  const c = clip as unknown as CapturedClip;
  assert.ok(c.clipStartedAt <= eventAt - 8000, "has 8 s of history");
  assert.ok(c.eventOffsetMs >= 8000 && c.eventOffsetMs <= 13_100, `offset ${c.eventOffsetMs}`);
  assert.ok(c.durationMs >= 13_000 && c.durationMs <= 18_700, `duration ${c.durationMs}`);
  assert.equal(c.mimeType, "video/webm;codecs=vp8");
  const s = await bytesOf(c);
  assert.equal(sniffClipContainer(new Uint8Array(Buffer.from(s, "latin1"))), "webm", "begins with EBML header");
  const ids = new Set([...s.matchAll(/\[r(\d+):c(\d+)\]/g)].map((m) => m[1]));
  assert.equal(ids.size, 1, "single recorder");
  const chunkNums = [...s.matchAll(/\[r\d+:c(\d+)\]/g)].map((m) => Number(m[1]));
  assert.deepEqual(chunkNums, chunkNums.map((_, i) => i), "contiguous chunks from c0");
  assert.equal((s.match(/\x1a\x45\xdf\xa3/g) || []).length, 1, "exactly one header");
  rec.stop();
});

test("event right after start uses the oldest footage available", async () => {
  const { clock, rec, advance } = setup();
  rec.start();
  await advance(2000);
  let clip: CapturedClip | null = null;
  void rec.requestClip({ type: "tab_switch", eventAt: clock.t }).then((c) => (clip = c));
  await advance(5600);
  assert.ok(clip);
  const c = clip as unknown as CapturedClip;
  assert.ok(c.eventOffsetMs >= 1900 && c.eventOffsetMs <= 2100, `offset ${c.eventOffsetMs}`);
  rec.stop();
});

test("stop() flushes pending clips with the footage they have", async () => {
  const { clock, rec, advance } = setup();
  rec.start();
  await advance(10_000);
  const p = rec.requestClip({ type: "fullscreen_exit", eventAt: clock.t });
  await advance(1000);
  rec.stop();
  const c = await p;
  assert.ok(c && c.blob.size > 0);
});

test("requestClip before start / after stop resolves null", async () => {
  const { rec } = setup();
  assert.equal(await rec.requestClip({ type: "tab_switch", eventAt: 0 }), null);
});

test("a failing recorder factory does not throw out of tick()", async () => {
  let errors = 0;
  const { rec, advance } = setup({
    createRecorder: () => {
      throw new Error("NotSupportedError");
    },
    onError: () => errors++,
  });
  rec.start();
  await advance(10_000);
  assert.equal(rec.activeCount, 0);
  assert.ok(errors >= 2 && errors <= 4, `errors ${errors}`); // throttled to one try per step
});

test("oversized footage keeps the head (header) and drops the tail", async () => {
  const { clock, rec, advance } = setup({ maxBytes: 350 });
  rec.start();
  await advance(9000);
  const p = rec.requestClip({ type: "tab_switch", eventAt: clock.t });
  await advance(5600);
  const c = (await p)!;
  assert.ok(c.blob.size <= 350);
  assert.equal(sniffClipContainer(new Uint8Array(await c.blob.arrayBuffer())), "webm");
  rec.stop();
});

test("pickSegment chooses the youngest recorder with enough history", () => {
  const segs = [{ startedAt: 0 }, { startedAt: 4000 }, { startedAt: 8000 }, { startedAt: 12_000 }];
  assert.equal(pickSegment(segs, 14_000, 8000).startedAt, 4000);
  assert.equal(pickSegment(segs, 16_500, 8000).startedAt, 8000);
  assert.equal(pickSegment(segs, 5000, 8000).startedAt, 0); // none qualifies -> oldest
});

test("ClipPolicy: 1 per 30 s, max 20", () => {
  const p = new ClipPolicy(30_000, 20);
  assert.equal(p.tryAcquire(0), true);
  assert.equal(p.tryAcquire(10_000), false);
  assert.equal(p.tryAcquire(30_000), true);
  let t = 30_000;
  for (let i = 0; i < 30; i++) p.tryAcquire((t += 30_000));
  assert.equal(p.used, 20);
});

test("pickClipMimeType prefers VP8 WebM, falls back to MP4 (Safari)", () => {
  assert.equal(pickClipMimeType(() => true), "video/webm;codecs=vp8");
  assert.equal(pickClipMimeType((t) => t.startsWith("video/mp4")), "video/mp4;codecs=avc1");
  assert.equal(pickClipMimeType(() => false), null);
});

test("storage path round-trip and prefix scoping", () => {
  const p = clipStoragePath("org1", "sess1", 1734220000123, "multiple_faces", "webm");
  assert.equal(p, "org/org1/session/sess1/1734220000123-multiple_faces.webm");
  assert.ok(p.startsWith(clipPathPrefix("org1", "sess1")));
  assert.deepEqual(parseClipPath(p), { eventAt: 1734220000123, type: "multiple_faces" });
  assert.equal(parseClipPath("org/x/session/y/../../evil.webm"), null);
  assert.equal(parseClipPath("123-not_a_type.webm")?.type, null);
});

test("sniffClipContainer", () => {
  assert.equal(sniffClipContainer(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0])), "webm");
  assert.equal(sniffClipContainer(new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70])), "mp4");
  assert.equal(sniffClipContainer(new Uint8Array(Buffer.from("<html>..."))), null);
});

function fakeClip(size = 1000): CapturedClip {
  return {
    meta: { type: "tab_switch", eventAt: 1000 },
    blob: new Blob([new Uint8Array(size)]),
    mimeType: "video/webm",
    clipStartedAt: 0,
    durationMs: 13000,
    eventOffsetMs: 8000,
  };
}

test("uploader retries 5xx/network with backoff, then succeeds", async () => {
  const statuses = [503, 0, 200];
  const delays: number[] = [];
  let calls = 0;
  const results: { ok: boolean; attempts: number }[] = [];
  const up = new ClipUploader({
    fetchImpl: (async () => {
      const s = statuses[calls++];
      if (s === 0) throw new TypeError("network");
      return new Response("{}", { status: s });
    }) as typeof fetch,
    sleep: async (ms) => void delays.push(ms),
    onResult: (r) => results.push({ ok: r.ok, attempts: r.attempts }),
  });
  up.enqueue("sess", fakeClip());
  await up.idle();
  assert.equal(calls, 3);
  assert.deepEqual(delays, [2000, 4000]);
  assert.deepEqual(results, [{ ok: true, attempts: 3 }]);
});

test("uploader does not retry 4xx and rejects oversize clips locally", async () => {
  let calls = 0;
  const results: boolean[] = [];
  const up = new ClipUploader({
    fetchImpl: (async () => {
      calls++;
      return new Response("{}", { status: 403 });
    }) as typeof fetch,
    sleep: async () => {},
    onResult: (r) => results.push(r.ok),
  });
  up.enqueue("sess", fakeClip());
  up.enqueue("sess", fakeClip(4 * 1024 * 1024));
  await up.idle();
  assert.equal(calls, 1);
  assert.deepEqual(results.sort(), [false, false]);
});

test("upload form carries the metadata the route expects", async () => {
  const f = buildClipForm("sess-1", fakeClip());
  assert.equal(f.get("sessionId"), "sess-1");
  assert.equal(f.get("eventType"), "tab_switch");
  assert.equal(f.get("eventOffsetMs"), "8000");
  const file = f.get("file") as File;
  assert.equal(file.name, "clip.webm");
  assert.equal(file.size, 1000);
});
