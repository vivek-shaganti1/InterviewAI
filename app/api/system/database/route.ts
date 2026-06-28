import { NextResponse } from 'next/server';
import { activeAdapterName } from '@/lib/db/repositories';
import { db } from '@/lib/db';
import { sql } from 'drizzle-orm';
import { createClient } from '@/utils/supabase/server';

import { verifyUserPermission } from '@/lib/auth/rbac';

export async function GET() {
  const authResult = await verifyUserPermission('manage_settings');
  if (!authResult.authorized) {
    return NextResponse.json({ error: authResult.error }, { status: 403 });
  }

  const diagnostics = {
    timestamp: new Date().toISOString(),
    activeAdapter: activeAdapterName,
    envMode: process.env.NODE_ENV,
    databaseUrlMasked: process.env.DATABASE_URL 
      ? process.env.DATABASE_URL.replace(/:[^:@]+@/, ':***@') 
      : 'Not Set',
    isSupabaseUrlPlaceholder: (process.env.NEXT_PUBLIC_SUPABASE_URL || '').includes('placeholder'),
    postgresConnected: false,
    authStatus: 'Unknown',
    tables: [] as string[],
  };

  try {
    if (db) {
      // Try to list tables
      const res = await db.execute(sql`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public'
      `);
      diagnostics.postgresConnected = true;
      diagnostics.tables = res.map((r: any) => r.table_name);
    }
  } catch (e: any) {
    diagnostics.postgresConnected = false;
  }

  try {
    const supabase = await createClient();
    diagnostics.authStatus = 'Supabase Client Initialized';
  } catch (e: any) {
    diagnostics.authStatus = 'Initialization Failed';
  }

  return NextResponse.json(diagnostics);
}
