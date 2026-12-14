"use client";

import React from "react";

export type CameraStatus = "starting" | "active" | "unavailable";
export type TrackingStatus = "loading" | "calibrating" | "ready" | "basic" | "unavailable";

export interface WebcamPanelProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  cameraError: string | null;
  camera: CameraStatus;
  /** null = unknown (not analysed yet / tracking unavailable). */
  faceInView: boolean | null;
  tracking: TrackingStatus;
  /** 0..1 while calibrating. */
  calibrationProgress: number;
  onRecalibrate?: () => void;
}

/**
 * Candidate-facing webcam panel. Deliberately neutral: it shows whether the
 * camera and face tracking are working, never a score, a suspicion level or a
 * flag. Those go to the hiring team only.
 */
export default function WebcamPanel({
  videoRef,
  cameraError,
  camera,
  faceInView,
  tracking,
  calibrationProgress,
  onRecalibrate,
}: WebcamPanelProps) {
  const trackingLabel: Record<TrackingStatus, string> = {
    loading: "Starting…",
    calibrating: "Calibrating…",
    ready: "Active",
    basic: "Basic",
    unavailable: "Unavailable",
  };

  const tiles = [
    { label: "Camera", value: camera === "active" ? "Active" : camera === "starting" ? "Starting…" : "Unavailable" },
    { label: "Face", value: faceInView === null ? "--" : faceInView ? "In view" : "Not in view" },
    { label: "Eye Tracking", value: trackingLabel[tracking] },
    { label: "Processing", value: "On device" },
  ];

  return (
    <div className="mb-8 rounded-[32px] glass-panel bg-brand-bg/40 border border-brand-fg/5 dark:border-white/5 p-6 md:p-8 shadow-sm">
      {cameraError && (
        <div className="mb-6 rounded-2xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-xs font-medium text-red-300">
          {cameraError}
        </div>
      )}

      <div className="relative overflow-hidden rounded-3xl border border-brand-fg/10 dark:border-white/10 shadow-[0_0_40px_rgba(0,255,135,0.1)]">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="h-[420px] w-full object-cover relative z-10"
        />

        {tracking === "calibrating" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/40 text-center px-6">
            <div className="h-3 w-3 rounded-full bg-accent-green shadow-[0_0_12px_rgba(0,255,135,0.9)]" aria-hidden />
            <p className="text-sm font-semibold text-white">Look at the centre of your screen</p>
            <p className="text-xs text-white/70">Calibrating eye tracking, this takes about two seconds.</p>
            <div className="h-1.5 w-40 overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full bg-accent-green transition-[width] duration-200"
                style={{ width: `${Math.round(calibrationProgress * 100)}%` }}
              />
            </div>
          </div>
        )}

        {camera === "active" && faceInView === false && tracking !== "calibrating" && (
          <div className="absolute bottom-3 left-1/2 z-20 -translate-x-1/2 rounded-full bg-black/60 px-4 py-1.5 text-xs font-medium text-white">
            Please keep your face in view of the camera
          </div>
        )}
      </div>

      <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-4">
        {tiles.map((stat) => (
          <div
            key={stat.label}
            className="rounded-3xl glass-panel bg-brand-bg/40 border border-accent-green/10 p-5 shadow-[0_0_10px_rgba(0,255,135,0.03)] transition-all duration-300 hover:shadow-[0_0_20px_rgba(0,255,135,0.15)] hover:-translate-y-1"
          >
            <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-brand-fg/70 drop-shadow-[0_0_5px_rgba(0,255,135,0.3)]">
              {stat.label}
            </p>
            <h3 className="mt-2 text-lg sm:text-xl font-bold tracking-tight text-brand-fg">{stat.value}</h3>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-brand-fg/50">
        <p>
          Video is analysed in your browser and is not recorded in full. Short clips around proctoring events may be
          shared with the hiring team.
        </p>
        {onRecalibrate && tracking === "ready" && (
          <button
            type="button"
            onClick={onRecalibrate}
            className="rounded-full border border-brand-fg/15 px-3 py-1 font-semibold text-brand-fg/70 hover:text-brand-fg hover:border-brand-fg/30"
          >
            Recalibrate
          </button>
        )}
      </div>
    </div>
  );
}
