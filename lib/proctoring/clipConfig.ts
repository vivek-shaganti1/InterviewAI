// Shared (client + server) constants for flagged-event video clips.
// No imports: safe to load in the browser, in route handlers and in node tests.

/** Private Supabase Storage bucket holding flagged clips. Never public. */
export const CLIP_BUCKET = "proctoring-clips";

/** recording_type value used in session_recordings. */
export const CLIP_RECORDING_TYPE = "flagged_clip";

/** replay_events.event_type carrying a clip's metadata. */
export const CLIP_REPLAY_EVENT = "proctoring_clip";

/** replay_events.event_type carrying the periodic aggregated gaze metrics. */
export const GAZE_SUMMARY_EVENT = "gaze_summary";

/** Hard upload limit enforced by the server (and the bucket). */
export const CLIP_MAX_BYTES = 3 * 1024 * 1024;

/** Per-session caps. The server enforces slightly looser values than the client. */
export const CLIP_MAX_PER_SESSION = 20;
export const CLIP_MIN_INTERVAL_MS = 30_000;
export const CLIP_SERVER_MIN_INTERVAL_MS = 20_000;

/** Signed URL lifetime for recruiter playback. */
export const CLIP_SIGNED_URL_SECONDS = 600;

/** Events that may trigger a clip. Anything else is rejected by the upload route. */
export const CLIP_TRIGGER_TYPES = [
  "gaze_away_sustained",
  "gaze_reading_pattern",
  "face_missing",
  "multiple_faces",
  "tab_switch",
  "fullscreen_exit",
  "paste_attempt",
] as const;

export type ClipTriggerType = (typeof CLIP_TRIGGER_TYPES)[number];

export function isClipTriggerType(x: unknown): x is ClipTriggerType {
  return typeof x === "string" && (CLIP_TRIGGER_TYPES as readonly string[]).includes(x);
}

export const CLIP_TRIGGER_LABELS: Record<ClipTriggerType, string> = {
  gaze_away_sustained: "Looked away from screen",
  gaze_reading_pattern: "Repeated glances down",
  face_missing: "Face not visible",
  multiple_faces: "Multiple faces",
  tab_switch: "Tab switch",
  fullscreen_exit: "Left fullscreen",
  paste_attempt: "Paste attempt",
};

export const CLIP_MIME_TYPES = ["video/webm", "video/mp4"] as const;

/** Storage object path: org/<orgId>/session/<sessionId>/<timestamp>-<type>.<ext> */
export function clipStoragePath(orgId: string, sessionId: string, eventAt: number, type: ClipTriggerType, ext: "webm" | "mp4") {
  return `org/${orgId}/session/${sessionId}/${Math.round(eventAt)}-${type}.${ext}`;
}

export function clipPathPrefix(orgId: string, sessionId: string) {
  return `org/${orgId}/session/${sessionId}/`;
}

/** Parse "<timestamp>-<type>.<ext>" back out of a storage path. */
export function parseClipPath(path: string): { eventAt: number; type: ClipTriggerType | null } | null {
  const name = path.split("/").pop() ?? "";
  const m = /^(\d+)-([a-z_]+)\.(webm|mp4)$/.exec(name);
  if (!m) return null;
  return { eventAt: Number(m[1]), type: isClipTriggerType(m[2]) ? m[2] : null };
}
