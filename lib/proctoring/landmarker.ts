// ════════════════════════════════════════════════════════════════
// MediaPipe FaceLandmarker loader and per-frame feature extraction.
//
// Shared by the interview's WebcamAnalyzer and the recruiter's gaze check
// tool, so both run exactly the same model, files and options.
// Browser only (dynamic import of @mediapipe/tasks-vision).
// ════════════════════════════════════════════════════════════════

import type { FaceLandmarker, FaceLandmarkerResult } from "@mediapipe/tasks-vision";
import {
  blendshapeGaze,
  computeEyeFeatures,
  headPoseFromLandmarks,
  headPoseFromMatrix,
  type GazeFeatures,
  type HeadPose,
} from "./gaze";

// Pinned to the installed @mediapipe/tasks-vision version. The self-hosted
// copy in public/models/mediapipe/wasm must come from the same version.
export const MEDIAPIPE_VERSION = "0.10.35";
const LOCAL_WASM = "/models/mediapipe/wasm";
const LOCAL_MODEL = "/models/mediapipe/face_landmarker.task";
const CDN_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const CDN_MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

type WasmFileset = Parameters<typeof FaceLandmarker.createFromOptions>[0];

export async function createFaceLandmarker(): Promise<FaceLandmarker> {
  const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const simd = await FilesetResolver.isSimdSupported().catch(() => true);
  const name = simd ? "vision_wasm_internal" : "vision_wasm_nosimd_internal";

  const attempts: { fileset: WasmFileset; model: string; delegate: "GPU" | "CPU" }[] = [];
  if (simd) {
    // Self-hosted (same origin, no third-party request). Only the SIMD build is
    // shipped; every current browser supports WASM SIMD.
    const local = { wasmLoaderPath: `${LOCAL_WASM}/${name}.js`, wasmBinaryPath: `${LOCAL_WASM}/${name}.wasm` };
    attempts.push({ fileset: local, model: LOCAL_MODEL, delegate: "GPU" });
    attempts.push({ fileset: local, model: LOCAL_MODEL, delegate: "CPU" });
  }
  const cdn = { wasmLoaderPath: `${CDN_WASM}/${name}.js`, wasmBinaryPath: `${CDN_WASM}/${name}.wasm` };
  attempts.push({ fileset: cdn, model: CDN_MODEL, delegate: "CPU" });

  let lastErr: unknown = null;
  for (const a of attempts) {
    try {
      return await FaceLandmarker.createFromOptions(a.fileset, {
        baseOptions: { modelAssetPath: a.model, delegate: a.delegate },
        runningMode: "VIDEO",
        numFaces: 2, // 2 so a second person in frame is detected
        minFaceDetectionConfidence: 0.5,
        minFacePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
      });
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr ?? new Error("FaceLandmarker could not be created");
}

export interface FrameAnalysis {
  faces: number;
  features: GazeFeatures | null;
  /** Head pose from each source, for diagnostics (the tuning tool compares them). */
  headFromMatrix: HeadPose | null;
  headFromLandmarks: HeadPose | null;
  /** Raw eye-look blendshape scores, for diagnostics. */
  rawBlend: Record<string, number> | null;
}

const RAW_BLEND_KEYS = [
  "eyeLookInLeft", "eyeLookOutLeft", "eyeLookInRight", "eyeLookOutRight",
  "eyeLookUpLeft", "eyeLookUpRight", "eyeLookDownLeft", "eyeLookDownRight",
  "eyeBlinkLeft", "eyeBlinkRight",
];

/** Turn one FaceLandmarker result into gaze features (first face). */
export function analyzeFrame(res: FaceLandmarkerResult): FrameAnalysis {
  const faces = res.faceLandmarks?.length ?? 0;
  if (faces < 1) return { faces, features: null, headFromMatrix: null, headFromLandmarks: null, rawBlend: null };
  const lm = res.faceLandmarks[0];
  const headFromMatrix = headPoseFromMatrix(res.facialTransformationMatrixes?.[0]?.data);
  const headFromLandmarks = headPoseFromLandmarks(lm);
  const cats = res.faceBlendshapes?.[0]?.categories;
  let rawBlend: Record<string, number> | null = null;
  if (cats && cats.length) {
    rawBlend = {};
    for (const c of cats) if (RAW_BLEND_KEYS.includes(c.categoryName)) rawBlend[c.categoryName] = c.score;
  }
  const eye = computeEyeFeatures(lm);
  const features: GazeFeatures | null = eye
    ? { eye, head: headFromMatrix ?? headFromLandmarks, blend: blendshapeGaze(cats) }
    : null;
  return { faces, features, headFromMatrix, headFromLandmarks, rawBlend };
}
