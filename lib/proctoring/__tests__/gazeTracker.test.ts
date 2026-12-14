// Run: node --import tsx --test lib/proctoring/__tests__/*.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { GazeTracker, type GazeFlag } from "../gazeTracker";
import type { GazeDirection } from "../gaze";

const FRAME = 83; // ~12 fps

/** Feed `ms` of frames with a constant observation, starting at `t0`. Returns [nextT, flags]. */
function run(tr: GazeTracker, t0: number, ms: number, faces: number, direction: GazeDirection | null): [number, GazeFlag[]] {
  const flags: GazeFlag[] = [];
  let t = t0;
  for (; t < t0 + ms; t += FRAME) flags.push(...tr.update({ t, faces, direction }));
  return [t, flags];
}

test("all on-screen: 100%, no episodes, no flags", () => {
  const tr = new GazeTracker();
  const [, flags] = run(tr, 0, 10_000, 1, "on");
  const m = tr.snapshot();
  assert.equal(flags.length, 0);
  assert.equal(m.onScreenPct, 100);
  assert.equal(m.recentOnScreenPct, 100);
  assert.equal(m.offScreenEpisodes, 0);
  assert.ok(m.countedMs > 9800 && m.countedMs <= 10_000);
});

test("4 s look to the left: one sustained flag at ~3 s, one episode", () => {
  const tr = new GazeTracker();
  let [t] = run(tr, 0, 5000, 1, "on");
  let flags: GazeFlag[];
  [t, flags] = run(tr, t, 4000, 1, "left");
  assert.equal(flags.length, 1);
  assert.equal(flags[0].type, "gaze_away_sustained");
  assert.equal(flags[0].detail.direction, "left");
  assert.ok((flags[0].detail.durationMs as number) >= 3000 && (flags[0].detail.durationMs as number) < 3100);
  [t, flags] = run(tr, t, 2000, 1, "on");
  assert.equal(flags.length, 0);
  const m = tr.snapshot();
  assert.equal(m.offScreenEpisodes, 1);
  assert.equal(m.offScreenByDirection.left, 1);
  assert.ok(m.longestOffScreenMs >= 3900 && m.longestOffScreenMs <= 4100, `longest ${m.longestOffScreenMs}`);
  assert.equal(m.sustainedAwayEvents, 1);
  assert.ok(m.onScreenPct! > 60 && m.onScreenPct! < 70, `pct ${m.onScreenPct}`);
});

test("brief blips (<300 ms) are noise, single on-frames do not split an episode", () => {
  const tr = new GazeTracker();
  let [t] = run(tr, 0, 2000, 1, "on");
  [t] = run(tr, t, 166, 1, "right"); // 2 frames
  [t] = run(tr, t, 2000, 1, "on");
  assert.equal(tr.snapshot().offScreenEpisodes, 0);
  // 2 s away, one on-screen frame, 2 s away -> one 4 s episode and a flag
  const flags: GazeFlag[] = [];
  let f: GazeFlag[];
  [t, f] = run(tr, t, 2000, 1, "down"); flags.push(...f);
  [t, f] = run(tr, t, 83, 1, "on"); flags.push(...f);
  [t, f] = run(tr, t, 2000, 1, "down"); flags.push(...f);
  [t, f] = run(tr, t, 1000, 1, "on"); flags.push(...f);
  assert.equal(tr.snapshot().offScreenEpisodes, 1);
  assert.deepEqual(flags.map((x) => x.type), ["gaze_away_sustained"]);
});

test("repeated short downward glances raise the reading pattern once", () => {
  const tr = new GazeTracker();
  let t = 0;
  const flags: GazeFlag[] = [];
  for (let i = 0; i < 4; i++) {
    let f: GazeFlag[];
    [t, f] = run(tr, t, 3000, 1, "on"); flags.push(...f);
    [t, f] = run(tr, t, 1200, 1, "down"); flags.push(...f);
  }
  flags.push(...run(tr, t, 1000, 1, "on")[1]);
  assert.deepEqual(flags.map((x) => x.type), ["gaze_reading_pattern"]);
  assert.equal(tr.snapshot().readingPatternEvents, 1);
  assert.equal(tr.snapshot().offScreenByDirection.down, 4);
});

test("glances spread over more than the window do not count", () => {
  const tr = new GazeTracker();
  let t = 0;
  const flags: GazeFlag[] = [];
  for (let i = 0; i < 4; i++) {
    let f: GazeFlag[];
    [t, f] = run(tr, t, 12_000, 1, "on"); flags.push(...f);
    [t, f] = run(tr, t, 1000, 1, "down"); flags.push(...f);
  }
  assert.equal(flags.length, 0);
});

test("no face for 6 s: one face_missing flag at 5 s; counts as not on screen", () => {
  const tr = new GazeTracker();
  let [t] = run(tr, 0, 4000, 1, "on");
  let flags: GazeFlag[];
  [t, flags] = run(tr, t, 6000, 0, null);
  assert.deepEqual(flags.map((x) => x.type), ["face_missing"]);
  [t, flags] = run(tr, t, 3000, 1, "on");
  assert.equal(flags.length, 0);
  // re-armed after 2 s back in view
  [t, flags] = run(tr, t, 5500, 0, null);
  assert.deepEqual(flags.map((x) => x.type), ["face_missing"]);
  const m = tr.snapshot();
  assert.equal(m.noFaceEvents, 2);
  assert.ok(m.onScreenPct! < 50);
});

test("multiple faces for 2 s: one flag; flicker does not re-raise", () => {
  const tr = new GazeTracker();
  let [t] = run(tr, 0, 1000, 1, "on");
  const flags: GazeFlag[] = [];
  let f: GazeFlag[];
  [t, f] = run(tr, t, 2000, 2, "on"); flags.push(...f);
  [t, f] = run(tr, t, 500, 1, "on"); flags.push(...f);
  [t, f] = run(tr, t, 2000, 2, "on"); flags.push(...f);
  assert.deepEqual(flags.map((x) => x.type), ["multiple_faces"]);
  [t, f] = run(tr, t, 3000, 1, "on"); flags.push(...f);
  [t, f] = run(tr, t, 2000, 2, "on"); flags.push(...f);
  assert.equal(flags.filter((x) => x.type === "multiple_faces").length, 2);
  assert.ok(tr.snapshot().multiFaceMs > 5000);
});

test("gaps (hidden tab) are not credited; unknown frames are ignored", () => {
  const tr = new GazeTracker();
  tr.update({ t: 0, faces: 1, direction: "on" });
  tr.update({ t: 10_000, faces: 1, direction: "on" });
  assert.equal(tr.snapshot().onScreenMs, 500);
  let [t] = run(tr, 10_083, 2000, 1, null);
  assert.equal(tr.snapshot().current, "unknown");
  assert.equal(tr.snapshot().onScreenMs, 500);
  [t] = run(tr, t, 1000, 1, "on");
  assert.equal(tr.snapshot().offScreenEpisodes, 0);
});

test("recent window only covers the last 30 s", () => {
  const tr = new GazeTracker();
  let [t] = run(tr, 0, 30_000, 1, "left");
  [t] = run(tr, t, 31_000, 1, "on");
  const m = tr.snapshot();
  assert.ok(m.recentOnScreenPct! >= 99, `recent ${m.recentOnScreenPct}`);
  assert.ok(m.onScreenPct! > 45 && m.onScreenPct! < 55);
});
