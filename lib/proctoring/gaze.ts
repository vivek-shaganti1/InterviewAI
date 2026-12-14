// ════════════════════════════════════════════════════════════════
// Gaze estimation math for MediaPipe FaceLandmarker output.
//
// Pure functions only (no DOM, no MediaPipe import), so the math can be
// unit-tested in node. The browser side feeds in the 478 normalized landmarks,
// the optional blendshapes and the optional 4x4 facial transformation matrix.
//
// Conventions
//   - Landmark coordinates are normalized image coordinates of the raw camera
//     frame (x to the right, y down). getUserMedia frames are not mirrored.
//   - gazeX > 0 means the gaze moved toward the image's right edge, which is
//     the candidate's own LEFT. Directions reported to recruiters use the
//     candidate's perspective ("left" = candidate's left).
//   - gazeY > 0 means up.
//   - All angles are in degrees and are relative to the calibrated
//     "looking at the screen centre" pose, not to the camera axis.
// ════════════════════════════════════════════════════════════════

export interface Point3 {
  x: number;
  y: number;
  z?: number;
}

/** FaceMesh / FaceLandmarker landmark indices (478-point topology with iris). */
export const LM = {
  // Candidate's right eye (image-left side of a non-mirrored frame)
  rightEyeOuter: 33,
  rightEyeInner: 133,
  rightEyeUpper: 159,
  rightEyeLower: 145,
  rightIris: 468,
  // Candidate's left eye (image-right side)
  leftEyeInner: 362,
  leftEyeOuter: 263,
  leftEyeUpper: 386,
  leftEyeLower: 374,
  leftIris: 473,
  noseTip: 1,
  cheekImageLeft: 234,
  cheekImageRight: 454,
} as const;

export const IRIS_LANDMARK_COUNT = 478;

export type GazeDirection = "on" | "left" | "right" | "up" | "down";

export interface EyeFeatures {
  /** Iris position along the eye's corner-to-corner axis, 0 = image-left corner, 1 = image-right corner. ~0.5 when looking straight. */
  h: number;
  /** Iris position between the lids, 0 = upper lid, 1 = lower lid. */
  v: number;
  /** Lid opening divided by eye width. ~0.25-0.35 open, < 0.1 closed. */
  openness: number;
}

export interface HeadPose {
  /** Degrees; > 0 = face turned toward image-right (candidate's left). */
  yaw: number;
  /** Degrees; > 0 = face tilted up. */
  pitch: number;
}

export interface BlendshapeGaze {
  /** (eyeLookUp - eyeLookDown) averaged over both eyes, -1..1. */
  vertical: number;
  /** Image-right minus image-left look, averaged, -1..1. */
  horizontal: number;
  /** Max of eyeBlinkLeft / eyeBlinkRight, 0..1. */
  blink: number;
}

export interface GazeFeatures {
  eye: EyeFeatures;
  head: HeadPose | null;
  blend: BlendshapeGaze | null;
}

export interface Calibration {
  h: number;
  v: number;
  yaw: number;
  pitch: number;
  blendV: number;
  blendH: number;
  /** false = defaults, never calibrated against the candidate. */
  calibrated: boolean;
}

export const DEFAULT_CALIBRATION: Calibration = {
  h: 0.5,
  v: 0.5,
  yaw: 0,
  pitch: 0,
  blendV: 0,
  blendH: 0,
  calibrated: false,
};

export interface GazeThresholds {
  /** |gazeX| beyond this many degrees = off-screen left/right. */
  horizontalDeg: number;
  /** gazeY below -downDeg = looking down (desk, notes, phone). */
  downDeg: number;
  /** gazeY above upDeg = looking up / over the screen. */
  upDeg: number;
  /** Blink probability at which the frame carries no gaze information. */
  blinkThreshold: number;
}

// A laptop screen at 50-70 cm spans roughly +/-15-20 deg horizontally and
// +/-10-13 deg vertically around its centre. The thresholds sit a little
// outside that so reading the far edge of the screen is still "on screen".
export const DEFAULT_THRESHOLDS: GazeThresholds = {
  horizontalDeg: 24,
  downDeg: 20,
  upDeg: 18,
  blinkThreshold: 0.55,
};

/** Degrees of eye rotation per unit of iris ratio (iris travel ~ +/-0.25 at ~ +/-40 deg). */
export const EYE_H_GAIN_DEG = 150;
export const EYE_V_GAIN_DEG = 110;
/** Degrees per unit of blendshape look score. */
export const BLEND_V_GAIN_DEG = 35;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const RAD2DEG = 180 / Math.PI;

function dist(a: Point3, b: Point3): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Position of point p projected onto the segment a->b, as a fraction (0 at a, 1 at b).
 */
export function projectRatio(p: Point3, a: Point3, b: Point3): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 <= 1e-12) return 0.5;
  return ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
}

function singleEye(
  lm: Point3[],
  cornerA: number,
  cornerB: number,
  upper: number,
  lower: number,
  iris: number
): EyeFeatures {
  const a = lm[cornerA];
  const b = lm[cornerB];
  const up = lm[upper];
  const lo = lm[lower];
  const ir = lm[iris];
  const h = projectRatio(ir, a, b);
  const v = projectRatio(ir, up, lo);
  const width = dist(a, b);
  const openness = width > 1e-9 ? dist(up, lo) / width : 0;
  return { h, v, openness };
}

/**
 * Per-frame iris features from the 478 landmarks. Returns null if the iris
 * landmarks are missing (468-point model) or the geometry is degenerate.
 */
export function computeEyeFeatures(lm: Point3[] | undefined | null): EyeFeatures | null {
  if (!lm || lm.length < IRIS_LANDMARK_COUNT) return null;
  const right = singleEye(lm, LM.rightEyeOuter, LM.rightEyeInner, LM.rightEyeUpper, LM.rightEyeLower, LM.rightIris);
  const left = singleEye(lm, LM.leftEyeInner, LM.leftEyeOuter, LM.leftEyeUpper, LM.leftEyeLower, LM.leftIris);
  const vals = [right.h, right.v, left.h, left.v, right.openness, left.openness];
  if (vals.some((x) => !Number.isFinite(x))) return null;
  // A wildly out-of-range ratio means the landmarks are garbage (face at the
  // frame edge, heavy occlusion), not an extreme gaze.
  if (right.h < -0.5 || right.h > 1.5 || left.h < -0.5 || left.h > 1.5) return null;
  return {
    h: (right.h + left.h) / 2,
    v: (right.v + left.v) / 2,
    openness: (right.openness + left.openness) / 2,
  };
}

/**
 * Head yaw / pitch from the facial transformation matrix (canonical face model
 * -> camera space). The forward vector of the canonical face (+Z, toward the
 * camera) is the matrix's third column.
 *
 * MediaPipe ships the 4x4 as a flat array; protobuf MatrixData defaults to
 * column-major, but rather than trust that we detect the layout from where the
 * translation sits: the face is ~30-80 cm in front of the camera along -Z, so
 * the translation Z is by far the largest-magnitude entry of the 4th column
 * (column-major: index 14) or 4th row (row-major: index 11).
 */
export function headPoseFromMatrix(data: ArrayLike<number> | undefined | null): HeadPose | null {
  if (!data || data.length < 16) return null;
  const colMajor = Math.abs(data[14]) >= Math.abs(data[11]);
  // r(i, j) = row i, column j
  const r = (i: number, j: number) => (colMajor ? data[j * 4 + i] : data[i * 4 + j]);
  const fx = r(0, 2);
  const fy = r(1, 2);
  const fz = r(2, 2);
  if (![fx, fy, fz].every(Number.isFinite)) return null;
  const yaw = Math.atan2(fx, fz) * RAD2DEG;
  const pitch = Math.atan2(fy, Math.hypot(fx, fz)) * RAD2DEG;
  return { yaw, pitch };
}

/**
 * Head yaw / pitch estimated from landmark geometry alone. Used when the
 * transformation matrix is unavailable. Coarse (roughly +/-10 deg) but its
 * sign convention matches headPoseFromMatrix.
 */
export function headPoseFromLandmarks(lm: Point3[] | undefined | null): HeadPose | null {
  if (!lm || lm.length < 455) return null;
  const nose = lm[LM.noseTip];
  const l = lm[LM.cheekImageLeft];
  const r = lm[LM.cheekImageRight];
  const width = dist(l, r);
  if (width < 1e-6) return null;
  // Nose offset from the cheek midpoint, as a fraction of face width. A full
  // 90 deg turn moves the nose ~0.5 face widths.
  const midX = (l.x + r.x) / 2;
  const midY = (l.y + r.y) / 2;
  const ox = clamp((nose.x - midX) / (width / 2), -1, 1);
  // Nose tip sits ~0.1 face widths below the cheek line when frontal.
  const oy = clamp(((nose.y - midY) / width - 0.1) * 2, -1, 1);
  return { yaw: Math.asin(ox) * RAD2DEG, pitch: -Math.asin(oy) * RAD2DEG };
}

export interface BlendshapeCategory {
  categoryName: string;
  score: number;
}

/** Extract eye-look blendshapes (FaceLandmarker outputFaceBlendshapes). */
export function blendshapeGaze(categories: BlendshapeCategory[] | undefined | null): BlendshapeGaze | null {
  if (!categories || categories.length === 0) return null;
  const s: Record<string, number> = {};
  for (const c of categories) s[c.categoryName] = c.score;
  if (s.eyeLookDownLeft === undefined || s.eyeLookUpLeft === undefined) return null;
  const up = ((s.eyeLookUpLeft ?? 0) + (s.eyeLookUpRight ?? 0)) / 2;
  const down = ((s.eyeLookDownLeft ?? 0) + (s.eyeLookDownRight ?? 0)) / 2;
  // Blendshape names are from the candidate's perspective. Looking toward the
  // candidate's left = left eye looks Out, right eye looks In = image-right.
  const towardImageRight = ((s.eyeLookOutLeft ?? 0) + (s.eyeLookInRight ?? 0)) / 2;
  const towardImageLeft = ((s.eyeLookInLeft ?? 0) + (s.eyeLookOutRight ?? 0)) / 2;
  return {
    vertical: up - down,
    horizontal: towardImageRight - towardImageLeft,
    blink: Math.max(s.eyeBlinkLeft ?? 0, s.eyeBlinkRight ?? 0),
  };
}

export interface GazeAngles {
  /** Degrees, > 0 toward image-right (candidate's left). */
  x: number;
  /** Degrees, > 0 up. */
  y: number;
}

/**
 * Combine eye-in-head (iris / blendshapes) and head-in-world (pose) into one
 * gaze direction relative to the calibrated screen centre.
 */
export function gazeAngles(f: GazeFeatures, cal: Calibration = DEFAULT_CALIBRATION): GazeAngles {
  const headX = f.head ? f.head.yaw - cal.yaw : 0;
  const headY = f.head ? f.head.pitch - cal.pitch : 0;

  // Horizontal: iris position between the eye corners. The horizontal
  // blendshapes are deliberately not mixed in: whether MediaPipe's "Left"
  // names the subject's or the image's left is not something we can verify
  // without a camera, and a flipped sign would cancel the iris signal.
  const eyeX = (f.eye.h - cal.h) * EYE_H_GAIN_DEG;

  // Vertical: the upper lid follows the iris down, so the iris-between-lids
  // ratio is weak; prefer the eyeLookDown/Up blendshapes when available.
  let eyeY = -(f.eye.v - cal.v) * EYE_V_GAIN_DEG;
  if (f.blend) {
    eyeY = 0.3 * eyeY + 0.7 * (f.blend.vertical - cal.blendV) * BLEND_V_GAIN_DEG;
  }

  return { x: headX + eyeX, y: headY + eyeY };
}

/**
 * On-screen / off-screen decision for one (ideally smoothed) gaze estimate.
 * Returns null when the frame carries no usable gaze (eyes closed / blink).
 */
export function classifyGaze(
  angles: GazeAngles,
  opts: { blink?: number; openness?: number } = {},
  t: GazeThresholds = DEFAULT_THRESHOLDS
): GazeDirection | null {
  if ((opts.blink ?? 0) >= t.blinkThreshold) return null;
  if (opts.openness !== undefined && opts.openness < 0.08) return null;

  const offX = Math.abs(angles.x) > t.horizontalDeg;
  const down = angles.y < -t.downDeg;
  const up = angles.y > t.upDeg;
  if (!offX && !down && !up) return "on";

  // Pick the dominant axis, normalized by its own threshold.
  const xScore = Math.abs(angles.x) / t.horizontalDeg;
  const yScore = down ? -angles.y / t.downDeg : up ? angles.y / t.upDeg : 0;
  if (offX && xScore >= yScore) {
    // Image-right = candidate's left.
    return angles.x > 0 ? "left" : "right";
  }
  return down ? "down" : "up";
}

/** Exponential moving average for the two gaze angles. */
export class GazeSmoother {
  private x: number | null = null;
  private y: number | null = null;
  constructor(private readonly alpha = 0.5) {}
  push(a: GazeAngles): GazeAngles {
    this.x = this.x === null ? a.x : this.alpha * a.x + (1 - this.alpha) * this.x;
    this.y = this.y === null ? a.y : this.alpha * a.y + (1 - this.alpha) * this.y;
    return { x: this.x, y: this.y };
  }
  reset() {
    this.x = null;
    this.y = null;
  }
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export interface CalibratorOptions {
  /** How long the candidate must look at the centre, in ms of accepted samples. */
  durationMs: number;
  /** Give up and use defaults after this long. */
  timeoutMs: number;
  /** Minimum accepted samples for a usable calibration. */
  minSamples: number;
}

export type CalibrationStatus =
  | { state: "idle" }
  | { state: "running"; progress: number }
  | { state: "done"; calibration: Calibration };

/**
 * Collects "looking at the screen centre" samples for a couple of seconds and
 * takes the per-feature median as the neutral pose. Samples that are clearly
 * not centre-looking (head turned > 25 deg, iris far off-centre, eyes closed)
 * are rejected, so a candidate who glances away during calibration does not
 * shift the baseline.
 */
export class GazeCalibrator {
  private samples: { h: number; v: number; yaw: number; pitch: number; bV: number; bH: number }[] = [];
  private startedAt: number | null = null;
  private firstAcceptedAt: number | null = null;
  private lastAcceptedAt: number | null = null;
  private result: Calibration | null = null;
  private readonly opts: CalibratorOptions;

  constructor(opts: Partial<CalibratorOptions> = {}) {
    this.opts = { durationMs: 2000, timeoutMs: 8000, minSamples: 10, ...opts };
  }

  start(now: number) {
    this.samples = [];
    this.startedAt = now;
    this.firstAcceptedAt = null;
    this.lastAcceptedAt = null;
    this.result = null;
  }

  get isRunning() {
    return this.startedAt !== null && this.result === null;
  }

  /** Feed one frame. Returns the status after this frame. */
  push(now: number, f: GazeFeatures | null): CalibrationStatus {
    if (this.result) return { state: "done", calibration: this.result };
    if (this.startedAt === null) return { state: "idle" };

    if (f && isPlausiblyCentred(f)) {
      this.samples.push({
        h: f.eye.h,
        v: f.eye.v,
        yaw: f.head?.yaw ?? 0,
        pitch: f.head?.pitch ?? 0,
        bV: f.blend?.vertical ?? 0,
        bH: f.blend?.horizontal ?? 0,
      });
      if (this.firstAcceptedAt === null) this.firstAcceptedAt = now;
      this.lastAcceptedAt = now;
    }

    const span =
      this.firstAcceptedAt !== null && this.lastAcceptedAt !== null ? this.lastAcceptedAt - this.firstAcceptedAt : 0;
    if (span >= this.opts.durationMs && this.samples.length >= this.opts.minSamples) {
      this.result = this.finish(true);
      return { state: "done", calibration: this.result };
    }
    if (now - this.startedAt >= this.opts.timeoutMs) {
      this.result =
        this.samples.length >= this.opts.minSamples ? this.finish(true) : { ...DEFAULT_CALIBRATION };
      return { state: "done", calibration: this.result };
    }
    return { state: "running", progress: clamp(span / this.opts.durationMs, 0, 0.99) };
  }

  private finish(calibrated: boolean): Calibration {
    const pick = (k: keyof (typeof this.samples)[number]) => median(this.samples.map((s) => s[k]));
    return {
      h: pick("h"),
      v: pick("v"),
      yaw: pick("yaw"),
      pitch: pick("pitch"),
      blendV: pick("bV"),
      blendH: pick("bH"),
      calibrated,
    };
  }
}

function isPlausiblyCentred(f: GazeFeatures): boolean {
  if (f.eye.openness < 0.1) return false;
  if (f.blend && f.blend.blink > 0.5) return false;
  if (Math.abs(f.eye.h - 0.5) > 0.15) return false;
  if (f.head && (Math.abs(f.head.yaw) > 25 || Math.abs(f.head.pitch) > 25)) return false;
  return true;
}
