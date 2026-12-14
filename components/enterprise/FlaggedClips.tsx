"use client";

// Recruiter-only list of flagged-event webcam clips for one interview session,
// plus the aggregated gaze metrics. Clips play from short-lived signed URLs
// issued by GET /api/integrity/clips after an org-membership check.

import React, { useCallback, useEffect, useState } from "react";
import { Video, RefreshCw, Eye } from "lucide-react";
import { CLIP_TRIGGER_LABELS, isClipTriggerType } from "@/lib/proctoring/clipConfig";

interface ClipItem {
  id: string;
  eventType: string;
  eventAt: string;
  eventOffsetMs: number | null;
  durationMs: number | null;
  bytes: number | null;
  url: string;
  expiresAt: string;
}

interface GazeSummary {
  onScreenPct?: number | null;
  offScreenEpisodes?: number;
  longestOffScreenMs?: number;
  avgOffScreenMs?: number;
  offScreenByDirection?: Record<string, number>;
  sustainedAwayEvents?: number;
  readingPatternEvents?: number;
  noFaceEvents?: number;
  multipleFaceEvents?: number;
  noFaceMs?: number;
  countedMs?: number;
  mode?: string;
  calibrated?: boolean;
}

const fmtSecs = (ms?: number | null) => (typeof ms === "number" ? `${(ms / 1000).toFixed(1)}s` : "--");

function label(type: string) {
  return isClipTriggerType(type) ? CLIP_TRIGGER_LABELS[type] : type.replace(/_/g, " ");
}

function ClipRow({ clip }: { clip: ClipItem }) {
  const t = new Date(clip.eventAt);
  // Start playback a little before the event so the moment itself is visible.
  const startAt = clip.eventOffsetMs !== null ? Math.max(0, clip.eventOffsetMs / 1000 - 3) : 0;
  return (
    <div className="rounded-xl bg-white/5 p-3 space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-amber-300">{label(clip.eventType)}</span>
        <span className="text-brand-fg/50 font-mono">
          {t.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
        </span>
      </div>
      <video
        src={clip.url}
        controls
        preload="metadata"
        playsInline
        className="w-full rounded-lg bg-black aspect-video"
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          if (Number.isFinite(v.duration)) {
            if (startAt > 0 && startAt < v.duration) v.currentTime = startAt;
            return;
          }
          // Browser-recorded WebM has no duration in its header, so the
          // player reports Infinity and can neither scrub nor seek to the
          // event. Seeking far past the end makes the browser scan the file
          // and learn the real duration; then jump to the event.
          const onDuration = () => {
            if (!Number.isFinite(v.duration)) return;
            v.removeEventListener("durationchange", onDuration);
            v.currentTime = startAt > 0 && startAt < v.duration ? startAt : 0;
          };
          v.addEventListener("durationchange", onDuration);
          v.currentTime = 1e101;
        }}
      />
      <div className="flex justify-between text-[10px] text-brand-fg/40">
        <span>Event at {clip.eventOffsetMs !== null ? fmtSecs(clip.eventOffsetMs) : "--"} into clip</span>
        <span>{clip.durationMs !== null ? fmtSecs(clip.durationMs) : ""}</span>
      </div>
    </div>
  );
}

export default function FlaggedClips({ sessionId }: { sessionId: string | null | undefined }) {
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [gaze, setGaze] = useState<GazeSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Bumped to (re)load: on mount, on the refresh button, and before the
  // signed URLs (10 min) expire.
  const [reloadKey, setReloadKey] = useState(0);
  const load = useCallback(() => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    fetch(`/api/integrity/clips?sessionId=${encodeURIComponent(sessionId)}`, { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok || !body?.success) throw new Error(body?.error || `HTTP ${res.status}`);
        if (cancelled) return;
        setClips(Array.isArray(body.clips) ? body.clips : []);
        setGaze(body.gaze && typeof body.gaze === "object" ? body.gaze : null);
        setError(null);
      })
      .catch(() => {
        if (!cancelled) setError("Flagged clips could not be loaded.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    const refresh = setTimeout(() => setReloadKey((k) => k + 1), 9 * 60 * 1000);
    return () => {
      cancelled = true;
      clearTimeout(refresh);
    };
  }, [sessionId, reloadKey]);

  if (!sessionId) return null;

  const dirs = gaze?.offScreenByDirection;

  return (
    <div className="border-t border-white/10 pt-4 space-y-4">
      {gaze && (
        <div className="space-y-2 text-xs">
          <h3 className="flex items-center gap-2 text-xs uppercase tracking-widest text-brand-fg/40 font-semibold">
            <Eye size={12} /> Gaze Tracking
            {gaze.mode === "presence" && <span className="normal-case tracking-normal text-brand-fg/30">(face presence only)</span>}
          </h3>
          <div className="flex justify-between text-brand-fg/70">
            <span>Time looking at screen</span>
            <span className="font-semibold text-brand-fg">{gaze.onScreenPct ?? "--"}{gaze.onScreenPct != null ? "%" : ""}</span>
          </div>
          <div className="flex justify-between text-brand-fg/70">
            <span>Off-screen episodes</span>
            <span className="font-semibold text-brand-fg">
              {gaze.offScreenEpisodes ?? 0}
              {gaze.offScreenEpisodes ? ` (avg ${fmtSecs(gaze.avgOffScreenMs)}, longest ${fmtSecs(gaze.longestOffScreenMs)})` : ""}
            </span>
          </div>
          {dirs && gaze.offScreenEpisodes ? (
            <div className="flex justify-between text-brand-fg/70">
              <span>Direction (candidate&apos;s view)</span>
              <span className="font-semibold text-brand-fg">
                ↓{dirs.down ?? 0} ←{dirs.left ?? 0} →{dirs.right ?? 0} ↑{dirs.up ?? 0}
              </span>
            </div>
          ) : null}
          <div className="flex justify-between text-brand-fg/70">
            <span>Sustained look-aways / reading pattern</span>
            <span className="font-semibold text-brand-fg">
              {gaze.sustainedAwayEvents ?? 0} / {gaze.readingPatternEvents ?? 0}
            </span>
          </div>
          <div className="flex justify-between text-brand-fg/70">
            <span>Face missing / multiple faces</span>
            <span className="font-semibold text-brand-fg">
              {gaze.noFaceEvents ?? 0} / {gaze.multipleFaceEvents ?? 0}
            </span>
          </div>
          {gaze.calibrated === false && gaze.mode === "gaze" && (
            <p className="text-[10px] text-brand-fg/40">Calibration did not complete; default gaze centre used.</p>
          )}
          <a href="/enterprise/settings/gaze-check" className="block text-[10px] text-accent-green hover:underline pt-1">
            Check gaze tracking with your own webcam
          </a>
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="flex items-center gap-2 text-xs uppercase tracking-widest text-brand-fg/40 font-semibold">
            <Video size={12} /> Flagged Clips {clips.length > 0 && <span className="text-brand-fg/60">({clips.length})</span>}
          </h3>
          <button
            type="button"
            onClick={load}
            className="text-brand-fg/40 hover:text-brand-fg"
            aria-label="Refresh flagged clips"
          >
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
        {error ? (
          <p className="text-xs text-red-400">{error}</p>
        ) : loading && clips.length === 0 ? (
          <p className="text-xs text-brand-fg/40">Loading clips…</p>
        ) : clips.length === 0 ? (
          <p className="text-xs text-brand-fg/40">No flagged clips for this session.</p>
        ) : (
          <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
            {clips.map((c) => (
              <ClipRow key={c.id} clip={c} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
