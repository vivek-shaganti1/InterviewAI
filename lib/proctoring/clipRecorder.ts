// ════════════════════════════════════════════════════════════════
// Rolling, in-memory webcam buffer that can turn "something just happened"
// into one self-contained video clip (~8 s before + ~5 s after the event).
//
// Why overlapping recorders instead of one recorder + a ring of 1 s chunks:
// a WebM produced by MediaRecorder is one EBML header + Segment + Tracks
// followed by Clusters. Only the first timeslice chunk carries the header,
// and later chunks are not guaranteed to start on a cluster boundary or with
// a keyframe (Chrome emits VP8/VP9 keyframes rarely). Splicing "header chunk
// + chunks from 8 s ago" therefore yields files that either fail to decode or
// show garbage until the next keyframe.
//
// Instead, a new MediaRecorder is started every `stepMs` and each one lives
// for `lifeMs` (a few overlapping recorders, each a complete, playable file
// that begins with a header and a keyframe). When an event fires, we pick the
// youngest recorder that already covers `preMs` of history and keep it running
// until `postMs` after the event. Its full output is the clip. Recorders that
// are never picked are dropped, so nothing leaves the browser unless flagged.
//
// Everything here is DOM-free and clock-injected so it can be unit-tested in
// node with fake recorders.
// ════════════════════════════════════════════════════════════════

import { CLIP_MAX_BYTES, type ClipTriggerType } from "./clipConfig";

export interface RecorderLike {
  readonly state: "inactive" | "recording" | "paused";
  start(timeslice?: number): void;
  stop(): void;
  ondataavailable: ((e: { data: Blob }) => void) | null;
  onstop: (() => void) | null;
  onerror: ((e: unknown) => void) | null;
}

export interface ClipRequestMeta {
  type: ClipTriggerType;
  /** ms epoch at which the event happened. */
  eventAt: number;
  detail?: Record<string, unknown>;
}

export interface CapturedClip {
  meta: ClipRequestMeta;
  blob: Blob;
  mimeType: string;
  /** ms epoch at which the clip's recording started. */
  clipStartedAt: number;
  durationMs: number;
  /** Where in the clip the event happened, ms from its start. */
  eventOffsetMs: number;
}

export interface RollingClipRecorderOptions {
  createRecorder: () => RecorderLike;
  mimeType: string;
  now?: () => number;
  /** A new recorder starts this often. */
  stepMs?: number;
  /** Each recorder is stopped (and discarded unless claimed) at this age. */
  lifeMs?: number;
  /** History wanted before the event. */
  preMs?: number;
  /** Footage wanted after the event. */
  postMs?: number;
  /** MediaRecorder timeslice; data is flushed in chunks of this length. */
  timesliceMs?: number;
  /** Stop buffering a segment's data past this many bytes. */
  maxBytes?: number;
  /** Safety valve on simultaneous encoders. */
  maxConcurrent?: number;
  onError?: (err: unknown) => void;
}

interface Claim {
  meta: ClipRequestMeta;
  resolve: (clip: CapturedClip | null) => void;
}

interface Segment {
  id: number;
  startedAt: number;
  stopAt: number;
  recorder: RecorderLike;
  chunks: Blob[];
  bytes: number;
  claims: Claim[];
  claimedUntil: number;
  stopping: boolean;
  finalized: boolean;
}

export class RollingClipRecorder {
  private readonly o: Required<Omit<RollingClipRecorderOptions, "onError">> & Pick<RollingClipRecorderOptions, "onError">;
  private segments: Segment[] = [];
  private nextId = 1;
  private lastStartAt = -Infinity;
  private running = false;

  constructor(opts: RollingClipRecorderOptions) {
    const stepMs = opts.stepMs ?? 4000;
    this.o = {
      now: () => Date.now(),
      stepMs,
      // Three-plus overlapping recorders: at any moment one is >= preMs old.
      lifeMs: stepMs * 3 + 1000,
      preMs: 8000,
      postMs: 5000,
      timesliceMs: 1000,
      maxBytes: CLIP_MAX_BYTES,
      maxConcurrent: 5,
      ...opts,
    } as RollingClipRecorder["o"];
    if (this.o.lifeMs < this.o.preMs + this.o.stepMs) {
      // Otherwise there are moments where no recorder has preMs of history.
      this.o.lifeMs = this.o.preMs + this.o.stepMs + 1000;
    }
  }

  get isRunning() {
    return this.running;
  }

  /** Active (not yet stopping) recorder count; exposed for tests/diagnostics. */
  get activeCount() {
    return this.segments.filter((s) => !s.stopping).length;
  }

  /** Bytes currently buffered in memory. */
  get bufferedBytes() {
    return this.segments.reduce((n, s) => n + s.bytes, 0);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.tick();
  }

  /** Drive rotation. Call every ~250-500 ms. */
  tick() {
    const now = this.o.now();
    for (const s of [...this.segments]) {
      if (!s.stopping && now >= s.stopAt) this.stopSegment(s);
    }
    if (this.running && now - this.lastStartAt >= this.o.stepMs && this.activeCount < this.o.maxConcurrent) {
      this.startSegment(now);
    }
  }

  /**
   * Ask for a clip around `meta.eventAt`. Resolves when the clip is complete
   * (about postMs later) or with null if no footage is available.
   */
  requestClip(meta: ClipRequestMeta): Promise<CapturedClip | null> {
    const now = this.o.now();
    const active = this.segments.filter((s) => !s.stopping);
    if (!this.running || active.length === 0) return Promise.resolve(null);

    const seg = pickSegment(active, meta.eventAt, this.o.preMs);
    // A claimed recorder ends postMs after its latest claim, regardless of its
    // normal lifetime (so an early event does not produce an overly long clip).
    seg.claimedUntil = Math.max(seg.claimedUntil, now + this.o.postMs);
    seg.stopAt = seg.claimedUntil;
    return new Promise((resolve) => {
      seg.claims.push({ meta, resolve });
    });
  }

  /** Stop everything. Pending clips resolve with whatever footage exists. */
  stop() {
    this.running = false;
    for (const s of [...this.segments]) {
      if (!s.stopping) this.stopSegment(s);
    }
  }

  private startSegment(now: number) {
    let recorder: RecorderLike;
    try {
      recorder = this.o.createRecorder();
    } catch (err) {
      this.o.onError?.(err);
      this.lastStartAt = now; // do not hammer a failing factory every tick
      return;
    }
    const seg: Segment = {
      id: this.nextId++,
      startedAt: now,
      stopAt: now + this.o.lifeMs,
      recorder,
      chunks: [],
      bytes: 0,
      claims: [],
      claimedUntil: 0,
      stopping: false,
      finalized: false,
    };
    recorder.ondataavailable = (e) => {
      const data = e?.data;
      if (!data || data.size === 0) return;
      // Over budget: drop the tail rather than the head; a truncated WebM still
      // plays, one missing its header does not.
      if (seg.bytes + data.size > this.o.maxBytes) return;
      seg.chunks.push(data);
      seg.bytes += data.size;
    };
    recorder.onstop = () => this.finalize(seg);
    recorder.onerror = (err) => {
      this.o.onError?.(err);
      if (!seg.stopping) this.stopSegment(seg);
    };
    try {
      recorder.start(this.o.timesliceMs);
    } catch (err) {
      this.o.onError?.(err);
      this.lastStartAt = now;
      return;
    }
    this.segments.push(seg);
    this.lastStartAt = now;
  }

  private stopSegment(seg: Segment) {
    seg.stopping = true;
    try {
      if (seg.recorder.state !== "inactive") {
        seg.recorder.stop(); // fires a final dataavailable, then onstop -> finalize
        return;
      }
    } catch (err) {
      this.o.onError?.(err);
    }
    this.finalize(seg);
  }

  private finalize(seg: Segment) {
    if (seg.finalized) return;
    seg.finalized = true;
    this.segments = this.segments.filter((s) => s !== seg);
    const endedAt = this.o.now();
    const claims = seg.claims;
    seg.claims = [];
    if (claims.length > 0) {
      const blob = seg.chunks.length > 0 ? new Blob(seg.chunks, { type: this.o.mimeType }) : null;
      for (const c of claims) {
        c.resolve(
          blob
            ? {
                meta: c.meta,
                blob,
                mimeType: this.o.mimeType,
                clipStartedAt: seg.startedAt,
                durationMs: Math.max(0, endedAt - seg.startedAt),
                eventOffsetMs: Math.max(0, c.meta.eventAt - seg.startedAt),
              }
            : null
        );
      }
    }
    // Release the footage of unclaimed segments immediately.
    seg.chunks = [];
    seg.bytes = 0;
  }
}

/**
 * Youngest recorder that already holds `preMs` of history before the event;
 * if none does yet (session just started), the oldest one available.
 */
export function pickSegment<T extends { startedAt: number }>(active: T[], eventAt: number, preMs: number): T {
  const byYoungest = [...active].sort((a, b) => b.startedAt - a.startedAt);
  const covering = byYoungest.find((s) => s.startedAt <= eventAt - preMs);
  return covering ?? byYoungest[byYoungest.length - 1];
}

/** At most one clip per `minIntervalMs`, and `maxClips` per session. */
export class ClipPolicy {
  private last = -Infinity;
  private count = 0;
  constructor(
    private readonly minIntervalMs: number,
    private readonly maxClips: number
  ) {}

  tryAcquire(now: number): boolean {
    if (this.count >= this.maxClips) return false;
    if (now - this.last < this.minIntervalMs) return false;
    this.last = now;
    this.count++;
    return true;
  }

  get used() {
    return this.count;
  }
}

/** Best MediaRecorder container/codec for small clips in this browser. */
export function pickClipMimeType(isTypeSupported: (t: string) => boolean): string | null {
  const candidates = [
    "video/webm;codecs=vp8", // cheapest to encode in software
    "video/webm;codecs=vp9",
    "video/webm",
    "video/mp4;codecs=avc1", // Safari
    "video/mp4",
  ];
  for (const c of candidates) {
    try {
      if (isTypeSupported(c)) return c;
    } catch {
      /* ignore */
    }
  }
  return null;
}
