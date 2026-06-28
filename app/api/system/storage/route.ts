import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

import { verifyUserPermission } from '@/lib/auth/rbac';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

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

    const buffer = await file.arrayBuffer();
    const fileName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '')}`;

    console.log(`[Storage API] Attempting upload to bucket: '${bucket}' with path: '${fileName}'`);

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
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    console.log(`[Storage API] Upload successful. Response data:`, data);

    const { data: publicUrlData } = supabaseAdmin.storage.from(bucket).getPublicUrl(data.path);

    return NextResponse.json({ url: publicUrlData.publicUrl });
  } catch (err: any) {
    console.error('Storage upload failed:', err);
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}
