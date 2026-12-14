// ════════════════════════════════════════════════════════════════
// Gaze tuning: guided-routine analysis.
//
// A person looks at known targets (screen centre, the four screen edges,
// away left/right, down at the desk, up) while raw gaze features are
// recorded. From that we can check what could not be checked without a real
// face: the direction signs of head yaw/pitch, iris and blendshapes, how far
// "on screen" and "looking away" samples are apart, which thresholds separate
// them, and how accurate the current thresholds are.
//
// Pure functions (no DOM), so the analysis is unit-tested in node.
// ════════════════════════════════════════════════════════════════

import {
  BLEND_V_GAIN_DEG,
  DEFAULT_THRESHOLDS,
  EYE_H_GAIN_DEG,
  EYE_V_GAIN_DEG,
  classifyGaze,
  type GazeAngles,
  type GazeDirection,
  type GazeThresholds,
} from "./gaze";

export type TuningStepId =
  | "centre"
  | "edgeLeft"
  | "edgeRight"
  | "edgeTop"
  | "edgeBottom"
  | "awayLeft"
  | "awayRight"
  | "eyesLeft"
  | "eyesRight"
  | "desk"
  | "eyesDown"
  | "up";

export interface TuningStep {
  id: TuningStepId;
  /** What the person should do, in the second person. */
  instruction: string;
  /** Where to draw the target dot, as fractions of the viewport (null = no dot). */
  dot: { x: number; y: number } | null;
  expect: GazeDirection;
}

/** Directions are from the person's own perspective ("left" = their left). */
export const TUNING_STEPS: TuningStep[] = [
  { id: "centre", instruction: "Look at the dot in the middle of the screen.", dot: { x: 0.5, y: 0.5 }, expect: "on" },
  { id: "edgeLeft", instruction: "Look at the dot on the left edge of the screen. Move only as you would to read there.", dot: { x: 0.03, y: 0.5 }, expect: "on" },
  { id: "edgeRight", instruction: "Look at the dot on the right edge of the screen.", dot: { x: 0.97, y: 0.5 }, expect: "on" },
  { id: "edgeTop", instruction: "Look at the dot at the top of the screen.", dot: { x: 0.5, y: 0.04 }, expect: "on" },
  { id: "edgeBottom", instruction: "Look at the dot at the bottom of the screen.", dot: { x: 0.5, y: 0.96 }, expect: "on" },
  { id: "awayLeft", instruction: "Turn your head and look at something to your LEFT, well away from the screen.", dot: null, expect: "left" },
  { id: "awayRight", instruction: "Turn your head and look at something to your RIGHT, well away from the screen.", dot: null, expect: "right" },
  { id: "eyesLeft", instruction: "Keep your head facing the screen. Move ONLY your eyes as far to your LEFT as you comfortably can, past the screen edge.", dot: null, expect: "left" },
  { id: "eyesRight", instruction: "Keep your head facing the screen. Move ONLY your eyes as far to your RIGHT as you comfortably can, past the screen edge.", dot: null, expect: "right" },
  { id: "desk", instruction: "Look down at your keyboard or desk, as if reading notes there.", dot: null, expect: "down" },
  { id: "eyesDown", instruction: "Keep your head still and move ONLY your eyes down, below the screen, as if glancing at a phone in your lap.", dot: null, expect: "down" },
  { id: "up", instruction: "Look up, above the top of the screen (at the wall or ceiling).", dot: null, expect: "up" },
];

/** One recorded frame. Raw features only; angles are recomputed in analysis. */
export interface TuningSample {
  t: number;
  faces: number;
  h: number;
  v: number;
  openness: number;
  /** Head pose actually used (matrix if available, else landmarks). */
  yaw: number | null;
  pitch: number | null;
  /** Head pose from each source, to compare them. */
  mYaw: number | null;
  mPitch: number | null;
  lYaw: number | null;
  lPitch: number | null;
  /** Blendshape vertical (up - down) and horizontal (image-right - image-left). */
  bV: number | null;
  bH: number | null;
  blink: number | null;
}

export type TuningRecording = Partial<Record<TuningStepId, TuningSample[]>>;

export interface Signs {
  /** +1 if head yaw > 0 means the person's left (image-right), as the code assumes. */
  yaw: 1 | -1;
  pitch: 1 | -1;
  irisH: 1 | -1;
}

export interface Neutral {
  h: number;
  v: number;
  yaw: number;
  pitch: number;
  bV: number;
}

const BLINK_SKIP = DEFAULT_THRESHOLDS.blinkThreshold;

function usable(s: TuningSample): boolean {
  if (s.faces < 1) return false;
  if (!Number.isFinite(s.h) || !Number.isFinite(s.v)) return false;
  if (s.openness < 0.08) return false;
  if (s.blink !== null && s.blink >= BLINK_SKIP) return false;
  return true;
}

export function quantile(xs: number[], q: number): number {
  if (xs.length === 0) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

const median = (xs: number[]) => quantile(xs, 0.5);
const round = (x: number, d = 2) => (Number.isFinite(x) ? Math.round(x * 10 ** d) / 10 ** d : null);

function col(samples: TuningSample[], k: keyof TuningSample): number[] {
  return samples.map((s) => s[k]).filter((x): x is number => typeof x === "number" && Number.isFinite(x));
}

/**
 * The same combination as gaze.ts gazeAngles(), with optional sign
 * corrections. With all signs +1 it equals gazeAngles() exactly.
 */
export function anglesFor(s: TuningSample, n: Neutral, signs: Signs = { yaw: 1, pitch: 1, irisH: 1 }): GazeAngles {
  const headX = s.yaw !== null ? (s.yaw - n.yaw) * signs.yaw : 0;
  const headY = s.pitch !== null ? (s.pitch - n.pitch) * signs.pitch : 0;
  const eyeX = (s.h - n.h) * EYE_H_GAIN_DEG * signs.irisH;
  let eyeY = -(s.v - n.v) * EYE_V_GAIN_DEG;
  if (s.bV !== null) eyeY = 0.3 * eyeY + 0.7 * (s.bV - n.bV) * BLEND_V_GAIN_DEG;
  return { x: headX + eyeX, y: headY + eyeY };
}

export interface SignCheck {
  feature: string;
  /** Median difference between the two contrasting steps. */
  difference: number | null;
  /** What the code assumes about the sign of that difference. */
  expected: "positive";
  verdict: "ok" | "flipped" | "too small" | "no data";
}

function signCheck(feature: string, a: number[], b: number[], minAbs: number): SignCheck {
  if (a.length < 3 || b.length < 3) return { feature, difference: null, expected: "positive", verdict: "no data" };
  const d = median(a) - median(b);
  const verdict = Math.abs(d) < minAbs ? "too small" : d > 0 ? "ok" : "flipped";
  return { feature, difference: round(d, 3), expected: "positive", verdict };
}

export interface StepResult {
  id: TuningStepId;
  expect: GazeDirection;
  frames: number;
  usableFrames: number;
  /** Medians of the raw features. */
  medians: Record<string, number | null>;
  /** Median gaze angles with the current code (no sign fixes). */
  angle: { x: number | null; y: number | null };
  /** Share of usable frames classified as expected, current thresholds. */
  accuracyCurrent: number | null;
  /** Same, with the suggested signs and thresholds. */
  accuracySuggested: number | null;
}

export interface Separation {
  axis: "horizontal" | "down" | "up";
  /** Largest on-screen value (95th percentile) on this axis, in degrees. */
  onScreenMax: number | null;
  /** Smallest looking-away value (10th percentile), in degrees. */
  awayMin: number | null;
  /** Midpoint, when the two do not overlap. */
  suggested: number | null;
  current: number;
  verdict: "separated" | "overlap" | "no data";
}

export interface TuningReport {
  version: 1;
  createdAt: string;
  neutral: Neutral | null;
  signs: { detected: Signs; checks: SignCheck[] };
  /** Whether the horizontal blendshapes track the iris (could be mixed in). */
  horizontalBlendshapes: SignCheck;
  /** Do the matrix and landmark head poses agree in direction? */
  headPoseSources: { matrixVsLandmarksYaw: SignCheck; matrixVsLandmarksPitch: SignCheck };
  separation: Separation[];
  thresholds: { current: GazeThresholds; suggested: GazeThresholds };
  steps: StepResult[];
  overall: { accuracyCurrent: number | null; accuracySuggested: number | null };
  problems: string[];
  env?: Record<string, string | number | null>;
}

function accuracy(samples: TuningSample[], n: Neutral, signs: Signs, t: GazeThresholds, expect: GazeDirection): number | null {
  let ok = 0;
  let total = 0;
  for (const s of samples) {
    const dir = classifyGaze(anglesFor(s, n, signs), { blink: s.blink ?? undefined, openness: s.openness }, t);
    if (dir === null) continue;
    total++;
    if (dir === expect) ok++;
  }
  return total ? round(ok / total, 3) : null;
}

export function analyzeTuning(rec: TuningRecording, env?: TuningReport["env"]): TuningReport {
  const get = (id: TuningStepId) => (rec[id] ?? []).filter(usable);
  const problems: string[] = [];

  const centre = get("centre");
  const neutral: Neutral | null =
    centre.length >= 5
      ? {
          h: median(col(centre, "h")),
          v: median(col(centre, "v")),
          yaw: col(centre, "yaw").length ? median(col(centre, "yaw")) : 0,
          pitch: col(centre, "pitch").length ? median(col(centre, "pitch")) : 0,
          bV: col(centre, "bV").length ? median(col(centre, "bV")) : 0,
        }
      : null;
  if (!neutral) problems.push("Too few usable frames while looking at the centre; the face may not have been detected.");

  // ── Direction signs ──
  // "left" is the person's left = image-right = the positive direction in code.
  const yawCheck = signCheck("head yaw (turn left minus turn right)", col(get("awayLeft"), "yaw"), col(get("awayRight"), "yaw"), 3);
  const pitchCheck = signCheck("head pitch (look up minus look at desk)", col(get("up"), "pitch"), col(get("desk"), "pitch"), 3);
  const irisCheck = signCheck("iris horizontal (eyes left minus eyes right)", col(get("eyesLeft"), "h"), col(get("eyesRight"), "h"), 0.02);
  const irisVCheck = signCheck("iris vertical (eyes down minus look up; lower is larger)", col(get("eyesDown"), "v"), col(get("up"), "v"), 0.01);
  const blendVCheck = signCheck("blendshape vertical (look up minus eyes down)", col(get("up"), "bV"), col(get("eyesDown"), "bV"), 0.05);
  const blendH = signCheck("blendshape horizontal (eyes left minus eyes right)", col(get("eyesLeft"), "bH"), col(get("eyesRight"), "bH"), 0.05);
  const mVsLYaw = signCheck(
    "landmark yaw agrees with matrix yaw (turn left minus right, landmarks)",
    col(get("awayLeft"), "lYaw"),
    col(get("awayRight"), "lYaw"),
    2,
  );
  const mVsLPitch = signCheck(
    "landmark pitch agrees (look up minus desk, landmarks)",
    col(get("up"), "lPitch"),
    col(get("desk"), "lPitch"),
    2,
  );

  const detected: Signs = {
    yaw: yawCheck.verdict === "flipped" ? -1 : 1,
    pitch: pitchCheck.verdict === "flipped" ? -1 : 1,
    irisH: irisCheck.verdict === "flipped" ? -1 : 1,
  };
  for (const c of [yawCheck, pitchCheck, irisCheck, irisVCheck, blendVCheck]) {
    if (c.verdict === "flipped") problems.push(`${c.feature}: sign is the opposite of what the code assumes.`);
    if (c.verdict === "too small") problems.push(`${c.feature}: barely changed between the two steps (${c.difference}).`);
  }

  // ── Separation of on-screen vs away, per axis (with detected signs) ──
  const onSteps: TuningStepId[] = ["centre", "edgeLeft", "edgeRight", "edgeTop", "edgeBottom"];
  const separation: Separation[] = [];
  const suggested: GazeThresholds = { ...DEFAULT_THRESHOLDS };
  if (neutral) {
    const ang = (ids: TuningStepId[]) => ids.flatMap((id) => get(id).map((s) => anglesFor(s, neutral, detected)));
    const on = ang(onSteps);
    const sep = (
      axis: Separation["axis"],
      onVals: number[],
      awayVals: number[],
      current: number,
    ): Separation => {
      if (onVals.length < 5 || awayVals.length < 5) {
        return { axis, onScreenMax: null, awayMin: null, suggested: null, current, verdict: "no data" };
      }
      const onMax = quantile(onVals, 0.95);
      const awayMin = quantile(awayVals, 0.1);
      if (awayMin > onMax) {
        // Midpoint, but never closer than 3 degrees to the on-screen side.
        const mid = Math.max((onMax + awayMin) / 2, onMax + 3);
        return { axis, onScreenMax: round(onMax, 1), awayMin: round(awayMin, 1), suggested: round(Math.min(mid, awayMin), 1), current, verdict: "separated" };
      }
      return { axis, onScreenMax: round(onMax, 1), awayMin: round(awayMin, 1), suggested: null, current, verdict: "overlap" };
    };
    const h = sep(
      "horizontal",
      on.map((a) => Math.abs(a.x)),
      ang(["awayLeft", "awayRight", "eyesLeft", "eyesRight"]).map((a) => Math.abs(a.x)),
      DEFAULT_THRESHOLDS.horizontalDeg,
    );
    const d = sep("down", on.map((a) => -a.y), ang(["desk", "eyesDown"]).map((a) => -a.y), DEFAULT_THRESHOLDS.downDeg);
    const u = sep("up", on.map((a) => a.y), ang(["up"]).map((a) => a.y), DEFAULT_THRESHOLDS.upDeg);
    separation.push(h, d, u);
    if (h.suggested !== null) suggested.horizontalDeg = h.suggested;
    if (d.suggested !== null) suggested.downDeg = d.suggested;
    if (u.suggested !== null) suggested.upDeg = u.suggested;
    for (const s of separation) {
      if (s.verdict === "overlap") {
        problems.push(
          `${s.axis}: looking away (${s.awayMin} deg) overlaps with looking at the screen edge (${s.onScreenMax} deg); no single threshold separates them for this person and setup.`,
        );
      }
    }
  }

  // ── Per-step results ──
  const steps: StepResult[] = TUNING_STEPS.map((step) => {
    const all = rec[step.id] ?? [];
    const u = get(step.id);
    const med = (k: keyof TuningSample) => {
      const c = col(u, k);
      return c.length ? round(median(c), 3) : null;
    };
    const angs = neutral ? u.map((s) => anglesFor(s, neutral)) : [];
    return {
      id: step.id,
      expect: step.expect,
      frames: all.length,
      usableFrames: u.length,
      medians: { h: med("h"), v: med("v"), yaw: med("yaw"), pitch: med("pitch"), lYaw: med("lYaw"), lPitch: med("lPitch"), bV: med("bV"), bH: med("bH"), openness: med("openness") },
      angle: {
        x: angs.length ? round(median(angs.map((a) => a.x)), 1) : null,
        y: angs.length ? round(median(angs.map((a) => a.y)), 1) : null,
      },
      accuracyCurrent: neutral ? accuracy(u, neutral, { yaw: 1, pitch: 1, irisH: 1 }, DEFAULT_THRESHOLDS, step.expect) : null,
      accuracySuggested: neutral ? accuracy(u, neutral, detected, suggested, step.expect) : null,
    };
  });

  const mean = (xs: (number | null)[]) => {
    const v = xs.filter((x): x is number => x !== null);
    return v.length ? round(v.reduce((a, b) => a + b, 0) / v.length, 3) : null;
  };
  for (const s of steps) {
    if (s.usableFrames < 5) problems.push(`Step "${s.id}": only ${s.usableFrames} usable frames (face lost or eyes closed).`);
  }

  return {
    version: 1,
    createdAt: new Date().toISOString(),
    neutral: neutral ? { h: round(neutral.h, 4)!, v: round(neutral.v, 4)!, yaw: round(neutral.yaw, 2)!, pitch: round(neutral.pitch, 2)!, bV: round(neutral.bV, 3)! } : null,
    signs: { detected, checks: [yawCheck, pitchCheck, irisCheck, irisVCheck, blendVCheck] },
    horizontalBlendshapes: blendH,
    headPoseSources: { matrixVsLandmarksYaw: mVsLYaw, matrixVsLandmarksPitch: mVsLPitch },
    separation,
    thresholds: { current: { ...DEFAULT_THRESHOLDS }, suggested },
    steps,
    overall: { accuracyCurrent: mean(steps.map((s) => s.accuracyCurrent)), accuracySuggested: mean(steps.map((s) => s.accuracySuggested)) },
    problems,
    env,
  };
}
