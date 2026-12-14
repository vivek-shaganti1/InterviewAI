// ════════════════════════════════════════════════════════════════
// Time-weighted gaze metrics and flag detection.
//
// Pure and clock-injected: every call passes `t` (ms). The webcam component
// feeds one observation per analysed frame (~10-15 fps); this class turns
// that stream into session metrics (time on screen, off-screen episodes) and
// raises discrete flags (sustained gaze away, reading pattern, no face,
// multiple faces) exactly once per occurrence.
// ════════════════════════════════════════════════════════════════

import type { GazeDirection } from "./gaze";

export type GazeFlagType =
  | "gaze_away_sustained"
  | "gaze_reading_pattern"
  | "face_missing"
  | "multiple_faces";

export interface GazeFlag {
  type: GazeFlagType;
  /** ms timestamp at which the flag condition was met. */
  at: number;
  detail: Record<string, unknown>;
}

export interface GazeObservation {
  t: number;
  /** Faces detected in the frame. */
  faces: number;
  /** Gaze class of the primary face, or null if unknown (blink, fallback mode). */
  direction: GazeDirection | null;
}

export interface GazeTrackerConfig {
  /** Max dt credited to one frame. Larger gaps (tab hidden, stalls) are not counted. */
  maxFrameGapMs: number;
  /** Off-screen stretches shorter than this are treated as noise. */
  minEpisodeMs: number;
  /** An off-screen episode this long raises gaze_away_sustained. */
  sustainedAwayMs: number;
  /** A downward glance between minEpisodeMs and this counts toward the reading pattern. */
  glanceMaxMs: number;
  /** This many downward glances ... */
  readingGlances: number;
  /** ... within this window raises gaze_reading_pattern. */
  readingWindowMs: number;
  /** No face for this long raises face_missing. */
  noFaceMs: number;
  /** Two or more faces for this long raises multiple_faces. */
  multiFaceMs: number;
  /** A condition must be absent this long before the same flag can fire again. */
  rearmMs: number;
  /** Window for the live "recent on-screen %" figure. */
  recentWindowMs: number;
}

export const DEFAULT_TRACKER_CONFIG: GazeTrackerConfig = {
  maxFrameGapMs: 500,
  minEpisodeMs: 300,
  sustainedAwayMs: 3000,
  glanceMaxMs: 3000,
  readingGlances: 4,
  readingWindowMs: 30_000,
  noFaceMs: 5000,
  multiFaceMs: 1500,
  rearmMs: 2000,
  recentWindowMs: 30_000,
};

type Category = "on" | "off" | "noFace";

export interface GazeMetrics {
  /** Total analysed time, ms. */
  analysedMs: number;
  /** Time with a face and a known gaze class, plus time with no face. Denominator of onScreenPct. */
  countedMs: number;
  onScreenMs: number;
  offScreenMs: number;
  noFaceMs: number;
  multiFaceMs: number;
  /** % of counted time looking at the screen (no-face time counts as not looking). Null until there is data. */
  onScreenPct: number | null;
  /** Same, over the last recentWindowMs. */
  recentOnScreenPct: number | null;
  offScreenEpisodes: number;
  offScreenByDirection: Record<Exclude<GazeDirection, "on">, number>;
  longestOffScreenMs: number;
  avgOffScreenMs: number;
  sustainedAwayEvents: number;
  readingPatternEvents: number;
  noFaceEvents: number;
  multipleFaceEvents: number;
  /** Current state of the primary face. */
  current: "on" | "off" | "noFace" | "unknown";
}

interface Episode {
  start: number;
  last: number;
  direction: Exclude<GazeDirection, "on">;
  dirCounts: Record<Exclude<GazeDirection, "on">, number>;
  flagged: boolean;
}

export class GazeTracker {
  private readonly cfg: GazeTrackerConfig;
  private lastT: number | null = null;
  private analysedMs = 0;
  private onMs = 0;
  private offMs = 0;
  private noFaceMsTotal = 0;
  private multiMs = 0;
  private recent: { t: number; dt: number; cat: Category }[] = [];

  private episode: Episode | null = null;
  private onSince: number | null = null;
  private episodes = 0;
  private byDir = { left: 0, right: 0, up: 0, down: 0 };
  private longest = 0;
  private offEpisodeTotal = 0;
  private downGlances: number[] = [];

  private noFaceStart: number | null = null;
  private noFaceFlagged = false;
  private faceBackSince: number | null = null;

  private multiStart: number | null = null;
  private multiFlagged = false;
  private multiGoneSince: number | null = null;

  private counts = { sustained: 0, reading: 0, noFace: 0, multi: 0 };
  private current: GazeMetrics["current"] = "unknown";

  constructor(cfg: Partial<GazeTrackerConfig> = {}) {
    this.cfg = { ...DEFAULT_TRACKER_CONFIG, ...cfg };
  }

  /** Feed one frame; returns any flags newly raised by it. */
  update(o: GazeObservation): GazeFlag[] {
    const flags: GazeFlag[] = [];
    const dtRaw = this.lastT === null ? 0 : o.t - this.lastT;
    const dt = dtRaw > 0 ? Math.min(dtRaw, this.cfg.maxFrameGapMs) : 0;
    this.lastT = o.t;
    this.analysedMs += dt;

    // ── Face presence ─────────────────────────────────────────
    if (o.faces === 0) {
      this.current = "noFace";
      this.noFaceMsTotal += dt;
      this.pushRecent(o.t, dt, "noFace");
      this.faceBackSince = null;
      if (this.noFaceStart === null) this.noFaceStart = o.t;
      if (!this.noFaceFlagged && o.t - this.noFaceStart >= this.cfg.noFaceMs) {
        this.noFaceFlagged = true;
        this.counts.noFace++;
        flags.push({ type: "face_missing", at: o.t, detail: { durationMs: o.t - this.noFaceStart } });
      }
      // Losing the face ends any gaze episode; the absence is its own signal.
      this.closeEpisode(o.t, flags);
      this.trackMulti(o, dt, flags);
      return flags;
    }

    if (this.noFaceStart !== null) {
      if (this.faceBackSince === null) this.faceBackSince = o.t;
      if (o.t - this.faceBackSince >= this.cfg.rearmMs) {
        this.noFaceStart = null;
        this.noFaceFlagged = false;
        this.faceBackSince = null;
      }
    }

    this.trackMulti(o, dt, flags);

    // ── Gaze ──────────────────────────────────────────────────
    if (o.direction === null) {
      // Blink / unknown: carries no information. Do not count the time, do
      // not end an episode.
      this.current = "unknown";
      return flags;
    }

    if (o.direction === "on") {
      this.current = "on";
      this.onMs += dt;
      this.pushRecent(o.t, dt, "on");
      if (this.episode) {
        if (this.onSince === null) this.onSince = o.t;
        // Hysteresis: a single on-screen frame inside a long look-away does not
        // split it into two episodes.
        if (o.t - this.onSince >= this.cfg.minEpisodeMs) this.closeEpisode(this.onSince, flags);
      }
      return flags;
    }

    this.current = "off";
    this.offMs += dt;
    this.pushRecent(o.t, dt, "off");
    this.onSince = null;
    if (!this.episode) {
      this.episode = {
        start: o.t,
        last: o.t,
        direction: o.direction,
        dirCounts: { left: 0, right: 0, up: 0, down: 0 },
        flagged: false,
      };
    }
    const ep = this.episode;
    ep.last = o.t;
    ep.dirCounts[o.direction]++;
    ep.direction = dominant(ep.dirCounts);
    if (!ep.flagged && o.t - ep.start >= this.cfg.sustainedAwayMs) {
      ep.flagged = true;
      this.counts.sustained++;
      flags.push({
        type: "gaze_away_sustained",
        at: o.t,
        detail: { direction: ep.direction, durationMs: o.t - ep.start },
      });
    }
    return flags;
  }

  private trackMulti(o: GazeObservation, dt: number, flags: GazeFlag[]) {
    if (o.faces >= 2) {
      this.multiMs += dt;
      this.multiGoneSince = null;
      if (this.multiStart === null) this.multiStart = o.t;
      if (!this.multiFlagged && o.t - this.multiStart >= this.cfg.multiFaceMs) {
        this.multiFlagged = true;
        this.counts.multi++;
        flags.push({ type: "multiple_faces", at: o.t, detail: { faces: o.faces, durationMs: o.t - this.multiStart } });
      }
    } else if (this.multiStart !== null) {
      if (this.multiGoneSince === null) this.multiGoneSince = o.t;
      if (o.t - this.multiGoneSince >= this.cfg.rearmMs) {
        this.multiStart = null;
        this.multiFlagged = false;
        this.multiGoneSince = null;
      }
    }
  }

  private closeEpisode(endT: number, flags: GazeFlag[]) {
    const ep = this.episode;
    this.episode = null;
    this.onSince = null;
    if (!ep) return;
    const duration = Math.max(0, endT - ep.start);
    if (duration < this.cfg.minEpisodeMs) return;
    this.episodes++;
    this.byDir[ep.direction]++;
    this.offEpisodeTotal += duration;
    this.longest = Math.max(this.longest, duration);

    if (ep.direction === "down" && duration < this.cfg.glanceMaxMs) {
      this.downGlances.push(endT);
      this.downGlances = this.downGlances.filter((x) => endT - x <= this.cfg.readingWindowMs);
      if (this.downGlances.length >= this.cfg.readingGlances) {
        this.counts.reading++;
        flags.push({
          type: "gaze_reading_pattern",
          at: endT,
          detail: { glances: this.downGlances.length, windowMs: this.cfg.readingWindowMs },
        });
        // Require a fresh set of glances before raising it again.
        this.downGlances = [];
      }
    }
  }

  private pushRecent(t: number, dt: number, cat: Category) {
    if (dt > 0) this.recent.push({ t, dt, cat });
    const cutoff = t - this.cfg.recentWindowMs;
    let i = 0;
    while (i < this.recent.length && this.recent[i].t < cutoff) i++;
    if (i > 0) this.recent.splice(0, i);
  }

  snapshot(): GazeMetrics {
    const counted = this.onMs + this.offMs + this.noFaceMsTotal;
    let rOn = 0;
    let rAll = 0;
    for (const r of this.recent) {
      rAll += r.dt;
      if (r.cat === "on") rOn += r.dt;
    }
    return {
      analysedMs: Math.round(this.analysedMs),
      countedMs: Math.round(counted),
      onScreenMs: Math.round(this.onMs),
      offScreenMs: Math.round(this.offMs),
      noFaceMs: Math.round(this.noFaceMsTotal),
      multiFaceMs: Math.round(this.multiMs),
      onScreenPct: counted > 0 ? Math.round((this.onMs / counted) * 100) : null,
      recentOnScreenPct: rAll > 0 ? Math.round((rOn / rAll) * 100) : null,
      offScreenEpisodes: this.episodes,
      offScreenByDirection: { ...this.byDir },
      longestOffScreenMs: Math.round(this.longest),
      avgOffScreenMs: this.episodes > 0 ? Math.round(this.offEpisodeTotal / this.episodes) : 0,
      sustainedAwayEvents: this.counts.sustained,
      readingPatternEvents: this.counts.reading,
      noFaceEvents: this.counts.noFace,
      multipleFaceEvents: this.counts.multi,
      current: this.current,
    };
  }
}

function dominant(c: Record<Exclude<GazeDirection, "on">, number>): Exclude<GazeDirection, "on"> {
  let best: Exclude<GazeDirection, "on"> = "down";
  let n = -1;
  for (const k of ["down", "left", "right", "up"] as const) {
    if (c[k] > n) {
      n = c[k];
      best = k;
    }
  }
  return best;
}
