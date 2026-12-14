"use client";

// Gaze tracking check: a guided one-minute routine that records the same gaze
// features the interview uses while the person looks at known targets, then
// reports whether directions and thresholds are right for a real webcam.
// Everything runs in this browser; nothing is uploaded.

import React, { useCallback, useEffect, useRef, useState } from "react";
import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import { Eye, Camera, Copy, Download, RotateCcw, CheckCircle2, AlertTriangle } from "lucide-react";
import { analyzeFrame, createFaceLandmarker } from "@/lib/proctoring/landmarker";
import { DEFAULT_CALIBRATION, classifyGaze, gazeAngles } from "@/lib/proctoring/gaze";
import {
  TUNING_STEPS,
  analyzeTuning,
  type TuningRecording,
  type TuningReport,
  type TuningSample,
} from "@/lib/proctoring/gazeTuning";

const SETTLE_MS = 1500;
const RECORD_MS = 2500;
const DETECT_INTERVAL_MS = 66; // ~15 fps

type Phase = "intro" | "loading" | "running" | "done" | "error";

interface Live {
  faces: number;
  direction: string;
  x: number | null;
  y: number | null;
}

export default function GazeCheckPage() {
  const [phase, setPhase] = useState<Phase>("intro");
  const [error, setError] = useState<string | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [recording, setRecording] = useState(false);
  const [progress, setProgress] = useState(0);
  const [live, setLive] = useState<Live>({ faces: 0, direction: "-", x: null, y: null });
  const [report, setReport] = useState<TuningReport | null>(null);
  const [copied, setCopied] = useState(false);
  const [warming, setWarming] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const rafRef = useRef<number | null>(null);
  const recRef = useRef<TuningRecording>({});
  const activeStepRef = useRef<string | null>(null);
  const cancelledRef = useRef(false);
  const frameTimesRef = useRef<number[]>([]);

  const stopAll = useCallback(() => {
    cancelledRef.current = true;
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    try {
      landmarkerRef.current?.close();
    } catch {
      /* already closed */
    }
    landmarkerRef.current = null;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, []);

  useEffect(() => stopAll, [stopAll]);

  const detectLoop = useCallback(() => {
    let last = 0;
    let lastTs = 0;
    let lastLive = 0;
    const tick = () => {
      if (cancelledRef.current) return;
      rafRef.current = requestAnimationFrame(tick);
      const video = videoRef.current;
      const lmk = landmarkerRef.current;
      if (!video || !lmk || video.readyState < 2) return;
      const now = performance.now();
      if (now - last < DETECT_INTERVAL_MS) return;
      last = now;
      const ts = Math.max(lastTs + 1, Math.round(now));
      lastTs = ts;
      let frame;
      try {
        frame = analyzeFrame(lmk.detectForVideo(video, ts));
      } catch {
        return;
      }
      const times = frameTimesRef.current;
      times.push(now);
      if (times.length > 30) times.shift();
      const f = frame.features;

      const stepId = activeStepRef.current;
      if (stepId) {
        const sample: TuningSample = {
          t: Math.round(now),
          faces: frame.faces,
          h: f?.eye.h ?? NaN,
          v: f?.eye.v ?? NaN,
          openness: f?.eye.openness ?? 0,
          yaw: f?.head?.yaw ?? null,
          pitch: f?.head?.pitch ?? null,
          mYaw: frame.headFromMatrix?.yaw ?? null,
          mPitch: frame.headFromMatrix?.pitch ?? null,
          lYaw: frame.headFromLandmarks?.yaw ?? null,
          lPitch: frame.headFromLandmarks?.pitch ?? null,
          bV: f?.blend?.vertical ?? null,
          bH: f?.blend?.horizontal ?? null,
          blink: f?.blend?.blink ?? null,
        };
        const rec = recRef.current as Record<string, TuningSample[]>;
        (rec[stepId] ??= []).push(sample);
      }

      if (now - lastLive > 200) {
        lastLive = now;
        if (f) {
          const a = gazeAngles(f, DEFAULT_CALIBRATION);
          const dir = classifyGaze(a, { blink: f.blend?.blink, openness: f.eye.openness });
          setLive({ faces: frame.faces, direction: dir ?? "blink", x: Math.round(a.x), y: Math.round(a.y) });
        } else {
          setLive({ faces: frame.faces, direction: frame.faces ? "eyes not found" : "no face", x: null, y: null });
        }
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const wait = (ms: number) =>
    new Promise<void>((resolve) => {
      const start = performance.now();
      const id = setInterval(() => {
        const p = (performance.now() - start) / ms;
        setProgress(Math.min(1, p));
        if (p >= 1 || cancelledRef.current) {
          clearInterval(id);
          resolve();
        }
      }, 50);
    });

  const runRoutine = useCallback(async () => {
    // The model is slow for its first frames (shader compilation, warm-up).
    // Start step 1 only once it runs at a steady rate, or after 8 s at most,
    // so the calibration step is not starved of frames.
    setWarming(true);
    const warmStart = performance.now();
    while (!cancelledRef.current && performance.now() - warmStart < 8000) {
      const t = frameTimesRef.current;
      const recent = t.filter((x) => performance.now() - x < 1000).length;
      if (t.length >= 15 && recent >= 8) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    setWarming(false);
    for (let i = 0; i < TUNING_STEPS.length; i++) {
      if (cancelledRef.current) return;
      setStepIndex(i);
      setRecording(false);
      activeStepRef.current = null;
      await wait(SETTLE_MS);
      if (cancelledRef.current) return;
      setRecording(true);
      activeStepRef.current = TUNING_STEPS[i].id;
      await wait(RECORD_MS);
      activeStepRef.current = null;
    }
    if (cancelledRef.current) return;
    const video = videoRef.current;
    const track = streamRef.current?.getVideoTracks()[0];
    const settings = track?.getSettings();
    const rep = analyzeTuning(recRef.current, {
      userAgent: navigator.userAgent.slice(0, 160),
      camera: track?.label?.slice(0, 80) ?? null,
      videoWidth: video?.videoWidth ?? null,
      videoHeight: video?.videoHeight ?? null,
      frameRate: settings?.frameRate ?? null,
      screenWidth: window.screen.width,
      screenHeight: window.screen.height,
      fullscreen: document.fullscreenElement ? 1 : 0,
    });
    stopAll();
    setReport(rep);
    setPhase("done");
  }, [stopAll]);

  const start = useCallback(async () => {
    cancelledRef.current = false;
    recRef.current = {};
    frameTimesRef.current = [];
    setReport(null);
    setError(null);
    setPhase("loading");
    try {
      // Fullscreen first (needs the click's user activation), so the edge
      // dots sit at the real screen edges.
      await containerRef.current?.requestFullscreen?.().catch(() => {});
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play();
      landmarkerRef.current = await createFaceLandmarker();
      detectLoop();
      setPhase("running");
      void runRoutine();
    } catch (err) {
      stopAll();
      const msg = err instanceof Error ? err.message : String(err);
      setError(
        /Permission|NotAllowed/i.test(msg)
          ? "Camera access was blocked. Allow the camera for this site and try again."
          : `Could not start: ${msg}`,
      );
      setPhase("error");
    }
  }, [detectLoop, runRoutine, stopAll]);

  const json = report ? JSON.stringify(report, null, 2) : "";
  const copy = async () => {
    await navigator.clipboard.writeText(json);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const download = () => {
    const blob = new Blob([json], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `gaze-check-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const step = TUNING_STEPS[stepIndex];
  const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);

  return (
    <div ref={containerRef} className={phase === "running" || phase === "loading" ? "fixed inset-0 z-50 bg-[#0b0f0e] text-white" : "max-w-5xl mx-auto space-y-6"}>
      {/* The video element always exists so the stream can attach to it. */}
      <video
        ref={videoRef}
        muted
        playsInline
        className={phase === "running" ? "absolute bottom-4 right-4 w-48 rounded-xl opacity-80 -scale-x-100 border border-white/10" : "hidden"}
      />

      {(phase === "intro" || phase === "error") && (
        <>
          <div>
            <h1 className="text-3xl font-black tracking-tight text-brand-fg flex items-center gap-3">
              <Eye className="text-accent-green" size={28} /> Gaze tracking check
            </h1>
            <p className="text-sm text-brand-fg/60 mt-2 max-w-3xl">
              Checks the interview&apos;s eye tracking against your real webcam. It takes about a minute: you look at
              dots on the screen and in a few directions away from it. Video is analysed in this browser only; nothing is
              recorded or uploaded. At the end you get a report you can copy.
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-6 border border-brand-fg/5 space-y-3 text-sm text-brand-fg/80">
            <p className="font-bold text-brand-fg">Before you start</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Sit as a candidate would: at your normal distance, with the webcam where it usually is.</li>
              <li>Use normal room lighting, with your face clearly lit. Glasses are fine.</li>
              <li>The page goes fullscreen. Follow the instruction at the top for each of the 12 steps.</li>
              <li>Each step: 1.5 s to get into position, then 2.5 s of recording (the bar turns green).</li>
            </ul>
            {error && (
              <p className="text-red-400 flex items-center gap-2">
                <AlertTriangle size={16} /> {error}
              </p>
            )}
            <button
              onClick={start}
              className="mt-2 flex items-center gap-2 bg-[#00D26A] hover:bg-[#00B95D] text-white px-6 py-3 rounded-xl font-bold"
            >
              <Camera size={16} /> Start the check
            </button>
          </div>
        </>
      )}

      {phase === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center text-white/70">Starting the camera and the eye-tracking model…</div>
      )}

      {phase === "running" && step && (
        <>
          <div className="absolute top-6 left-1/2 -translate-x-1/2 w-[min(760px,90vw)] text-center space-y-3">
            <div className="text-xs uppercase tracking-widest text-white/50">
              Step {stepIndex + 1} of {TUNING_STEPS.length}
            </div>
            <div className="text-xl font-bold">{step.instruction}</div>
            <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className={`h-full ${recording ? "bg-[#00D26A]" : "bg-white/40"}`}
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
            <div className="text-xs text-white/50">
              {warming ? "Warming up the eye-tracking model…" : recording ? "Recording… hold still" : "Get into position"}
            </div>
          </div>
          {step.dot && (
            <div
              className="absolute w-6 h-6 -ml-3 -mt-3 rounded-full bg-[#00D26A] shadow-[0_0_20px_#00D26A]"
              style={{ left: `${step.dot.x * 100}%`, top: `${step.dot.y * 100}%` }}
            />
          )}
          <div className="absolute bottom-4 left-4 text-xs font-mono text-white/60 space-y-0.5">
            <div>faces: {live.faces}</div>
            <div>live (uncalibrated): {live.direction}</div>
            <div>
              x {live.x ?? "—"}° · y {live.y ?? "—"}°
            </div>
          </div>
          <button
            onClick={() => {
              stopAll();
              setPhase("intro");
            }}
            className="absolute top-4 right-4 text-xs text-white/60 hover:text-white border border-white/20 rounded-lg px-3 py-1.5"
          >
            Cancel
          </button>
        </>
      )}

      {phase === "done" && report && (
        <>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-3xl font-black tracking-tight text-brand-fg flex items-center gap-3">
                <Eye className="text-accent-green" size={28} /> Gaze check results
              </h1>
              <p className="text-sm text-brand-fg/60 mt-2">
                Accuracy with the current settings: <b className="text-brand-fg">{pct(report.overall.accuracyCurrent)}</b>
                {" · "}with the suggested settings: <b className="text-brand-fg">{pct(report.overall.accuracySuggested)}</b>
              </p>
            </div>
            <div className="flex gap-2">
              <button onClick={copy} className="flex items-center gap-2 bg-[#00D26A] hover:bg-[#00B95D] text-white px-4 py-2 rounded-xl font-bold text-sm">
                <Copy size={14} /> {copied ? "Copied" : "Copy results"}
              </button>
              <button onClick={download} className="flex items-center gap-2 border border-brand-fg/15 px-4 py-2 rounded-xl font-bold text-sm text-brand-fg">
                <Download size={14} /> Download
              </button>
              <button onClick={() => setPhase("intro")} className="flex items-center gap-2 border border-brand-fg/15 px-4 py-2 rounded-xl font-bold text-sm text-brand-fg">
                <RotateCcw size={14} /> Run again
              </button>
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-5 border border-brand-fg/5">
            <p className="font-bold text-brand-fg mb-2">Findings</p>
            {report.problems.length === 0 ? (
              <p className="text-sm text-accent-green flex items-center gap-2">
                <CheckCircle2 size={16} /> Directions are right and looking away is clearly separated from the screen edges.
              </p>
            ) : (
              <ul className="text-sm text-brand-fg/80 list-disc pl-5 space-y-1">
                {report.problems.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="glass-panel rounded-2xl border border-brand-fg/5 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wider text-brand-fg/50">
                <tr>
                  <th className="p-3">Step</th>
                  <th className="p-3">Expected</th>
                  <th className="p-3">Frames</th>
                  <th className="p-3">Angle x / y</th>
                  <th className="p-3">Correct now</th>
                  <th className="p-3">Correct if tuned</th>
                </tr>
              </thead>
              <tbody>
                {report.steps.map((s) => (
                  <tr key={s.id} className="border-t border-brand-fg/5">
                    <td className="p-3 font-mono text-xs">{s.id}</td>
                    <td className="p-3">{s.expect === "on" ? "on screen" : s.expect}</td>
                    <td className="p-3">{s.usableFrames}/{s.frames}</td>
                    <td className="p-3 font-mono text-xs">{s.angle.x ?? "—"}° / {s.angle.y ?? "—"}°</td>
                    <td className="p-3">{pct(s.accuracyCurrent)}</td>
                    <td className="p-3">{pct(s.accuracySuggested)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="glass-panel rounded-2xl p-5 border border-brand-fg/5 text-sm">
              <p className="font-bold text-brand-fg mb-2">Direction checks</p>
              <ul className="space-y-1">
                {[...report.signs.checks, report.horizontalBlendshapes, report.headPoseSources.matrixVsLandmarksYaw, report.headPoseSources.matrixVsLandmarksPitch].map((c) => (
                  <li key={c.feature} className="flex justify-between gap-3">
                    <span className="text-brand-fg/70">{c.feature}</span>
                    <span className={c.verdict === "ok" ? "text-accent-green" : c.verdict === "flipped" ? "text-red-400" : "text-yellow-400"}>{c.verdict}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="glass-panel rounded-2xl p-5 border border-brand-fg/5 text-sm">
              <p className="font-bold text-brand-fg mb-2">Thresholds (degrees)</p>
              {report.separation.length === 0 && <p className="text-brand-fg/50">Not enough data to suggest thresholds.</p>}
              <ul className="space-y-1">
                {report.separation.map((s) => (
                  <li key={s.axis} className="flex justify-between gap-3">
                    <span className="text-brand-fg/70">
                      {s.axis}: screen edge {s.onScreenMax ?? "—"}, looking away {s.awayMin ?? "—"}
                    </span>
                    <span className={s.verdict === "separated" ? "text-accent-green" : "text-yellow-400"}>
                      {s.current} → {s.suggested ?? "keep"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className="text-xs text-brand-fg/40">
            To apply these results, copy them and send them to the engineering team. Running the check two or three times
            (different people, laptops or lighting) gives more reliable thresholds.
          </p>
        </>
      )}
    </div>
  );
}
