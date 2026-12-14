// Background, sequential uploader for flagged clips, with retry/backoff.

import { CLIP_MAX_BYTES } from "./clipConfig";
import type { CapturedClip } from "./clipRecorder";

export interface ClipUploaderOptions {
  endpoint?: string;
  fetchImpl?: typeof fetch;
  maxAttempts?: number;
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  onResult?: (r: { ok: boolean; status: number | null; clip: CapturedClip; attempts: number }) => void;
}

const RETRYABLE = new Set([408, 425, 429, 500, 502, 503, 504]);

export function clipFileExtension(mimeType: string): "webm" | "mp4" {
  return mimeType.includes("mp4") ? "mp4" : "webm";
}

export class ClipUploader {
  private queue: { sessionId: string; clip: CapturedClip }[] = [];
  private busy = false;
  private readonly endpoint: string;
  private readonly fetchImpl: typeof fetch;
  private readonly maxAttempts: number;
  private readonly baseDelayMs: number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly onResult?: ClipUploaderOptions["onResult"];
  private closed = false;

  constructor(o: ClipUploaderOptions = {}) {
    this.endpoint = o.endpoint ?? "/api/integrity/clips";
    this.fetchImpl = o.fetchImpl ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
    this.maxAttempts = o.maxAttempts ?? 4;
    this.baseDelayMs = o.baseDelayMs ?? 2000;
    this.sleep = o.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.onResult = o.onResult;
  }

  get pending() {
    return this.queue.length + (this.busy ? 1 : 0);
  }

  enqueue(sessionId: string, clip: CapturedClip) {
    if (this.closed) return;
    if (clip.blob.size === 0 || clip.blob.size > CLIP_MAX_BYTES) {
      this.onResult?.({ ok: false, status: null, clip, attempts: 0 });
      return;
    }
    this.queue.push({ sessionId, clip });
    void this.drain();
  }

  /** Stop accepting work; queued uploads still finish. */
  close() {
    this.closed = true;
  }

  /** Resolves once the queue is empty (tests). */
  async idle(): Promise<void> {
    while (this.busy || this.queue.length > 0) await new Promise((r) => setTimeout(r, 5));
  }

  private async drain() {
    if (this.busy) return;
    this.busy = true;
    try {
      while (this.queue.length > 0) {
        const job = this.queue.shift()!;
        await this.uploadWithRetry(job.sessionId, job.clip);
      }
    } finally {
      this.busy = false;
    }
  }

  private async uploadWithRetry(sessionId: string, clip: CapturedClip) {
    let status: number | null = null;
    let attempts = 0;
    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      attempts = attempt;
      try {
        const res = await this.fetchImpl(this.endpoint, { method: "POST", body: buildClipForm(sessionId, clip) });
        status = res.status;
        if (res.ok) {
          this.onResult?.({ ok: true, status, clip, attempts: attempt });
          return;
        }
        if (!RETRYABLE.has(res.status)) break;
      } catch {
        status = null; // network error: retry
      }
      if (attempt < this.maxAttempts) await this.sleep(this.baseDelayMs * 2 ** (attempt - 1));
    }
    this.onResult?.({ ok: false, status, clip, attempts });
  }
}

export function buildClipForm(sessionId: string, clip: CapturedClip): FormData {
  const form = new FormData();
  const ext = clipFileExtension(clip.mimeType);
  form.append("sessionId", sessionId);
  form.append("eventType", clip.meta.type);
  form.append("eventAt", String(Math.round(clip.meta.eventAt)));
  form.append("clipStartedAt", String(Math.round(clip.clipStartedAt)));
  form.append("durationMs", String(Math.round(clip.durationMs)));
  form.append("eventOffsetMs", String(Math.round(clip.eventOffsetMs)));
  if (clip.meta.detail) form.append("detail", JSON.stringify(clip.meta.detail).slice(0, 2000));
  form.append("file", clip.blob, `clip.${ext}`);
  return form;
}
