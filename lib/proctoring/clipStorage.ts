// Server-only: service-role Storage access for flagged proctoring clips.
// Never import this from a client component (it reads the service role key).

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { CLIP_BUCKET, CLIP_MAX_BYTES, CLIP_MIME_TYPES } from "./clipConfig";

let admin: SupabaseClient | null = null;
let bucketReady: Promise<void> | null = null;

export function getClipStorageAdmin(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error("clipStorage is server-only");
  }
  if (!admin) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("Supabase service credentials are not configured");
    admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return admin;
}

const BUCKET_OPTIONS = {
  public: false,
  fileSizeLimit: CLIP_MAX_BYTES,
  allowedMimeTypes: [...CLIP_MIME_TYPES],
};

/**
 * Create the private clip bucket if it does not exist. Idempotent and cached
 * per server instance. If the bucket exists but was made public by hand, it is
 * switched back to private: clips are only ever served through signed URLs.
 */
export function ensureClipBucket(): Promise<void> {
  if (!bucketReady) {
    bucketReady = (async () => {
      const storage = getClipStorageAdmin().storage;
      const { data: existing } = await storage.getBucket(CLIP_BUCKET);
      if (existing) {
        if (existing.public) {
          const { error } = await storage.updateBucket(CLIP_BUCKET, BUCKET_OPTIONS);
          if (error) throw new Error(`Clip bucket is public and could not be made private: ${error.message}`);
        }
        return;
      }
      const { error } = await storage.createBucket(CLIP_BUCKET, BUCKET_OPTIONS);
      // A concurrent request may have created it first.
      if (error && !/already exists|duplicate/i.test(error.message)) {
        throw new Error(`Could not create clip bucket: ${error.message}`);
      }
    })().catch((err) => {
      bucketReady = null; // retry on the next request
      throw err;
    });
  }
  return bucketReady;
}

/** Container sniffing: WebM/Matroska EBML magic, or an ISO-BMFF "ftyp" box. */
export function sniffClipContainer(head: Uint8Array): "webm" | "mp4" | null {
  if (head.length >= 4 && head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) {
    return "webm";
  }
  if (head.length >= 8 && head[4] === 0x66 && head[5] === 0x74 && head[6] === 0x79 && head[7] === 0x70) {
    return "mp4";
  }
  return null;
}
