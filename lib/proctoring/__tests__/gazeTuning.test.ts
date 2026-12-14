// Run: node --import tsx --test lib/proctoring/__tests__/gazeTuning.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CALIBRATION, gazeAngles } from "../gaze";
import {
  TUNING_STEPS,
  analyzeTuning,
  anglesFor,
  type TuningRecording,
  type TuningSample,
  type TuningStepId,
} from "../gazeTuning";

// A simple person model, in the code's conventions: +x = person's left
// (image-right), +y = up. Head angles in degrees, eye offsets in iris ratio.
interface Pose { yaw: number; pitch: number; dh: number; dv: number; bV: number; bH: number }
const POSES: Record<TuningStepId, Pose> = {
  centre: { yaw: 0, pitch: 0, dh: 0, dv: 0, bV: 0, bH: 0 },
  edgeLeft: { yaw: 6, pitch: 0, dh: 0.05, dv: 0, bV: 0, bH: 0.15 },
  edgeRight: { yaw: -6, pitch: 0, dh: -0.05, dv: 0, bV: 0, bH: -0.15 },
  edgeTop: { yaw: 0, pitch: 4, dh: 0, dv: -0.03, bV: 0.15, bH: 0 },
  edgeBottom: { yaw: 0, pitch: -4, dh: 0, dv: 0.03, bV: -0.15, bH: 0 },
  awayLeft: { yaw: 45, pitch: 0, dh: 0.05, dv: 0, bV: 0, bH: 0.2 },
  awayRight: { yaw: -45, pitch: 0, dh: -0.05, dv: 0, bV: 0, bH: -0.2 },
  eyesLeft: { yaw: 3, pitch: 0, dh: 0.22, dv: 0, bV: 0, bH: 0.7 },
  eyesRight: { yaw: -3, pitch: 0, dh: -0.22, dv: 0, bV: 0, bH: -0.7 },
  desk: { yaw: 0, pitch: -30, dh: 0, dv: 0.1, bV: -0.6, bH: 0 },
  eyesDown: { yaw: 0, pitch: -4, dh: 0, dv: 0.12, bV: -0.8, bH: 0 },
  up: { yaw: 0, pitch: 25, dh: 0, dv: -0.1, bV: 0.6, bH: 0 },
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32 - 0.5);
}

function record(opts: { yawSign?: 1 | -1; noise?: number; override?: Partial<Record<TuningStepId, Partial<Pose>>> } = {}): TuningRecording {
  const r = rng(7);
  const noise = opts.noise ?? 1;
  const rec: TuningRecording = {};
  for (const step of TUNING_STEPS) {
    const p = { ...POSES[step.id], ...(opts.override?.[step.id] ?? {}) };
    const samples: TuningSample[] = [];
    for (let i = 0; i < 30; i++) {
      const yaw = (p.yaw + r() * 2 * noise) * (opts.yawSign ?? 1);
      const pitch = p.pitch + r() * 2 * noise;
      samples.push({
        t: i * 80,
        faces: 1,
        h: 0.5 + p.dh + r() * 0.01 * noise,
        v: 0.5 + p.dv + r() * 0.01 * noise,
        openness: 0.28,
        yaw,
        pitch,
        mYaw: yaw,
        mPitch: pitch,
        lYaw: yaw * 0.8,
        lPitch: pitch * 0.8,
        bV: p.bV + r() * 0.04 * noise,
        bH: p.bH + r() * 0.04 * noise,
        blink: 0.05,
      });
    }
    rec[step.id] = samples;
  }
  return rec;
}

test("anglesFor with default signs equals production gazeAngles()", () => {
  const s: TuningSample = { t: 0, faces: 1, h: 0.61, v: 0.47, openness: 0.3, yaw: 12, pitch: -5, mYaw: 12, mPitch: -5, lYaw: 10, lPitch: -4, bV: -0.2, bH: 0.1, blink: 0 };
  const n = { h: 0.52, v: 0.49, yaw: 1, pitch: 2, bV: 0.05 };
  const a = anglesFor(s, n);
  const b = gazeAngles(
    { eye: { h: s.h, v: s.v, openness: s.openness }, head: { yaw: 12, pitch: -5 }, blend: { vertical: -0.2, horizontal: 0.1, blink: 0 } },
    { ...DEFAULT_CALIBRATION, h: n.h, v: n.v, yaw: n.yaw, pitch: n.pitch, blendV: n.bV, calibrated: true },
  );
  assert.ok(Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9, `${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
});

test("a person matching the code's conventions: signs ok, axes separated, high accuracy", () => {
  const rep = analyzeTuning(record());
  assert.ok(rep.neutral);
  for (const c of rep.signs.checks) assert.equal(c.verdict, "ok", c.feature);
  assert.deepEqual(rep.signs.detected, { yaw: 1, pitch: 1, irisH: 1 });
  assert.equal(rep.horizontalBlendshapes.verdict, "ok");
  for (const s of rep.separation) assert.equal(s.verdict, "separated", s.axis);
  assert.ok((rep.overall.accuracySuggested ?? 0) >= 0.95, `suggested ${rep.overall.accuracySuggested}`);
  for (const step of rep.steps) assert.ok(step.usableFrames >= 25, step.id);
  // Suggested thresholds sit between the screen edge and looking away.
  const h = rep.separation.find((s) => s.axis === "horizontal")!;
  assert.ok(rep.thresholds.suggested.horizontalDeg > h.onScreenMax! && rep.thresholds.suggested.horizontalDeg <= h.awayMin!);
});

test("a flipped head-yaw sign is detected and fixing it restores accuracy", () => {
  const rep = analyzeTuning(record({ yawSign: -1 }));
  const yaw = rep.signs.checks.find((c) => c.feature.startsWith("head yaw"))!;
  assert.equal(yaw.verdict, "flipped");
  assert.equal(rep.signs.detected.yaw, -1);
  assert.ok(rep.problems.some((p) => p.startsWith("head yaw")));
  const awayLeft = rep.steps.find((s) => s.id === "awayLeft")!;
  assert.ok((awayLeft.accuracyCurrent ?? 1) < 0.5, `current ${awayLeft.accuracyCurrent}`);
  assert.ok((awayLeft.accuracySuggested ?? 0) >= 0.9, `suggested ${awayLeft.accuracySuggested}`);
});

test("glances that overlap the screen edge are reported, not hidden by a threshold", () => {
  // Eyes-only down glances that barely move: indistinguishable from the bottom edge.
  const rep = analyzeTuning(record({ override: { eyesDown: { pitch: -2, dv: 0.02, bV: -0.12 }, desk: { pitch: -3, dv: 0.02, bV: -0.12 } } }));
  const down = rep.separation.find((s) => s.axis === "down")!;
  assert.equal(down.verdict, "overlap");
  assert.equal(rep.thresholds.suggested.downDeg, rep.thresholds.current.downDeg);
  assert.ok(rep.problems.some((p) => p.startsWith("down:")));
});

test("missing face during calibration is reported", () => {
  const rec = record();
  rec.centre = rec.centre!.map((s) => ({ ...s, faces: 0 }));
  const rep = analyzeTuning(rec);
  assert.equal(rep.neutral, null);
  assert.ok(rep.problems[0].includes("centre"));
});
