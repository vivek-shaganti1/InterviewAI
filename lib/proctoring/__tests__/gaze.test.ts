// Run: npx tsx --test lib/proctoring/__tests__/*.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_CALIBRATION,
  GazeCalibrator,
  LM,
  blendshapeGaze,
  classifyGaze,
  computeEyeFeatures,
  gazeAngles,
  headPoseFromLandmarks,
  headPoseFromMatrix,
  type GazeFeatures,
  type Point3,
} from "../gaze";

/** A frontal face with both irises centred; dx/dy shift both irises (normalized units). */
function face(dx = 0, dy = 0): Point3[] {
  const lm: Point3[] = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  // Candidate's right eye: image-left
  lm[LM.rightEyeOuter] = { x: 0.4, y: 0.45 };
  lm[LM.rightEyeInner] = { x: 0.46, y: 0.45 };
  lm[LM.rightEyeUpper] = { x: 0.43, y: 0.44 };
  lm[LM.rightEyeLower] = { x: 0.43, y: 0.46 };
  lm[LM.rightIris] = { x: 0.43 + dx, y: 0.45 + dy };
  // Candidate's left eye: image-right
  lm[LM.leftEyeInner] = { x: 0.54, y: 0.45 };
  lm[LM.leftEyeOuter] = { x: 0.6, y: 0.45 };
  lm[LM.leftEyeUpper] = { x: 0.57, y: 0.44 };
  lm[LM.leftEyeLower] = { x: 0.57, y: 0.46 };
  lm[LM.leftIris] = { x: 0.57 + dx, y: 0.45 + dy };
  lm[LM.noseTip] = { x: 0.5, y: 0.5 };
  lm[LM.cheekImageLeft] = { x: 0.35, y: 0.48 };
  lm[LM.cheekImageRight] = { x: 0.65, y: 0.48 };
  return lm;
}

/** 4x4 pose: rotation about Y (yaw) then X (pitch), face 50 cm in front of the camera. */
function poseMatrix(yawDeg: number, pitchDeg: number, layout: "col" | "row"): number[] {
  const y = (yawDeg * Math.PI) / 180;
  const p = (pitchDeg * Math.PI) / 180;
  // Ry * Rx
  const Ry = [
    [Math.cos(y), 0, Math.sin(y)],
    [0, 1, 0],
    [-Math.sin(y), 0, Math.cos(y)],
  ];
  const Rx = [
    [1, 0, 0],
    [0, Math.cos(p), -Math.sin(p)],
    [0, Math.sin(p), Math.cos(p)],
  ];
  const R = Ry.map((row) => [0, 1, 2].map((j) => row[0] * Rx[0][j] + row[1] * Rx[1][j] + row[2] * Rx[2][j]));
  const M = [
    [R[0][0], R[0][1], R[0][2], 1.5],
    [R[1][0], R[1][1], R[1][2], -2],
    [R[2][0], R[2][1], R[2][2], -50],
    [0, 0, 0, 1],
  ];
  const out: number[] = [];
  if (layout === "row") for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) out.push(M[i][j]);
  else for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) out.push(M[i][j]);
  return out;
}

test("eye features: centred iris gives h≈0.5, v≈0.5", () => {
  const f = computeEyeFeatures(face())!;
  assert.ok(Math.abs(f.h - 0.5) < 1e-9);
  assert.ok(Math.abs(f.v - 0.5) < 1e-9);
  assert.ok(f.openness > 0.3 && f.openness < 0.4);
});

test("eye features: missing iris landmarks -> null", () => {
  assert.equal(computeEyeFeatures(face().slice(0, 468)), null);
  assert.equal(computeEyeFeatures(null), null);
});

test("iris shifted toward image-right = candidate looking to their left", () => {
  const eye = computeEyeFeatures(face(0.012))!; // 0.2 of the eye width
  assert.ok(Math.abs(eye.h - 0.7) < 1e-9);
  const a = gazeAngles({ eye, head: null, blend: null });
  assert.ok(a.x > 24, `x=${a.x}`);
  assert.equal(classifyGaze(a), "left");
  const eyeR = computeEyeFeatures(face(-0.012))!;
  assert.equal(classifyGaze(gazeAngles({ eye: eyeR, head: null, blend: null })), "right");
});

test("small iris movement (reading the screen) stays on-screen", () => {
  const eye = computeEyeFeatures(face(0.006))!; // ~15 deg
  assert.equal(classifyGaze(gazeAngles({ eye, head: null, blend: null })), "on");
});

test("head pose from matrix: column- and row-major give the same yaw/pitch", () => {
  for (const layout of ["col", "row"] as const) {
    const hp = headPoseFromMatrix(poseMatrix(30, 0, layout))!;
    assert.ok(Math.abs(hp.yaw - 30) < 1e-6, `${layout} yaw ${hp.yaw}`);
    assert.ok(Math.abs(hp.pitch) < 1e-6);
    const hp2 = headPoseFromMatrix(poseMatrix(0, -20, layout))!;
    assert.ok(Math.abs(hp2.yaw) < 1e-6);
    // Rx(-20) tilts the forward (+Z) vector toward +Y... sign check:
    // forward = R*(0,0,1) = (0, -sin(p), cos(p)) -> pitch = -p = +20 (up)
    assert.ok(Math.abs(hp2.pitch - 20) < 1e-6, `${layout} pitch ${hp2.pitch}`);
  }
  assert.equal(headPoseFromMatrix([1, 2, 3]), null);
});

test("head turn alone pushes gaze off-screen; eyes counter-rotating keep it on", () => {
  const eye = computeEyeFeatures(face())!;
  const turned: GazeFeatures = { eye, head: { yaw: 35, pitch: 0 }, blend: null };
  assert.equal(classifyGaze(gazeAngles(turned)), "left");
  // Head turned 35 deg to the image-right but eyes rotated back toward image-left
  const eyeBack = computeEyeFeatures(face(-0.012))!; // -30 deg
  assert.equal(classifyGaze(gazeAngles({ eye: eyeBack, head: { yaw: 35, pitch: 0 }, blend: null })), "on");
});

test("calibration offsets are subtracted", () => {
  const eye = computeEyeFeatures(face(0.012))!; // h = 0.7
  const cal = { ...DEFAULT_CALIBRATION, h: 0.68, calibrated: true };
  assert.equal(classifyGaze(gazeAngles({ eye, head: null, blend: null }, cal)), "on");
});

test("looking down via blendshapes and head pitch", () => {
  const eye = computeEyeFeatures(face())!;
  const blend = blendshapeGaze([
    { categoryName: "eyeLookDownLeft", score: 0.8 },
    { categoryName: "eyeLookDownRight", score: 0.8 },
    { categoryName: "eyeLookUpLeft", score: 0 },
    { categoryName: "eyeLookUpRight", score: 0 },
    { categoryName: "eyeBlinkLeft", score: 0.1 },
    { categoryName: "eyeBlinkRight", score: 0.1 },
  ])!;
  assert.equal(blend.vertical, -0.8);
  const a = gazeAngles({ eye, head: { yaw: 0, pitch: -10 }, blend });
  assert.equal(classifyGaze(a), "down");
  // Same eyes, head level: -0.8*35*0.7 = -19.6 deg, just inside the screen.
  assert.equal(classifyGaze(gazeAngles({ eye, head: { yaw: 0, pitch: 0 }, blend })), "on");
});

test("looking up", () => {
  assert.equal(classifyGaze({ x: 0, y: 25 }), "up");
  assert.equal(classifyGaze({ x: 0, y: -25 }), "down");
  // diagonal: dominant axis wins
  assert.equal(classifyGaze({ x: 60, y: -21 }), "left");
  assert.equal(classifyGaze({ x: 25, y: -40 }), "down");
});

test("blinks and closed eyes carry no gaze", () => {
  assert.equal(classifyGaze({ x: 50, y: 0 }, { blink: 0.9 }), null);
  assert.equal(classifyGaze({ x: 50, y: 0 }, { openness: 0.03 }), null);
});

test("landmark head-pose proxy has the same sign convention as the matrix", () => {
  const lm = face();
  lm[LM.noseTip] = { x: 0.56, y: 0.5 }; // nose toward image-right
  const hp = headPoseFromLandmarks(lm)!;
  assert.ok(hp.yaw > 0);
});

test("calibrator: median of centred samples, rejects glances", () => {
  const c = new GazeCalibrator();
  c.start(0);
  let status = c.push(0, null);
  const eye = computeEyeFeatures(face(0.0012))!; // h = 0.52
  const away = computeEyeFeatures(face(0.03))!; // h = 1.0, rejected
  for (let t = 0; t <= 2500; t += 83) {
    const f = t % 500 === 0 ? away : eye;
    status = c.push(t, { eye: f, head: { yaw: 3, pitch: -8 }, blend: null });
    if (status.state === "done") break;
  }
  assert.equal(status.state, "done");
  if (status.state !== "done") return;
  assert.ok(Math.abs(status.calibration.h - 0.52) < 1e-6);
  assert.equal(status.calibration.pitch, -8);
  assert.equal(status.calibration.calibrated, true);
});

test("calibrator: times out to defaults when no usable samples", () => {
  const c = new GazeCalibrator({ timeoutMs: 1000 });
  c.start(0);
  let status = c.push(0, null);
  for (let t = 0; t <= 1200; t += 100) status = c.push(t, null);
  assert.equal(status.state, "done");
  if (status.state === "done") assert.equal(status.calibration.calibrated, false);
});
