"use client";

// ════════════════════════════════════════════════════════════════
// Webcam proctoring: gaze tracking + flagged-event clips.
//
//   - MediaPipe FaceLandmarker (478 landmarks incl. iris, blendshapes and the
//     facial transformation matrix) at ~12 fps on a time-gated
//     requestVideoFrameCallback / rAF loop. face-api.js is kept only as a
//     presence-only fallback if MediaPipe cannot load.
//   - Iris position + head pose -> gaze angles relative to a 2 s
//     "look at the centre" calibration -> on / off (left, right, up, down).
//   - GazeTracker aggregates time on screen, off-screen episodes and raises
//     flags (sustained look-away, repeated downward glances, no face,
//     multiple faces).
//   - A rolling in-memory buffer of overlapping low-bitrate MediaRecorders
//     turns a flag (or a tab switch / fullscreen exit / large paste from
//     useAssessmentIntegrity) into one ~13-18 s clip that is uploaded in
//     the background. Nothing else ever leaves the browser.
//
// The candidate only sees neutral status (camera / face in view / tracking).
// ════════════════════════════════════════════════════════════════

import React, { useCallback, useEffect, useRef, useState } from "react";
import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import WebcamPanel, { type CameraStatus, type TrackingStatus } from "@/components/ui/WebcamPanel";
import {
  DEFAULT_CALIBRATION,
  GazeCalibrator,
  GazeSmoother,
  blendshapeGaze,
  classifyGaze,
  computeEyeFeatures,
  gazeAngles,
  headPoseFromLandmarks,
  headPoseFromMatrix,
  type Calibration,
  type GazeDirection,
  type GazeFeatures,
} from "@/lib/proctoring/gaze";
import { GazeTracker, type GazeFlag, type GazeMetrics } from "@/lib/proctoring/gazeTracker";
import {
  ClipPolicy,
  RollingClipRecorder,
  pickClipMimeType,
  type RecorderLike,
} from "@/lib/proctoring/clipRecorder";
import { ClipUploader } from "@/lib/proctoring/clipUploader";
import { onProctoringFlag } from "@/lib/proctoring/flagBus";
import {
  CLIP_MAX_PER_SESSION,
  CLIP_MIN_INTERVAL_MS,
  GAZE_SUMMARY_EVENT,
  type ClipTriggerType,
} from "@/lib/proctoring/clipConfig";

// ── Tunables ─────────────────────────────────────────────────────
const TARGET_FPS = 12;
const FALLBACK_FPS = 2;
const EMIT_INTERVAL_MS = 1000; // aggregated update to the page (which throttles posts to 5 s)
const SUMMARY_INTERVAL_MS = 60_000; // aggregated gaze metrics -> replay_events
const SUSPICION_WINDOW_MS = 30_000;
const CLIP_BITRATE = 300_000;

// Pinned to the installed @mediapipe/tasks-vision version. The self-hosted
// copy in public/models/mediapipe/wasm must come from the same version.
const MEDIAPIPE_VERSION = "0.10.35";
const LOCAL_WASM = "/models/mediapipe/wasm";
const LOCAL_MODEL = "/models/mediapipe/face_landmarker.task";
const CDN_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const CDN_MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

type WasmFileset = Parameters<typeof FaceLandmarker.createFromOptions>[0];

async function createFaceLandmarker(): Promise<FaceLandmarker> {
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

type FaceCounter = (video: HTMLVideoElement) => Promise<number>;

/** Presence-only fallback (face count, no gaze) on the existing face-api models. */
async function createFaceApiCounter(): Promise<FaceCounter> {
  const faceapi = await import("face-api.js");
  await faceapi.nets.tinyFaceDetector.loadFromUri("/models");
  const opts = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });
  return async (video) => (await faceapi.detectAllFaces(video, opts)).length;
}

const DIRECTION_LABEL: Record<GazeDirection, string> = {
  on: "Centered",
  left: "Looking Left",
  right: "Looking Right",
  up: "Looking Up",
  down: "Looking Down",
};

const GAZE_FLAG_TYPES: ReadonlySet<string> = new Set([
  "gaze_away_sustained",
  "gaze_reading_pattern",
  "face_missing",
  "multiple_faces",
]);

/** Aggregated analysis sent ~1 Hz. Field names match what the session page reads. */
export interface WebcamAnalysis {
  /** % of the last 30 s spent looking at the screen. */
  attentionScore: number;
  focusScore: number;
  eyeContact: "Excellent" | "Good" | "Distracted" | "Looking Away";
  headPosition: "Centered" | "Looking Sideways" | "No Face";
  eyeDirection: string;
  /** A gaze flag was raised in the last 30 s. For the hiring team's telemetry only. */
  readingSuspicion: boolean;
  presence: "Visible" | "Not Visible";
  gaze: GazeMetrics & { mode: "gaze" | "presence" | "none"; calibrated: boolean };
}

interface WebcamAnalyzerProps {
  /** Aggregated (not per-frame) analysis, ~1 Hz. */
  onAnalysisUpdate?: (data: WebcamAnalysis) => void;
  onError?: (message: string | null) => void;
  /** Interview session id. Without it, gaze still runs but nothing is uploaded. */
  sessionId?: string | null;
}

const WebcamAnalyzer = React.memo(function WebcamAnalyzer({ onAnalysisUpdate, onError, sessionId }: WebcamAnalyzerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onAnalysisUpdateRef = useRef(onAnalysisUpdate);
  const onErrorRef = useRef(onError);
  const sessionIdRef = useRef<string | null>(sessionId ?? null);
  const ensureClipBufferRef = useRef<() => void>(() => {});
  const recalibrateRef = useRef<() => void>(() => {});

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [camera, setCamera] = useState<CameraStatus>("starting");
  const [faceInView, setFaceInView] = useState<boolean | null>(null);
  const [tracking, setTracking] = useState<TrackingStatus>("loading");
  const [calibrationProgress, setCalibrationProgress] = useState(0);

  useEffect(() => {
    onAnalysisUpdateRef.current = onAnalysisUpdate;
  }, [onAnalysisUpdate]);
  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);
  useEffect(() => {
    sessionIdRef.current = sessionId ?? null;
    if (sessionId) ensureClipBufferRef.current();
  }, [sessionId]);

  const reportError = useCallback((message: string | null) => {
    setCameraError(message);
    onErrorRef.current?.(message);
  }, []);

  useEffect(() => {
    let disposed = false;
    const videoEl = videoRef.current;
    let stream: MediaStream | null = null;
    let recTrack: MediaStreamTrack | null = null;
    let landmarker: FaceLandmarker | null = null;
    let faceCounter: FaceCounter | null = null;
    let mode: "gaze" | "presence" | "none" = "none";
    let frameHandle: number | null = null;
    let usingVfc = false;
    let lastDetect = 0;
    let lastVideoTs = 0;
    let detecting = false;
    let detectErrors = 0;
    let lastEmit = 0;
    let lastSummary = Date.now();
    let lastGazeFlagAt = -Infinity;
    let lastFaceInView: boolean | null = null;
    let lastProgressShown = -1;
    let lastYawRel = 0;
    let lastDirection: GazeDirection | null = null;
    let calibration: Calibration = { ...DEFAULT_CALIBRATION };

    const tracker = new GazeTracker();
    const calibrator = new GazeCalibrator();
    const smoother = new GazeSmoother(0.5);
    const clipPolicy = new ClipPolicy(CLIP_MIN_INTERVAL_MS, CLIP_MAX_PER_SESSION);
    let clipRecorder: RollingClipRecorder | null = null;
    let clipTicker: ReturnType<typeof setInterval> | null = null;
    let uploader: ClipUploader | null = null;
    let calibrationRequested = true; // calibrate on first stable face

    // ── Telemetry helpers ────────────────────────────────────────
    const postEvent = (eventType: string, eventData: Record<string, unknown>, keepalive = false) => {
      const sid = sessionIdRef.current;
      if (!sid) return;
      fetch("/api/integrity/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: sid, eventType, eventData }),
        keepalive,
      }).catch(() => {
        /* best effort */
      });
    };

    const summaryPayload = () => ({
      ...tracker.snapshot(),
      mode,
      calibrated: calibration.calibrated,
      clipsCaptured: clipPolicy.used,
    });

    // ── Flagged clips ───────────────────────────────────────────
    const ensureClipBuffer = () => {
      if (disposed || clipRecorder || !stream || !sessionIdRef.current) return;
      if (typeof MediaRecorder === "undefined") return;
      const mimeType = pickClipMimeType((t) => MediaRecorder.isTypeSupported(t));
      const source = stream.getVideoTracks()[0];
      if (!mimeType || !source) return;

      // A downscaled clone for recording keeps clips small without lowering the
      // resolution the landmarker sees.
      recTrack = source.clone();
      recTrack
        .applyConstraints({
          width: { ideal: 320 },
          height: { ideal: 240 },
          frameRate: { ideal: 12, max: 15 },
          resizeMode: "crop-and-scale",
        } as MediaTrackConstraints)
        .catch(() => {
          /* keeps the camera's resolution; the bitrate cap still bounds size */
        });
      const recStream = new MediaStream([recTrack]);

      clipRecorder = new RollingClipRecorder({
        mimeType,
        createRecorder: () =>
          new MediaRecorder(recStream, { mimeType, videoBitsPerSecond: CLIP_BITRATE }) as unknown as RecorderLike,
        onError: (err) => console.warn("[proctoring] clip recorder:", err),
      });
      clipRecorder.start();
      clipTicker = setInterval(() => clipRecorder?.tick(), 500);
      uploader = new ClipUploader({
        onResult: (r) => {
          if (!r.ok) console.warn("[proctoring] clip upload failed", r.status);
        },
      });
    };
    ensureClipBufferRef.current = ensureClipBuffer;

    const requestClip = (type: ClipTriggerType, at: number, detail?: Record<string, unknown>) => {
      const rec = clipRecorder;
      const up = uploader;
      if (!rec || !up || !rec.isRunning) return;
      if (!clipPolicy.tryAcquire(Date.now())) return;
      void rec.requestClip({ type, eventAt: at, detail }).then((clip) => {
        const sid = sessionIdRef.current;
        if (clip && sid) up.enqueue(sid, clip);
      });
    };

    const unsubscribeFlags = onProctoringFlag((f) => requestClip(f.type, f.at, f.detail));

    const handleGazeFlag = (flag: GazeFlag) => {
      if (GAZE_FLAG_TYPES.has(flag.type)) lastGazeFlagAt = Date.now();
      postEvent(flag.type, { ...flag.detail, at: flag.at });
      requestClip(flag.type, flag.at, flag.detail);
    };

    // ── Per-frame analysis ──────────────────────────────────────
    const consume = (faces: number, features: GazeFeatures | null) => {
      const now = Date.now();
      let direction: GazeDirection | null = null;

      if (mode === "gaze") {
        if (faces >= 1 && calibrationRequested && !calibrator.isRunning) {
          calibrationRequested = false;
          calibrator.start(now);
          lastProgressShown = -1;
          setTracking("calibrating");
          setCalibrationProgress(0);
        }
        if (calibrator.isRunning) {
          const status = calibrator.push(now, faces === 1 ? features : null);
          if (status.state === "done") {
            calibration = status.calibration;
            smoother.reset();
            setTracking("ready");
            setCalibrationProgress(1);
          } else if (status.state === "running") {
            const p = Math.round(status.progress * 10) / 10;
            if (p !== lastProgressShown) {
              lastProgressShown = p;
              setCalibrationProgress(p);
            }
          }
        } else if (features) {
          const angles = smoother.push(gazeAngles(features, calibration));
          direction = classifyGaze(angles, { blink: features.blend?.blink, openness: features.eye.openness });
          lastYawRel = features.head ? features.head.yaw - calibration.yaw : 0;
        }
        if (faces === 0) smoother.reset();
      } else if (mode === "presence") {
        // No gaze model: a visible face is the best available proxy.
        direction = faces >= 1 ? "on" : null;
      }

      lastDirection = direction;
      for (const flag of tracker.update({ t: now, faces, direction })) handleGazeFlag(flag);

      const inView = faces > 0;
      if (inView !== lastFaceInView) {
        lastFaceInView = inView;
        setFaceInView(inView);
      }

      if (now - lastEmit >= EMIT_INTERVAL_MS) {
        lastEmit = now;
        emitAnalysis(now);
      }
      if (now - lastSummary >= SUMMARY_INTERVAL_MS) {
        lastSummary = now;
        postEvent(GAZE_SUMMARY_EVENT, summaryPayload());
      }
    };

    const emitAnalysis = (now: number) => {
      const cb = onAnalysisUpdateRef.current;
      if (!cb) return;
      const m = tracker.snapshot();
      const pct = m.recentOnScreenPct;
      if (pct === null) return; // nothing measured yet (e.g. still calibrating)
      const eyeContact = pct >= 85 ? "Excellent" : pct >= 65 ? "Good" : pct >= 40 ? "Distracted" : "Looking Away";
      const headPosition =
        m.current === "noFace" ? "No Face" : Math.abs(lastYawRel) > 25 ? "Looking Sideways" : "Centered";
      cb({
        attentionScore: pct,
        focusScore: pct,
        eyeContact,
        headPosition,
        eyeDirection: m.current === "noFace" ? "No Face" : lastDirection ? DIRECTION_LABEL[lastDirection] : "Unknown",
        readingSuspicion: now - lastGazeFlagAt < SUSPICION_WINDOW_MS,
        presence: m.current === "noFace" ? "Not Visible" : "Visible",
        gaze: { ...m, mode, calibrated: calibration.calibrated },
      });
    };

    // ── Detection loop ──────────────────────────────────────────
    const scheduleNext = () => {
      const video = videoRef.current;
      if (disposed || !video) return;
      const v = video as HTMLVideoElement & {
        requestVideoFrameCallback?: (cb: () => void) => number;
      };
      if (typeof v.requestVideoFrameCallback === "function") {
        usingVfc = true;
        frameHandle = v.requestVideoFrameCallback(loop);
      } else {
        usingVfc = false;
        frameHandle = requestAnimationFrame(loop);
      }
    };

    const loop = () => {
      if (disposed) return;
      scheduleNext();
      const video = videoRef.current;
      if (!video || video.readyState < 2 || detecting) return;
      const nowPerf = performance.now();
      const interval = 1000 / (mode === "gaze" ? TARGET_FPS : FALLBACK_FPS);
      if (nowPerf - lastDetect < interval) return;
      lastDetect = nowPerf;

      if (mode === "gaze" && landmarker) {
        try {
          const ts = Math.max(lastVideoTs + 1, Math.round(nowPerf));
          lastVideoTs = ts;
          const res = landmarker.detectForVideo(video, ts);
          detectErrors = 0;
          const faces = res.faceLandmarks?.length ?? 0;
          let features: GazeFeatures | null = null;
          if (faces >= 1) {
            const lm = res.faceLandmarks[0];
            const eye = computeEyeFeatures(lm);
            if (eye) {
              features = {
                eye,
                head: headPoseFromMatrix(res.facialTransformationMatrixes?.[0]?.data) ?? headPoseFromLandmarks(lm),
                blend: blendshapeGaze(res.faceBlendshapes?.[0]?.categories),
              };
            }
          }
          consume(faces, features);
        } catch (err) {
          if (++detectErrors === 10) {
            console.warn("[proctoring] gaze detection keeps failing; switching to basic mode", err);
            void switchToFallback();
          }
        }
      } else if (mode === "presence" && faceCounter) {
        detecting = true;
        faceCounter(video)
          .then((faces) => {
            if (!disposed) consume(faces, null);
          })
          .catch(() => {
            /* skip frame */
          })
          .finally(() => {
            detecting = false;
          });
      }
    };

    const switchToFallback = async () => {
      try {
        landmarker?.close();
      } catch {
        /* ignore */
      }
      landmarker = null;
      mode = "none";
      try {
        faceCounter = await createFaceApiCounter();
        if (disposed) return;
        mode = "presence";
        setTracking("basic");
      } catch (err) {
        if (disposed) return;
        console.error("[proctoring] face models unavailable:", err);
        setTracking("unavailable");
        reportError("Face tracking could not be loaded, so attention tracking is unavailable for this session.");
      }
    };

    recalibrateRef.current = () => {
      if (mode !== "gaze") return;
      calibrationRequested = true;
    };

    // ── Startup ─────────────────────────────────────────────────
    const startCamera = async (): Promise<boolean> => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 } },
          audio: false,
        });
      } catch (error: unknown) {
        if (disposed) return false;
        console.error("Webcam Error:", error);
        const name = (error as { name?: string } | null)?.name || "";
        setCamera("unavailable");
        setTracking("unavailable");
        if (name === "NotAllowedError" || name === "SecurityError") {
          reportError("Camera access was blocked. Proctoring and attention tracking are disabled — please allow camera access and reload.");
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          reportError("No camera was found on this device. Proctoring and attention tracking are disabled for this session.");
        } else {
          reportError("The camera could not be started. Proctoring and attention tracking are disabled for this session.");
        }
        return false;
      }
      if (disposed) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await new Promise<void>((resolve) => {
          if (video.readyState >= 1) return resolve();
          video.onloadedmetadata = () => resolve();
        });
        if (disposed) return false;
        // Unawaited play() rejects with AbortError on fast unmounts.
        void video.play().catch(() => {});
      }
      setCamera("active");
      reportError(null);
      return true;
    };

    const init = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamera("unavailable");
        setTracking("unavailable");
        reportError("This browser does not support camera access. Proctoring and attention tracking are disabled.");
        return;
      }
      // Load the model while the camera permission prompt is open.
      const landmarkerPromise = createFaceLandmarker();
      landmarkerPromise.catch(() => {}); // handled below

      const ok = await startCamera();
      if (!ok || disposed) {
        landmarkerPromise.then((l) => l.close()).catch(() => {});
        return;
      }
      ensureClipBuffer();

      try {
        landmarker = await landmarkerPromise;
        if (disposed) {
          landmarker.close();
          return;
        }
        mode = "gaze";
      } catch (err) {
        console.warn("[proctoring] MediaPipe FaceLandmarker unavailable, falling back to face-api:", err);
        await switchToFallback();
      }
      if (!disposed && mode !== "none") scheduleNext();
    };

    void init();

    return () => {
      disposed = true;
      unsubscribeFlags();
      const video = videoEl as (HTMLVideoElement & { cancelVideoFrameCallback?: (h: number) => void }) | null;
      if (frameHandle !== null) {
        if (usingVfc) video?.cancelVideoFrameCallback?.(frameHandle);
        else cancelAnimationFrame(frameHandle);
      }
      if (clipTicker) clearInterval(clipTicker);
      // Pending clips resolve with the footage they have and still upload
      // (the uploader is plain JS and outlives the component).
      clipRecorder?.stop();
      if (mode !== "none" && tracker.snapshot().analysedMs > 0) {
        postEvent(GAZE_SUMMARY_EVENT, { ...summaryPayload(), final: true }, true);
      }
      try {
        landmarker?.close();
      } catch {
        /* ignore */
      }
      recTrack?.stop();
      stream?.getTracks().forEach((t) => t.stop());
      if (video) video.srcObject = null;
      ensureClipBufferRef.current = () => {};
    };
  }, [reportError]);

  const handleRecalibrate = useCallback(() => recalibrateRef.current(), []);

  return (
    <WebcamPanel
      videoRef={videoRef}
      cameraError={cameraError}
      camera={camera}
      faceInView={faceInView}
      tracking={tracking}
      calibrationProgress={calibrationProgress}
      onRecalibrate={handleRecalibrate}
    />
  );
});

export default WebcamAnalyzer;
