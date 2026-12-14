// ════════════════════════════════════════════════════════════════
// Flagged-event webcam clips.
//
//   POST  candidate's browser uploads one short clip around a proctoring
//         event (multipart: sessionId, eventType, eventAt, file, ...).
//   GET   recruiter in the owning org lists a session's clips with
//         short-lived signed URLs (?sessionId=...).
//
// Lives under /api/integrity so the middleware's proctoring rate-limit
// bucket applies. Clips go to a PRIVATE bucket; the stored reference is the
// object path, never a public URL. Candidates can upload but never list.
// ════════════════════════════════════════════════════════════════

import { NextResponse, type NextRequest } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db/adapters/postgres";
import { interviewSessions, replayEvents, roomCandidates, sessionRecordings } from "@/lib/db/schema";
import { requireSessionAccess } from "@/lib/auth/api-guard";
import {
  CLIP_BUCKET,
  CLIP_MAX_BYTES,
  CLIP_MAX_PER_SESSION,
  CLIP_RECORDING_TYPE,
  CLIP_REPLAY_EVENT,
  CLIP_SERVER_MIN_INTERVAL_MS,
  CLIP_SIGNED_URL_SECONDS,
  GAZE_SUMMARY_EVENT,
  clipPathPrefix,
  clipStoragePath,
  isClipTriggerType,
  parseClipPath,
} from "@/lib/proctoring/clipConfig";
import { ensureClipBucket, getClipStorageAdmin, sniffClipContainer } from "@/lib/proctoring/clipStorage";

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

const intField = (v: FormDataEntryValue | null): number | null => {
  if (typeof v !== "string" || !/^-?\d{1,15}$/.test(v)) return null;
  return Number(v);
};

async function listSessionClipNames(orgId: string, sessionId: string) {
  const prefix = clipPathPrefix(orgId, sessionId).replace(/\/$/, "");
  const { data, error } = await getClipStorageAdmin()
    .storage.from(CLIP_BUCKET)
    .list(prefix, { limit: 100, sortBy: { column: "name", order: "asc" } });
  if (error) return { names: [] as string[], error };
  const names = (data ?? []).map((o) => o.name).filter((n) => parseClipPath(n) !== null);
  return { names, error: null };
}

export async function POST(req: NextRequest) {
  // Cheap reject before buffering the body. Multipart overhead is small.
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > CLIP_MAX_BYTES + 64 * 1024) {
    return json({ success: false, error: "Clip too large" }, 413);
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ success: false, error: "Expected multipart form data" }, 400);
  }

  const sessionId = form.get("sessionId");
  const auth = await requireSessionAccess(typeof sessionId === "string" ? sessionId : null);
  if (auth.response) return auth.response;
  // Only the interviewee's own browser produces clips.
  if (auth.access.via !== "candidate") {
    return json({ success: false, error: "Forbidden" }, 403);
  }
  const { organizationId: orgId, sessionId: sid, candidateId } = auth.access;

  const eventType = form.get("eventType");
  if (!isClipTriggerType(eventType)) {
    return json({ success: false, error: "Invalid eventType" }, 400);
  }

  const file = form.get("file");
  if (!file || typeof file === "string") {
    return json({ success: false, error: "Missing file" }, 400);
  }
  if (file.size === 0 || file.size > CLIP_MAX_BYTES) {
    return json({ success: false, error: "Clip too large" }, 413);
  }
  if (file.type && !/^video\/(webm|mp4)\b/i.test(file.type)) {
    return json({ success: false, error: "Unsupported clip type" }, 415);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const container = sniffClipContainer(bytes.subarray(0, 16));
  if (!container) {
    return json({ success: false, error: "Unsupported clip type" }, 415);
  }

  const now = Date.now();
  let eventAt = intField(form.get("eventAt")) ?? now;
  // The path embeds this timestamp; keep it plausible.
  if (eventAt < now - 6 * 3600_000 || eventAt > now + 60_000) eventAt = now;

  try {
    await ensureClipBucket();

    // Per-session cap and spacing, enforced against what is actually stored
    // (only this route writes there; replay_events rows can be posted by the
    // candidate's browser and are not trusted for this).
    const { names } = await listSessionClipNames(orgId, sid);
    if (names.length >= CLIP_MAX_PER_SESSION) {
      return json({ success: false, error: "Clip limit reached for this session" }, 429);
    }
    const lastAt = names.reduce((m, n) => Math.max(m, parseClipPath(n)?.eventAt ?? 0), 0);
    if (lastAt && Math.abs(eventAt - lastAt) < CLIP_SERVER_MIN_INTERVAL_MS) {
      return json({ success: false, error: "Too many clips" }, 429);
    }

    const path = clipStoragePath(orgId, sid, eventAt, eventType, container);
    const { error: upErr } = await getClipStorageAdmin()
      .storage.from(CLIP_BUCKET)
      .upload(path, bytes, {
        contentType: container === "webm" ? "video/webm" : "video/mp4",
        upsert: false,
        cacheControl: "private, max-age=600",
      });
    if (upErr) {
      if (/exists|duplicate/i.test(upErr.message)) return json({ success: true, duplicate: true });
      console.error("[clips] upload failed:", upErr.message);
      return json({ success: false, error: "Upload failed" }, 502);
    }

    const [roomLink, sessionRow] = await Promise.all([
      db.select({ roomId: roomCandidates.roomId }).from(roomCandidates).where(eq(roomCandidates.sessionId, sid)).limit(1),
      db.select({ startedAt: interviewSessions.startedAt }).from(interviewSessions).where(eq(interviewSessions.id, sid)).limit(1),
    ]);
    const startedAt = sessionRow[0]?.startedAt ? new Date(sessionRow[0].startedAt).getTime() : null;

    let recordingId: string | null = null;
    // session_recordings.room_id is NOT NULL with an FK; sessions not linked to
    // a room only get the replay_events row below.
    if (roomLink[0]?.roomId) {
      const [rec] = await db
        .insert(sessionRecordings)
        .values({
          sessionId: sid,
          organizationId: orgId,
          candidateId,
          roomId: roomLink[0].roomId,
          recordingType: CLIP_RECORDING_TYPE,
          storageUrl: path, // object path in the private bucket, not a URL
          timestamp: startedAt ? Math.max(0, Math.round((eventAt - startedAt) / 1000)) : null,
        })
        .returning({ id: sessionRecordings.id });
      recordingId = rec?.id ?? null;
    }

    let detail: unknown = null;
    const rawDetail = form.get("detail");
    if (typeof rawDetail === "string" && rawDetail.length <= 2000) {
      try {
        detail = JSON.parse(rawDetail);
      } catch {
        detail = null;
      }
    }

    await db.insert(replayEvents).values({
      sessionId: sid,
      eventType: CLIP_REPLAY_EVENT,
      eventTimestamp: eventAt,
      metadata: {
        triggerType: eventType,
        storagePath: path,
        recordingId,
        eventAt,
        clipStartedAt: intField(form.get("clipStartedAt")),
        durationMs: intField(form.get("durationMs")),
        eventOffsetMs: intField(form.get("eventOffsetMs")),
        bytes: bytes.byteLength,
        container,
        detail,
      },
    });

    // The candidate gets an acknowledgement only, never the path or a URL.
    return json({ success: true });
  } catch (err) {
    console.error("[clips] POST failed:", err);
    return json({ success: false, error: "Failed to store clip" }, 500);
  }
}

export async function GET(req: NextRequest) {
  const sessionId = req.nextUrl.searchParams.get("sessionId");
  const auth = await requireSessionAccess(sessionId, { preferOrg: true });
  if (auth.response) return auth.response;
  // Recruiter-only. A candidate never sees their own clips or flags.
  if (auth.access.via !== "org") {
    return json({ success: false, error: "Forbidden" }, 403);
  }
  const { organizationId: orgId, sessionId: sid } = auth.access;

  try {
    const meta = await db
      .select({ eventType: replayEvents.eventType, metadata: replayEvents.metadata, createdAt: replayEvents.createdAt })
      .from(replayEvents)
      .where(and(eq(replayEvents.sessionId, sid), inArray(replayEvents.eventType, [CLIP_REPLAY_EVENT, GAZE_SUMMARY_EVENT])))
      .orderBy(desc(replayEvents.createdAt))
      .limit(500);

    const gazeRow = meta.find((m) => m.eventType === GAZE_SUMMARY_EVENT);
    const clipMetaByPath = new Map<string, Record<string, unknown>>();
    // Oldest first, so the server-written row for a path wins over anything
    // posted later for the same path.
    for (const m of [...meta].reverse()) {
      if (m.eventType !== CLIP_REPLAY_EVENT) continue;
      const md = (m.metadata ?? {}) as Record<string, unknown>;
      const p = typeof md.storagePath === "string" ? md.storagePath : null;
      if (p && !clipMetaByPath.has(p)) clipMetaByPath.set(p, md);
    }

    // Storage is the source of truth for which clips exist; everything is
    // scoped to this org's/session's prefix so no other path can be signed.
    const prefix = clipPathPrefix(orgId, sid);
    const { names, error: listErr } = await listSessionClipNames(orgId, sid);
    if (listErr) {
      // Bucket not created yet = no clips.
      return json({ success: true, clips: [], gaze: gazeRow?.metadata ?? null });
    }
    const paths = names.map((n) => `${prefix}${n}`);

    let signed: { path: string | null; signedUrl: string | null }[] = [];
    if (paths.length > 0) {
      const { data, error } = await getClipStorageAdmin()
        .storage.from(CLIP_BUCKET)
        .createSignedUrls(paths, CLIP_SIGNED_URL_SECONDS);
      if (error) throw error;
      signed = data ?? [];
    }
    const urlByPath = new Map(signed.filter((s) => s.path && s.signedUrl).map((s) => [s.path!, s.signedUrl!]));
    const expiresAt = new Date(Date.now() + CLIP_SIGNED_URL_SECONDS * 1000).toISOString();

    const clips = paths
      .map((p) => {
        const parsed = parseClipPath(p)!;
        const md = clipMetaByPath.get(p) ?? {};
        const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
        return {
          id: (typeof md.recordingId === "string" && md.recordingId) || p.split("/").pop(),
          eventType: parsed.type ?? "unknown",
          eventAt: new Date(parsed.eventAt).toISOString(),
          eventOffsetMs: num(md.eventOffsetMs),
          durationMs: num(md.durationMs),
          bytes: num(md.bytes),
          url: urlByPath.get(p) ?? null,
          expiresAt,
        };
      })
      .filter((c) => c.url)
      .sort((a, b) => a.eventAt.localeCompare(b.eventAt));

    return json({ success: true, clips, gaze: gazeRow?.metadata ?? null });
  } catch (err) {
    console.error("[clips] GET failed:", err);
    return json({ success: false, error: "Failed to load clips" }, 500);
  }
}
