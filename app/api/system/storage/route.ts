import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

import { verifyUserPermission } from '@/lib/auth/rbac';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// Small public images only: profile pictures and company logos.
const ALLOWED_BUCKETS = new Set(['avatars', 'logos']);
const ALLOWED_TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(req: Request) {
  const authResult = await verifyUserPermission('manage_settings');
  if (!authResult.authorized) {
    return NextResponse.json({ error: authResult.error }, { status: 403 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File;
    const bucket = formData.get('bucket') as string;

    if (!file || !bucket) {
      return NextResponse.json({ error: 'Missing file or bucket' }, { status: 400 });
    }

    if (typeof file === 'string' || !ALLOWED_BUCKETS.has(bucket) || !ALLOWED_TYPES[file.type]) {
      return NextResponse.json({ error: 'Please upload a PNG, JPEG or WebP image.' }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'Please upload an image smaller than 5 MB.' }, { status: 413 });
    }

    const buffer = await file.arrayBuffer();
    const fileName = `${Date.now()}-${crypto.randomUUID()}.${ALLOWED_TYPES[file.type]}`;

    const { data, error } = await supabaseAdmin.storage
      .from(bucket)
      .upload(fileName, buffer, {
        contentType: file.type,
        upsert: false
      });

    if (error) {
      console.error('[Storage API] Supabase storage error details:', {
        message: error.message,
        name: error.name,
        bucket,
        path: fileName
      });
      return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
    }

    const { data: publicUrlData } = supabaseAdmin.storage.from(bucket).getPublicUrl(data.path);

    return NextResponse.json({ url: publicUrlData.publicUrl });
  } catch (err: any) {
    console.error('Storage upload failed:', err);
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}
